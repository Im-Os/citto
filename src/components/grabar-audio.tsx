"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, Trash2, Upload } from "lucide-react";
import { cx } from "@/components/ui";

export const MAX_SEGUNDOS_AUDIO = 60;
export const MAX_BYTES_AUDIO = 4 * 1024 * 1024;

/**
 * Se graba en WAV (PCM 16 bits, mono, 22 050 Hz) con Web Audio, no con MediaRecorder:
 * WAV se reproduce igual en iPhone, Android y computadora. MediaRecorder graba WebM/Opus en Chrome,
 * que Safari de iPhone no reproduce (se quedaba en 00:00). 60 s ≈ 2.6 MB, dentro del límite de 4 MB.
 */
const FRECUENCIA_WAV = 22050;

type Grabacion = {
  stream: MediaStream;
  ctx: AudioContext;
  fuente: MediaStreamAudioSourceNode;
  nodo: ScriptProcessorNode;
  trozos: Float32Array[];
  frecuencia: number;
};

function aWav(trozos: Float32Array[], frecuenciaOrigen: number): Blob {
  // Une, convierte a la frecuencia destino (promediando) y codifica a 16 bits.
  const total = trozos.reduce((n, t) => n + t.length, 0);
  const crudo = new Float32Array(total);
  let p = 0;
  for (const t of trozos) {
    crudo.set(t, p);
    p += t.length;
  }
  const razon = frecuenciaOrigen / FRECUENCIA_WAV;
  const largo = Math.floor(crudo.length / razon);
  const muestras = new Int16Array(largo);
  for (let i = 0; i < largo; i++) {
    const ini = Math.floor(i * razon);
    const fin = Math.min(crudo.length, Math.floor((i + 1) * razon));
    let suma = 0;
    for (let j = ini; j < fin; j++) suma += crudo[j];
    const v = Math.max(-1, Math.min(1, fin > ini ? suma / (fin - ini) : 0));
    muestras[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  const buf = new ArrayBuffer(44 + muestras.length * 2);
  const d = new DataView(buf);
  const txt = (o: number, s: string) => [...s].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
  txt(0, "RIFF");
  d.setUint32(4, 36 + muestras.length * 2, true);
  txt(8, "WAVE");
  txt(12, "fmt ");
  d.setUint32(16, 16, true);
  d.setUint16(20, 1, true); // PCM
  d.setUint16(22, 1, true); // mono
  d.setUint32(24, FRECUENCIA_WAV, true);
  d.setUint32(28, FRECUENCIA_WAV * 2, true);
  d.setUint16(32, 2, true);
  d.setUint16(34, 16, true);
  txt(36, "data");
  d.setUint32(40, muestras.length * 2, true);
  new Int16Array(buf, 44).set(muestras);
  return new Blob([buf], { type: "audio/wav" });
}

/** Explica cómo dar permiso al micrófono según el teléfono. */
function instruccionesPermiso() {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  if (/iPhone|iPad|iPod/i.test(ua))
    return "En iPhone: abre Ajustes → Safari → Micrófono → Preguntar o Permitir, vuelve aquí y toca otra vez «Grabar ruido».";
  if (/Android/i.test(ua))
    return "En Android: toca el candado o el ícono junto a la dirección de la página → Permisos → Micrófono → Permitir, y vuelve a tocar «Grabar ruido». Si no aparece, revisa en Ajustes del teléfono → Apps → Chrome → Permisos que el micrófono esté permitido.";
  return "Toca el candado junto a la dirección de la página → Micrófono → Permitir, y vuelve a tocar «Grabar ruido».";
}

/**
 * Graba hasta 60 s con el micrófono (o permite elegir un archivo de audio) para que el taller
 * escuche el ruido que hace el auto. Devuelve el archivo con onCambio (null = sin audio).
 */
export function GrabarAudio({ onCambio }: { onCambio: (archivo: Blob | null) => void }) {
  const [estado, setEstado] = useState<"listo" | "pidiendo" | "grabando" | "hecho">("listo");
  const [segundos, setSegundos] = useState(0);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [soportado, setSoportado] = useState(true);
  const grabacion = useRef<Grabacion | null>(null);
  const reloj = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const w = window as unknown as { AudioContext?: unknown; webkitAudioContext?: unknown };
    setSoportado(!!navigator.mediaDevices?.getUserMedia && !!(w.AudioContext || w.webkitAudioContext) && window.isSecureContext);
    return () => {
      if (reloj.current) clearInterval(reloj.current);
      liberar();
    };
  }, []);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  function liberar() {
    const g = grabacion.current;
    if (!g) return;
    g.nodo.disconnect();
    g.fuente.disconnect();
    g.stream.getTracks().forEach((t) => t.stop());
    g.ctx.close().catch(() => {});
    grabacion.current = null;
  }

  function terminar(archivo: Blob) {
    if (archivo.size > MAX_BYTES_AUDIO) {
      setError("El audio es muy pesado (máximo 4 MB). Graba o sube uno más corto.");
      setEstado("listo");
      return;
    }
    setUrl(URL.createObjectURL(archivo));
    setEstado("hecho");
    onCambio(archivo);
  }

  async function grabar() {
    setError(null);
    setEstado("pidiendo");
    // El contexto de audio se crea en el mismo toque del usuario: Safari de iPhone no deja iniciarlo después.
    const Ctx = (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext) as typeof AudioContext;
    let ctx: AudioContext;
    try {
      ctx = new Ctx();
      void ctx.resume();
    } catch {
      setEstado("listo");
      setError("Este navegador no pudo grabar. Sube un audio que ya tengas grabado.");
      return;
    }
    let stream: MediaStream;
    try {
      // Esto es lo que hace que el navegador muestre la solicitud de permiso del micrófono.
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch (e) {
      ctx.close().catch(() => {});
      setEstado("listo");
      const nombre = (e as { name?: string })?.name;
      if (nombre === "NotAllowedError" || nombre === "SecurityError") {
        setError(`El micrófono está bloqueado para esta página. ${instruccionesPermiso()} También puedes subir un audio que ya tengas grabado.`);
      } else if (nombre === "NotFoundError" || nombre === "OverconstrainedError") {
        setError("No encontramos un micrófono en este dispositivo. Puedes subir un audio que ya tengas grabado.");
      } else if (nombre === "NotReadableError") {
        setError("Otra app está usando el micrófono (por ejemplo, una llamada). Ciérrala y vuelve a intentar.");
      } else {
        setError("No pudimos usar el micrófono. Vuelve a intentar o sube un audio que ya tengas grabado.");
      }
      return;
    }

    try {
      await ctx.resume();
      const fuente = ctx.createMediaStreamSource(stream);
      const nodo = ctx.createScriptProcessor(4096, 1, 1);
      const g: Grabacion = { stream, ctx, fuente, nodo, trozos: [], frecuencia: ctx.sampleRate };
      nodo.onaudioprocess = (ev) => g.trozos.push(new Float32Array(ev.inputBuffer.getChannelData(0)));
      fuente.connect(nodo);
      nodo.connect(ctx.destination); // necesario para que el procesador reciba audio (no se escucha: la salida va vacía)
      grabacion.current = g;

      setSegundos(0);
      setEstado("grabando");
      const inicio = Date.now();
      reloj.current = setInterval(() => {
        const s = Math.floor((Date.now() - inicio) / 1000);
        setSegundos(s);
        if (s >= MAX_SEGUNDOS_AUDIO) detener();
      }, 250);
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      ctx.close().catch(() => {});
      setEstado("listo");
      setError("Este navegador no pudo grabar. Sube un audio que ya tengas grabado.");
    }
  }

  function detener() {
    if (reloj.current) clearInterval(reloj.current);
    reloj.current = null;
    const g = grabacion.current;
    if (!g) return;
    const trozos = g.trozos;
    const frecuencia = g.frecuencia;
    liberar();
    if (!trozos.length) {
      setEstado("listo");
      setError("No se grabó sonido. Vuelve a intentar.");
      return;
    }
    terminar(aWav(trozos, frecuencia));
  }

  function quitar() {
    setUrl(null);
    setEstado("listo");
    setSegundos(0);
    onCambio(null);
  }

  function elegirArchivo(f: File | undefined) {
    setError(null);
    if (!f) return;
    if (!f.type.startsWith("audio/")) return setError("Ese archivo no es de audio.");
    terminar(f);
  }

  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <div className="rounded-xl bg-white p-3 ring-1 ring-line">
      {estado === "hecho" && url ? (
        <div className="space-y-2">
          <audio src={url} controls preload="metadata" className="w-full" />
          <button type="button" onClick={quitar} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-red-600">
            <Trash2 className="size-4" /> Quitar y grabar otro
          </button>
        </div>
      ) : estado === "grabando" ? (
        <div className="flex items-center gap-3">
          <span className="relative grid size-11 shrink-0 place-items-center rounded-full bg-red-600 text-white">
            <span className="absolute inset-0 animate-ping rounded-full bg-red-500/40" />
            <Mic className="relative size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Grabando… {mmss(segundos)}</p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-100">
              <div className="h-full bg-red-600 transition-all" style={{ width: `${(segundos / MAX_SEGUNDOS_AUDIO) * 100}%` }} />
            </div>
          </div>
          <button type="button" onClick={detener} className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-zinc-900 px-3.5 py-2.5 text-sm font-medium text-white">
            <Square className="size-3.5 fill-current" /> Detener
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {soportado && (
            <button
              type="button"
              onClick={grabar}
              disabled={estado === "pidiendo"}
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-70"
            >
              <Mic className="size-4" /> {estado === "pidiendo" ? "Permite el micrófono…" : "Grabar ruido"}
            </button>
          )}
          <label className={cx("inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium ring-1 ring-line hover:ring-zinc-400")}>
            <Upload className="size-4" /> Subir audio
            <input type="file" accept="audio/*" className="sr-only" onChange={(e) => elegirArchivo(e.target.files?.[0])} />
          </label>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {estado === "pidiendo" && <p className="mt-2 text-xs text-muted">Tu navegador te va a preguntar si permites usar el micrófono: toca «Permitir».</p>}
      {estado === "listo" && !error && (
        <p className="mt-2 text-xs text-muted">
          Hasta {MAX_SEGUNDOS_AUDIO} segundos. Al tocar «Grabar ruido» tu navegador te pedirá permiso para usar el micrófono. Acerca el teléfono al
          lugar del ruido (con el motor encendido si así se escucha).
        </p>
      )}
    </div>
  );
}
