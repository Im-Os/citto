import "server-only";
import { GIRO, T } from "@/giros";
import { LEGAL, TERMINOS, TERMINOS_URL } from "@/lib/legal";
import { enviarCorreo } from "./correo";
import { notificarTaller } from "./push";
import { supabaseAdmin } from "./supabase-admin";

/**
 * Aviso previo de cada cobro automático (LFPC art. 76 Bis fr. VIII, reforma DOF 12-dic-2025):
 * se notifica al menos TERMINOS.diasAvisoCobro días naturales antes, una sola vez por fecha de cobro,
 * por notificación del navegador y por correo a los dueños (si el correo está configurado).
 * Corre una vez al día (revisión diaria): avisa lo que se cobra dentro de los próximos días + 1.
 */
export async function avisarCobrosProximos(origen: string) {
  const db = supabaseAdmin();
  const ahora = new Date();
  const limite = new Date(ahora.getTime() + (TERMINOS.diasAvisoCobro + 1) * 86400e3);
  const { data } = await db
    .from("suscripciones")
    .select("taller_id,plan_id,proximo_cobro,aviso_cobro_para")
    .eq("mp_estado", "authorized")
    .gt("proximo_cobro", ahora.toISOString())
    .lte("proximo_cobro", limite.toISOString());

  const resultado = { avisos: 0, correos: 0 };
  for (const s of data ?? []) {
    if (s.aviso_cobro_para && new Date(s.aviso_cobro_para).getTime() === new Date(s.proximo_cobro).getTime()) continue;

    const [{ data: plan }, { data: taller }, { data: duenos }] = await Promise.all([
      db.from("planes").select("nombre,precio_mensual,moneda,frecuencia_meses").eq("id", s.plan_id).maybeSingle(),
      db.from("talleres").select("nombre,zona_horaria").eq("id", s.taller_id).maybeSingle(),
      db.from("usuarios_taller").select("auth_user_id").eq("taller_id", s.taller_id).eq("rol", "dueno"),
    ]);
    if (!plan || !taller) continue;

    const fecha = new Intl.DateTimeFormat("es-MX", { dateStyle: "full", timeZone: taller.zona_horaria || "America/Mexico_City" }).format(
      new Date(s.proximo_cobro),
    );
    const monto = `$${Number(plan.precio_mensual).toLocaleString("es-MX")} ${plan.moneda ?? "MXN"}`;
    const periodo = plan.frecuencia_meses === 12 ? "anual" : "mensual";
    const texto = `El ${fecha} se cobrará ${monto} de tu plan ${plan.nombre} (${periodo}) de ${GIRO.producto}. Si no quieres renovar, cancela antes desde Suscripción, sin penalización.`;

    await notificarTaller(s.taller_id, { titulo: "Próximo cobro de tu suscripción", cuerpo: texto, url: "/panel/suscripcion", etiqueta: "cobro" }).catch(
      (e) => console.error("[aviso-cobro] push", e),
    );

    for (const d of duenos ?? []) {
      const { data: u } = await db.auth.admin.getUserById(d.auth_user_id);
      const correo = u?.user?.email;
      if (!correo) continue;
      const html = `<!doctype html><html><body style="margin:0;background:#f6f6f7;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;border:1px solid #e4e4e7">
<tr><td style="padding:24px">
<p style="margin:0 0 4px;color:#71717a;font-size:13px">${GIRO.producto} · ${taller.nombre}</p>
<h1 style="margin:0 0 14px;font-size:20px;color:#18181b">Aviso de próximo cobro</h1>
<p style="margin:0 0 12px;font-size:15px;color:#3f3f46;line-height:1.5">${texto}</p>
<p style="margin:0 0 18px;font-size:15px;color:#3f3f46;line-height:1.5">Si cancelas, tu ${T.negocio} sigue recibiendo citas hasta el final del periodo ya pagado. El periodo ya iniciado no se reembolsa.</p>
${origen ? `<p style="margin:0 0 18px"><a href="${origen}/panel/suscripcion" style="background:#18181b;color:#fff;text-decoration:none;padding:12px 18px;border-radius:10px;font-weight:bold;font-size:14px">Ver mi suscripción</a></p>` : ""}
<p style="margin:0;font-size:12px;color:#a1a1aa;line-height:1.5">Citto by <a href="${LEGAL.marcaUrl}" style="color:#a1a1aa">${LEGAL.marca}</a> · ${LEGAL.telefono} · ${LEGAL.correo} · <a href="${TERMINOS_URL}" style="color:#a1a1aa">Términos y condiciones</a></p>
</td></tr></table></td></tr></table></body></html>`;
      if (await enviarCorreo(correo, `Aviso: tu suscripción de ${GIRO.producto} se cobra el ${fecha}`, html)) resultado.correos++;
    }

    await db.from("suscripciones").update({ aviso_cobro_para: s.proximo_cobro }).eq("taller_id", s.taller_id);
    resultado.avisos++;
  }
  return resultado;
}
