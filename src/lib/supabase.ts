"use client";

import { createBrowserClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { T } from "@/giros";

let client: SupabaseClient | null = null;

/** Cliente único de Supabase para el navegador. La seguridad la garantiza RLS en la base de datos. */
export function supabase(): SupabaseClient {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
    client = createBrowserClient(url, key);
  }
  return client;
}

/**
 * Cliente aparte, sin sesión guardada y con flujo "implicit", solo para pedir el correo de
 * "Olvidé mi contraseña". Con PKCE el enlace solo serviría en el mismo navegador que lo pidió.
 */
export function clienteRecuperacion(): SupabaseClient {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

const MENSAJES: Record<string, string> = {
  TALLER_NO_ENCONTRADO: `No encontramos este ${T.negocio}.`,
  CUENTA_SUSPENDIDA: "Tu cuenta está suspendida por Citto. Escríbenos para resolverlo.",
  SUSCRIPCION_VENCIDA: `Tu ${T.negocio} no tiene una suscripción vigente: el panel está en solo lectura. Suscríbete para volver a agendar y hacer cambios.`,
  TELEFONO_INVALIDO: "El teléfono debe tener 10 dígitos.",
  DATOS_INCOMPLETOS: "Faltan datos obligatorios.",
  HORARIO_NO_DISPONIBLE: "Ese horario acaba de ocuparse. Elige otro, por favor.",
  CITA_NO_CANCELABLE: "Esta cita ya no se puede cancelar.",
  CITA_NO_REPROGRAMABLE: "Esta cita ya no se puede reprogramar.",
  CITA_NO_RECIBIBLE: "Esta cita ya no se puede recibir.",
  CITA_NO_CONFIRMABLE: "Esta cita ya no está pendiente.",
  BAHIA_INVALIDA: "Esa bahía no existe.",
  SIN_PERMISO: "No tienes permiso para hacer esto.",
  SIN_SESION: "Tu sesión terminó. Vuelve a entrar.",
  SLUG_OCUPADO: "Esa dirección ya está en uso. Prueba otra.",
  CODIGO_INVALIDO: `El código no es válido, ya se usó o ya venció. Pide uno nuevo al dueño del ${T.negocio}.`,
  DEMASIADOS_CODIGOS: "Tienes 20 códigos sin usar. Cancela alguno antes de crear otro.",
  USUARIO_NO_REGISTRADO: "Esa persona aún no tiene cuenta. Pídele que se registre primero.",
  ULTIMO_DUENO: `El ${T.negocio} necesita al menos un dueño.`,
  SERVICIO_INVALIDO: `Ese servicio no pertenece al ${T.negocio}.`,
  LIMITE_CITAS_CLIENTE: `Ya tienes 3 citas activas en este ${T.negocio}. Cancela una o llama al ${T.negocio} para agendar otra.`,
  LIMITE_CITAS_TALLER: `El ${T.negocio} recibió muchas solicitudes en poco tiempo. Intenta en unos minutos o llama al ${T.negocio}.`,
  CONSENTIMIENTO_REQUERIDO: "Para agendar necesitamos tu autorización para tratar tus datos de salud.",
  PACIENTE_INVALIDO: "Ese paciente no pertenece al consultorio.",
  CITA_INVALIDA: "Esa cita no es de este paciente.",
  PROFESIONAL_INVALIDO: "Ese profesional no pertenece al consultorio.",
  PROFESIONAL_OCUPADO: "Ese profesional ya tiene una cita en ese horario.",
  estancias_bahia_unica: "Esa bahía ya está ocupada.",
  "Invalid login credentials": "Correo o contraseña incorrectos.",
  "User already registered": "Ya existe una cuenta con ese correo.",
  "Email not confirmed": "Confirma tu correo antes de entrar.",
};

/** Convierte un error de Supabase/Postgres en un mensaje claro para el usuario. */
export function mensajeError(e: unknown): string {
  const texto =
    typeof e === "object" && e !== null && "message" in e ? String((e as { message: unknown }).message) : String(e);
  for (const [clave, msg] of Object.entries(MENSAJES)) if (texto.includes(clave)) return msg;
  if (texto.includes("row-level security")) return MENSAJES.SIN_PERMISO;
  if (texto.includes("Password should") || texto.includes("weak_password") || texto.includes("Password is known"))
    return "La contraseña no es segura: usa al menos 10 caracteres con mayúscula, minúscula, número y símbolo.";
  if (texto.includes("rate limit")) return "Demasiados intentos. Espera un momento.";
  if (texto.includes("Failed to fetch")) return "Sin conexión. Revisa tu internet e inténtalo de nuevo.";
  return "Algo salió mal. Inténtalo de nuevo.";
}
