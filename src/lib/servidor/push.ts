import "server-only";
import webpush from "web-push";
import { supabaseAdmin } from "./supabase-admin";
import { VAPID_PUBLICA } from "@/lib/push-publico";
import { GIRO } from "@/giros";

export type Notificacion = { titulo: string; cuerpo: string; url?: string; etiqueta?: string };

let listo: boolean | null = null;
function configurar() {
  if (listo !== null) return listo;
  const privada = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!privada) {
    console.warn("[push] falta VAPID_PRIVATE_KEY: no se envían notificaciones");
    return (listo = false);
  }
  webpush.setVapidDetails("mailto:aramisvay@outlook.com", VAPID_PUBLICA, privada);
  return (listo = true);
}

/** Envía una notificación a todos los dispositivos suscritos del taller. Borra las suscripciones vencidas. */
export async function notificarTaller(tallerId: string, n: Notificacion) {
  if (!configurar()) return { enviadas: 0, sinLlave: true };
  const db = supabaseAdmin();
  const { data } = await db.from("avisos_push").select("id,endpoint,p256dh,auth").eq("taller_id", tallerId);
  let enviadas = 0;
  const vencidas: string[] = [];
  await Promise.all(
    (data ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ ...n, app: GIRO.producto, icono: `${GIRO.iconos}/icon-192.png` }), { TTL: 12 * 3600, urgency: "high" });
        enviadas++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) vencidas.push(s.id);
        else console.error("[push] error al enviar:", code, (e as Error).message);
      }
    }),
  );
  if (vencidas.length) await db.from("avisos_push").delete().in("id", vencidas);
  return { enviadas };
}
