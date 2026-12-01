import { supabaseAdmin, usuarioDeLaPeticion } from "@/lib/servidor/supabase-admin";
import { limpiarTestigos } from "@/lib/testigos";

export const dynamic = "force-dynamic";

const TIPOS: Record<string, string> = {
  "audio/webm": "webm",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/aac": "aac",
  "audio/mpeg": "mp3",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
};
const MAX_BYTES = 4 * 1024 * 1024;
const VENTANA_CLIENTE_MS = 30 * 60e3;

/**
 * Agrega a una cita los testigos encendidos y el audio del ruido.
 *  - Cliente (reserva en línea): manda el token de su cita; solo funciona en los 30 min siguientes
 *    a crearla y una sola vez.
 *  - Equipo del taller (cita creada en el panel): manda cita_id con su sesión; debe ser del taller.
 */
export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const token = String(form.get("token") ?? "");
    const citaId = String(form.get("cita_id") ?? "");
    const db = supabaseAdmin();

    let cita: { id: string; taller_id: string; creado_en: string; testigos: string[] | null; audio_path: string | null } | null = null;
    if (/^[0-9a-f-]{36}$/i.test(token)) {
      const { data } = await db.from("citas").select("id,taller_id,creado_en,testigos,audio_path").eq("token_cliente", token).maybeSingle();
      cita = data;
      if (!cita || Date.now() - new Date(cita.creado_en).getTime() > VENTANA_CLIENTE_MS || cita.testigos || cita.audio_path)
        return Response.json({ error: "NO_PERMITIDO" }, { status: 403 });
    } else if (/^[0-9a-f-]{36}$/i.test(citaId)) {
      const usuario = await usuarioDeLaPeticion(req);
      if (!usuario) return Response.json({ error: "SIN_SESION" }, { status: 401 });
      const { data } = await db.from("citas").select("id,taller_id,creado_en,testigos,audio_path").eq("id", citaId).maybeSingle();
      cita = data;
      if (!cita) return Response.json({ error: "NO_EXISTE" }, { status: 404 });
      const { data: m } = await db.from("usuarios_taller").select("rol").eq("taller_id", cita.taller_id).eq("auth_user_id", usuario.id).maybeSingle();
      if (!m) return Response.json({ error: "SIN_PERMISO" }, { status: 403 });
    } else {
      return Response.json({ error: "DATOS" }, { status: 400 });
    }

    const cambios: { testigos?: string[] | null; audio_path?: string } = {};
    const crudos = form.get("testigos");
    if (typeof crudos === "string") {
      let lista: unknown = [];
      try {
        lista = JSON.parse(crudos);
      } catch {}
      const limpios = limpiarTestigos(lista);
      cambios.testigos = limpios.length ? limpios : null;
    }

    const audio = form.get("audio");
    if (audio instanceof File && audio.size > 0) {
      const tipo = audio.type.split(";")[0];
      const ext = TIPOS[tipo];
      if (!ext) return Response.json({ error: "TIPO_AUDIO" }, { status: 400 });
      if (audio.size > MAX_BYTES) return Response.json({ error: "AUDIO_GRANDE" }, { status: 413 });
      const ruta = `${cita.taller_id}/${cita.id}-${Date.now()}.${ext}`;
      const { error } = await db.storage.from("audios").upload(ruta, Buffer.from(await audio.arrayBuffer()), { contentType: tipo, upsert: false });
      if (error) {
        console.error("[detalles] no se subió el audio:", error.message);
        return Response.json({ error: "SUBIDA" }, { status: 500 });
      }
      if (cita.audio_path) await db.storage.from("audios").remove([cita.audio_path]);
      cambios.audio_path = ruta;
    }

    if (Object.keys(cambios).length) {
      const { error } = await db.from("citas").update(cambios).eq("id", cita.id);
      if (error) throw error;
    }
    return Response.json({ ok: true });
  } catch (e) {
    console.error("[detalles]", e);
    return Response.json({ error: "ERROR" }, { status: 500 });
  }
}
