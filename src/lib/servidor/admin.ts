import "server-only";
import { supabaseAdmin, usuarioDeLaPeticion } from "./supabase-admin";

/** Devuelve el admin que hace la petición o null si no es admin de la plataforma. */
export async function exigirAdmin(req: Request): Promise<{ id: string; email: string | null } | "REAUTENTICAR" | null> {
  const usuario = await usuarioDeLaPeticion(req);
  if (!usuario) return null;
  // El admin exige haber escrito la contraseña en las últimas 12 h (lo valida el servidor, no el navegador).
  if (!autenticacionReciente(req, 12 * 3600e3)) return "REAUTENTICAR";
  const { data } = await supabaseAdmin().from("plataforma_admins").select("auth_user_id").eq("auth_user_id", usuario.id).maybeSingle();
  return data ? usuario : null;
}

/** true si el token (ya validado) indica un inicio de sesión con contraseña dentro de `maxMs`. */
function autenticacionReciente(req: Request, maxMs: number) {
  try {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const carga = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    const t = Math.max(0, ...((carga.amr ?? []) as { timestamp?: number }[]).map((a) => a.timestamp ?? 0));
    return t > 0 && Date.now() - t * 1000 <= maxMs;
  } catch {
    return false;
  }
}

export async function bitacora(adminId: string, accion: string, tallerId: string | null, detalle?: Record<string, unknown>) {
  await supabaseAdmin().from("admin_bitacora").insert({ admin_id: adminId, accion, taller_id: tallerId, detalle: detalle ?? null });
}

export function codigoAlta(prefijo: string) {
  const letras = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bloque = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => letras[b % letras.length]).join("");
  const p = prefijo
    .normalize("NFD")
    .replace(/[^\w]/g, "")
    .toUpperCase()
    .slice(0, 6) || "TALLER";
  return `${p}-${bloque()}-${bloque()}`;
}

/** Solo comprueba que quien llama es admin de la plataforma (sin exigir re-autenticación). Para diagnósticos de solo lectura. */
export async function esAdminDeLaPeticion(req: Request): Promise<boolean> {
  const usuario = await usuarioDeLaPeticion(req);
  if (!usuario) return false;
  const { data } = await supabaseAdmin().from("plataforma_admins").select("auth_user_id").eq("auth_user_id", usuario.id).maybeSingle();
  return !!data;
}
