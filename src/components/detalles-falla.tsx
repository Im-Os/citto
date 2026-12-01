"use client";

import { useState } from "react";
import { ChevronDown, Gauge, Mic } from "lucide-react";
import { cx } from "@/components/ui";
import { PanelTestigos } from "@/components/testigos";
import { GrabarAudio } from "@/components/grabar-audio";

/** Sección opcional del formulario de cita: testigos encendidos y audio del ruido. */
export function DetallesFalla({
  testigos,
  onTestigos,
  onAudio,
  abierta: abiertaInicial = false,
}: {
  testigos: string[];
  onTestigos: (v: string[]) => void;
  onAudio: (a: Blob | null) => void;
  abierta?: boolean;
}) {
  const [abierta, setAbierta] = useState(abiertaInicial);
  const [audio, setAudio] = useState(false);
  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => setAbierta(!abierta)}
        className="flex w-full items-center gap-3 rounded-xl bg-zinc-50 p-3 text-left ring-1 ring-line hover:ring-zinc-400"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-zinc-950 text-amber-400">
          <Gauge className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">¿Tiene testigos encendidos? (opcional)</span>
          <span className="block text-sm text-muted">
            {testigos.length ? `${testigos.length} seleccionado${testigos.length > 1 ? "s" : ""}` : "Toca los que veas prendidos en el tablero"}
          </span>
        </span>
        <ChevronDown className={cx("size-5 shrink-0 text-muted transition", abierta && "rotate-180")} />
      </button>
      {abierta && <PanelTestigos valor={testigos} onChange={onTestigos} />}

      <div className="pt-1">
        <p className="mb-2 flex items-center gap-2 text-sm font-medium text-zinc-700">
          <Mic className="size-4 text-brand" /> ¿Hace algún ruido? Grábalo (opcional)
        </p>
        <GrabarAudio
          onCambio={(a) => {
            setAudio(!!a);
            onAudio(a);
          }}
        />
        {audio && <p className="mt-1.5 text-xs text-emerald-700">Listo. El audio se enviará con tu cita.</p>}
      </div>
    </div>
  );
}

/** Sube testigos y audio de una cita recién creada. Nunca lanza error: la cita ya quedó guardada. */
export async function enviarDetallesCita(p: { token?: string; citaId?: string; accessToken?: string; testigos: string[]; audio: Blob | null }) {
  if (!p.testigos.length && !p.audio) return true;
  const form = new FormData();
  if (p.token) form.set("token", p.token);
  if (p.citaId) form.set("cita_id", p.citaId);
  form.set("testigos", JSON.stringify(p.testigos));
  if (p.audio) form.set("audio", p.audio, `ruido.${p.audio.type.includes("mp4") ? "m4a" : p.audio.type.split("/")[1] || "webm"}`);
  try {
    const r = await fetch("/api/citas/detalles", {
      method: "POST",
      body: form,
      headers: p.accessToken ? { authorization: `Bearer ${p.accessToken}` } : undefined,
    });
    return r.ok;
  } catch {
    return false;
  }
}
