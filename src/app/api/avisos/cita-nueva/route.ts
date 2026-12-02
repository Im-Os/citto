import { supabaseAdmin } from "@/lib/servidor/supabase-admin";
import { notificarTaller } from "@/lib/servidor/push";
import { fechaLarga, diaClave, hora, mayus } from "@/lib/fechas";

export const dynamic = "force-dynamic";

/**
 * Avisa al taller (notificación del navegador) que entró una cita en línea.
 * Se identifica con el token de la cita, solo para citas creadas hace menos de 15 min y una sola vez.
 */
export async function POST(req: Request) {
  try {
    const { token } = (await req.json().catch(() => ({}))) as { token?: string };
    if (!token || !/^[0-9a-f-]{36}$/i.test(token)) return Response.json({ enviado: false });
    const db = supabaseAdmin();
    const { data } = await db
      .from("citas")
      .select("id,taller_id,inicio,estado,creado_en,aviso_taller_en,cliente:clientes(nombre),vehiculo:vehiculos(marca,modelo),servicio:servicios(nombre),taller:talleres(zona_horaria)")
      .eq("token_cliente", token)
      .maybeSingle();
    const c = data as unknown as {
      id: string; taller_id: string; inicio: string; estado: string; creado_en: string; aviso_taller_en: string | null;
      cliente: { nombre: string } | null; vehiculo: { marca: string; modelo: string } | null; servicio: { nombre: string } | null; taller: { zona_horaria: string } | null;
    } | null;
    if (!c || c.aviso_taller_en || Date.now() - new Date(c.creado_en).getTime() > 15 * 60e3) return Response.json({ enviado: false });

    // Marca primero para no avisar dos veces aunque lleguen dos peticiones juntas.
    const { data: marcada } = await db.from("citas").update({ aviso_taller_en: new Date().toISOString() }).eq("id", c.id).is("aviso_taller_en", null).select("id");
    if (!marcada?.length) return Response.json({ enviado: false });

    const tz = c.taller?.zona_horaria ?? "America/Mexico_City";
    const auto = [c.vehiculo?.marca, c.vehiculo?.modelo].filter(Boolean).join(" ");
    const r = await notificarTaller(c.taller_id, {
      titulo: c.estado === "pendiente" ? "Nueva cita por confirmar" : "Nueva cita agendada",
      cuerpo: `${[c.cliente?.nombre ?? "Cliente", auto, c.servicio?.nombre].filter(Boolean).join(" · ")}\n${mayus(fechaLarga(diaClave(c.inicio, tz)))}, ${hora(c.inicio, tz)}`,
      url: "/panel",
      etiqueta: `cita-${c.id}`,
    });
    return Response.json({ enviado: r.enviadas > 0 });
  } catch (e) {
    console.error("[cita-nueva]", e);
    return Response.json({ enviado: false });
  }
}
