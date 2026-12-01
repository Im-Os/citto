"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, Trash2, Upload } from "lucide-react";
import { cx } from "@/components/ui";

export const MAX_SEGUNDOS_AUDIO = 60;
export const MAX_BYTES_AUDIO = 4 * 1024 * 1024;

function tipoGrabacion() {
  if (typeof MediaRecorder === "undefined") return null;
  for (const t of ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg;codecs=opus"]) {
    if (MediaRecorder.isTypeSupported(t)) return t;
  }
  return "";
}

/**
 * Graba hasta 60 s con el micrófono (o permite elegir un archivo de audio) para que el taller
 * escuche el ruido que hace el auto. Devuelve el archivo con onCambio (null = sin audio).
 */
export function GrabarAudio({ onCambio }: { onCambio: (archivo: Blob | null) => void }) {
  const [estado, setEstado] = useState<"listo" | "grabando" | "hecho">("listo");
  const [segundos, setSegundos] = useState(0);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [soportado, setSoportado] = useState(true);
  const grabador = useRef<MediaRecorder | null>(null);
  const reloj = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setSoportado(tipoGrabacion() !== null && !!navigator.mediaDevices?.getUserMedia);
    return () => {
      if (reloj.current) clearInterval(reloj.current);
      grabador.current?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  function terminar(archivo: Blob) {
    if (archivo.size > MAX_BYTES_AUDIO) {
      setError("El audio es muy pesado (máximo 4 MB). Graba uno más corto.");
      return;
    }
    setUrl(URL.createObjectURL(archivo));
    setEstado("hecho");
    onCambio(archivo);
  }

  async function grabar() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      const tipo = tipoGrabacion() || undefined;
      const r = new MediaRecorder(stream, { mimeType: tipo, audioBitsPerSecond: 64000 });
      const partes: Blob[] = [];
      r.ondataavailable = (e) => e.data.size && partes.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (reloj.current) clearInterval(reloj.current);
        terminar(new Blob(partes, { type: (r.mimeType || tipo || "audio/webm").split(";")[0] }));
      };
      grabador.current = r;
      r.start(1000);
      setSegundos(0);
      setEstado("grabando");
      const inicio = Date.now();
      reloj.current = setInterval(() => {
        const s = Math.floor((Date.now() - inicio) / 1000);
        setSegundos(s);
        if (s >= MAX_SEGUNDOS_AUDIO && r.state === "recording") r.stop();
      }, 250);
    } catch {
      setError("No pudimos usar el micrófono. Revisa que el navegador tenga permiso o sube un archivo de audio.");
    }
  }

  function detener() {
    if (grabador.current?.state === "recording") grabador.current.stop();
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
          <audio src={url} controls className="w-full" />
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
            <button type="button" onClick={grabar} className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700">
              <Mic className="size-4" /> Grabar ruido
            </button>
          )}
          <label className={cx("inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium ring-1 ring-line hover:ring-zinc-400")}>
            <Upload className="size-4" /> Subir audio
            <input type="file" accept="audio/*" className="sr-only" onChange={(e) => elegirArchivo(e.target.files?.[0])} />
          </label>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {estado === "listo" && (
        <p className="mt-2 text-xs text-muted">Hasta {MAX_SEGUNDOS_AUDIO} segundos. Acerca el teléfono al lugar del ruido (con el motor encendido si así se escucha).</p>
      )}
    </div>
  );
}
