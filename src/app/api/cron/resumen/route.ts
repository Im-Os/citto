import { supabaseAdmin } from "@/lib/servidor/supabase-admin";
import { notificarTaller } from "@/lib/servidor/push";
import { armarResumen, type CitaResumen } from "@/lib/resumen";
import { hoyClave, sumarDias } from "@/lib/fechas";
import { GIRO } from "@/giros";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Resumen de fin de día (Vercel Cron, ~7:17 p. m. hora de México): manda a cada taller con
 * notificaciones activas cuántas citas tuvo hoy, cuántas tiene mañana y cuántas faltan por confirmar.
 */
export async function GET(req: Request) {
  const secreto = process.env.CRON_SECRET?.trim();
  if (secreto && req.headers.get("authorization") !== `Bearer ${secreto}`) return new Response("no autorizado", { status: 401 });

  // Solo en la tarde-noche (hora de México): si alguien llama la ruta a otra hora, no gasta el envío del día.
  const horaMx = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Mexico_City", hour: "numeric", hour12: false }).format(new Date()));
  if (horaMx < 18 || horaMx > 22) return Response.json({ omitido: "fuera de horario" });

  const db = supabaseAdmin();
  const { data: ultima } = await db.from("tareas_programadas").select("ultima").eq("nombre", "resumen").maybeSingle();
  if (ultima && Date.now() - new Date(ultima.ultima).getTime() < 6 * 3600e3) return Response.json({ omitido: "ya corrió hace poco" });
  await db.from("tareas_programadas").upsert({ nombre: "resumen", ultima: new Date().toISOString() });

  const { data: subs } = await db.from("avisos_push").select("taller_id");
  const talleres = [...new Set((subs ?? []).map((s) => s.taller_id as string))];
  let enviados = 0;
  for (const id of talleres) {
    const { data: t } = await db.from("talleres").select("nombre,zona_horaria").eq("id", id).maybeSingle();
    if (!t) continue;
    const hoy = hoyClave(t.zona_horaria);
    const { data: citas } = await db
      .from("citas")
      .select("inicio,estado,cliente:clientes(nombre),vehiculo:vehiculos(marca,modelo),servicio:servicios(nombre)" + (GIRO.funciones.profesionales ? ",profesional:profesionales(titulo,nombre)" : ""))
      .eq("taller_id", id)
      .gte("inicio", new Date(Date.now() - 36 * 3600e3).toISOString())
      .lte("inicio", new Date(`${sumarDias(hoy, 60)}T00:00:00Z`).toISOString())
      .order("inicio");
    const r = armarResumen((citas ?? []) as unknown as CitaResumen[], hoy, t.zona_horaria, t.nombre);
    const res = await notificarTaller(id, { titulo: "Resumen del día", cuerpo: r.corto, url: "/panel?resumen=1", etiqueta: "resumen" });
    enviados += res.enviadas;
  }
  return Response.json({ talleres: talleres.length, enviados });
}
