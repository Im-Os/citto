"use client";

import { useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { Area, Boton, Campo, Modal, cx, useAvisos } from "@/components/ui";
import {
  ARCADAS,
  CONDICION,
  CONDICIONES,
  NOMBRE_CARA,
  POR_CARA,
  carasEnDibujo,
  estadoDientes,
  resumenDiente,
  type Cara,
  type Condicion,
  type Denticion,
  type EstadoDiente,
  type Hallazgo,
} from "@/lib/odontograma";
import { mensajeError, supabase } from "@/lib/supabase";

const L = 40; // lado del diente en el dibujo
const M = 11; // ancho de las caras laterales

/** Un diente con sus 5 caras (vista oclusal), coloreado según su estado. */
function Diente({ n, estado, onClick, activo }: { n: number; estado?: EstadoDiente; onClick: () => void; activo: boolean }) {
  const pos = carasEnDibujo(n);
  const color = (c: Cara) => (estado?.caras[c] ? CONDICION[estado.caras[c]!].color : "white");
  const total = estado?.total ?? [];
  const ausente = total.includes("ausente");
  const extraer = total.includes("extraccion_indicada");
  const etiquetas = total.filter((t) => !["ausente", "extraccion_indicada"].includes(t));
  const sup = [1, 2, 5, 6].includes(Math.floor(n / 10));
  return (
    <button
      type="button"
      onClick={onClick}
      title={`Diente ${n}: ${resumenDiente(estado)}`}
      className={cx("flex flex-col items-center gap-0.5 rounded-lg p-0.5 transition hover:bg-zinc-100", activo && "bg-zinc-100 ring-2 ring-brand")}
    >
      {sup && <span className="text-[11px] font-semibold tabular-nums text-zinc-600">{n}</span>}
      <svg viewBox={`0 0 ${L} ${L}`} className={cx("size-8 sm:size-9", ausente && "opacity-30")}>
        <g stroke="#52525B" strokeWidth="1" strokeLinejoin="round">
          <polygon points={`0,0 ${L},0 ${L - M},${M} ${M},${M}`} fill={color(pos.arriba)} />
          <polygon points={`0,${L} ${L},${L} ${L - M},${L - M} ${M},${L - M}`} fill={color(pos.abajo)} />
          <polygon points={`0,0 ${M},${M} ${M},${L - M} 0,${L}`} fill={color(pos.izquierda)} />
          <polygon points={`${L},0 ${L - M},${M} ${L - M},${L - M} ${L},${L}`} fill={color(pos.derecha)} />
          <rect x={M} y={M} width={L - 2 * M} height={L - 2 * M} fill={color("O")} />
        </g>
        {total.includes("corona") && <circle cx={L / 2} cy={L / 2} r={L / 2 - 1} fill="none" stroke={CONDICION.corona.color} strokeWidth="3" />}
        {(ausente || extraer) && (
          <g stroke={ausente ? "#3F3F46" : CONDICION.extraccion_indicada.color} strokeWidth="3.5" strokeLinecap="round">
            <line x1="5" y1="5" x2={L - 5} y2={L - 5} />
            <line x1={L - 5} y1="5" x2="5" y2={L - 5} />
          </g>
        )}
      </svg>
      {!sup && <span className="text-[11px] font-semibold tabular-nums text-zinc-600">{n}</span>}
      <span className="flex h-2 gap-0.5">
        {etiquetas.map((t) => (
          <span key={t} className="size-2 rounded-full" style={{ background: CONDICION[t].color }} title={CONDICION[t].nombre} />
        ))}
      </span>
    </button>
  );
}

export function Odontograma({
  tallerId,
  clienteId,
  hallazgos,
  usuarioId,
  citaId,
  soloLectura,
  onCambio,
}: {
  tallerId: string;
  clienteId: string;
  hallazgos: Hallazgo[];
  usuarioId: string;
  citaId?: string | null;
  soloLectura?: boolean;
  onCambio: () => void;
}) {
  const tieneTemporales = hallazgos.some((h) => h.diente >= 51);
  const [denticion, setDenticion] = useState<Denticion>(tieneTemporales && !hallazgos.some((h) => h.diente < 51) ? "temporal" : "permanente");
  const [diente, setDiente] = useState<number | null>(null);
  const estados = useMemo(() => estadoDientes(hallazgos), [hallazgos]);
  const arcada = ARCADAS[denticion];
  const mitad = arcada.superior.length / 2;

  const fila = (dientes: readonly number[]) => (
    <div className="flex justify-center">
      <div className="flex border-r-2 border-zinc-300 pr-1">
        {dientes.slice(0, mitad).map((d) => (
          <Diente key={d} n={d} estado={estados.get(d)} activo={diente === d} onClick={() => setDiente(d)} />
        ))}
      </div>
      <div className="flex pl-1">
        {dientes.slice(mitad).map((d) => (
          <Diente key={d} n={d} estado={estados.get(d)} activo={diente === d} onClick={() => setDiente(d)} />
        ))}
      </div>
    </div>
  );

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-zinc-100 p-1 text-sm">
          {(["permanente", "temporal"] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDenticion(d)}
              className={cx("rounded-lg px-3 py-1.5 font-medium", denticion === d ? "bg-white shadow-xs" : "text-muted")}
            >
              {d === "permanente" ? "Permanente" : "Temporal (niños)"}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted">Toca un diente para registrar un hallazgo.</p>
      </div>

      {/* El dibujo se desplaza de lado en teléfonos angostos en vez de encogerse hasta no leerse. */}
      <div className="-mx-2 overflow-x-auto px-2 pb-1">
        <div className="mx-auto w-max space-y-3 py-1">
          <p className="text-center text-[11px] font-medium uppercase tracking-wide text-muted">Superior · derecha del paciente ←</p>
          {fila(arcada.superior)}
          <div className="border-t border-dashed border-zinc-300" />
          {fila(arcada.inferior)}
          <p className="text-center text-[11px] font-medium uppercase tracking-wide text-muted">Inferior</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-zinc-600">
        {CONDICIONES.filter((c) => c.id !== "sano").map((c) => (
          <span key={c.id} className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: c.color }} />
            {c.nombre}
          </span>
        ))}
      </div>

      {diente !== null && (
        <EditorDiente
          diente={diente}
          estado={estados.get(diente)}
          historial={hallazgos.filter((h) => h.diente === diente)}
          tallerId={tallerId}
          clienteId={clienteId}
          usuarioId={usuarioId}
          citaId={citaId}
          soloLectura={soloLectura}
          onCerrar={() => setDiente(null)}
          onCambio={onCambio}
        />
      )}
    </div>
  );
}

function EditorDiente({
  diente,
  estado,
  historial,
  tallerId,
  clienteId,
  usuarioId,
  citaId,
  soloLectura,
  onCerrar,
  onCambio,
}: {
  diente: number;
  estado?: EstadoDiente;
  historial: Hallazgo[];
  tallerId: string;
  clienteId: string;
  usuarioId: string;
  citaId?: string | null;
  soloLectura?: boolean;
  onCerrar: () => void;
  onCambio: () => void;
}) {
  const avisar = useAvisos();
  const [condicion, setCondicion] = useState<Condicion>("caries");
  const [caras, setCaras] = useState<Cara[]>([]);
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ahora] = useState(() => Date.now());
  const porCara = POR_CARA.includes(condicion) || condicion === "sano";
  const pos = carasEnDibujo(diente);
  const ordenCaras: Cara[] = [pos.arriba, pos.izquierda, "O", pos.derecha, pos.abajo];

  async function guardar() {
    setError(null);
    if (POR_CARA.includes(condicion) && condicion !== "fractura" && !caras.length) return setError("Elige al menos una cara.");
    setGuardando(true);
    const { error: e } = await supabase()
      .from("odontograma")
      .insert({
        taller_id: tallerId,
        cliente_id: clienteId,
        diente,
        condicion,
        caras: porCara ? caras : [],
        nota: nota.trim() || null,
        cita_id: citaId ?? null,
      });
    setGuardando(false);
    if (e) return setError(mensajeError(e));
    avisar(`Diente ${diente}: ${CONDICION[condicion].nombre.toLowerCase()} registrado`);
    setCaras([]);
    setNota("");
    onCambio();
  }

  async function borrar(h: Hallazgo) {
    if (!confirm("¿Borrar este registro? Solo se puede el mismo día en que lo hiciste.")) return;
    const { error: e } = await supabase().from("odontograma").delete().eq("id", h.id);
    if (e) return avisar(mensajeError(e), "error");
    onCambio();
  }

  const fecha = (s: string) => new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short" }).format(new Date(s));
  const puedeBorrar = (h: Hallazgo) => h.creado_por === usuarioId && ahora - new Date(h.creado_en).getTime() < 24 * 3600e3;

  return (
    <Modal abierto titulo={`Diente ${diente}`} onCerrar={onCerrar}>
      <p className="-mt-1 mb-4 text-sm text-muted">Estado actual: {resumenDiente(estado)}</p>
      {!soloLectura && (
        <div className="space-y-4">
          <div>
            <p className="mb-1.5 text-[13px] font-medium text-zinc-700">Hallazgo</p>
            <div className="flex flex-wrap gap-1.5">
              {CONDICIONES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCondicion(c.id)}
                  className={cx(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm ring-1 ring-inset",
                    condicion === c.id ? "bg-zinc-900 text-white ring-zinc-900" : "ring-line hover:ring-zinc-400",
                  )}
                >
                  <span className="size-2.5 rounded-full" style={{ background: c.color }} />
                  {c.nombre}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-muted">{CONDICION[condicion].ayuda}.</p>
          </div>

          {porCara && (
            <div>
              <p className="mb-1.5 text-[13px] font-medium text-zinc-700">Caras {condicion === "sano" && "(vacío = todo el diente)"}</p>
              <div className="flex flex-wrap gap-1.5">
                {ordenCaras.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCaras((x) => (x.includes(c) ? x.filter((y) => y !== c) : [...x, c]))}
                    className={cx(
                      "rounded-xl px-3 py-2 text-sm ring-1 ring-inset",
                      caras.includes(c) ? "bg-brand text-brand-ink ring-brand" : "ring-line hover:ring-zinc-400",
                    )}
                  >
                    <strong>{c}</strong> <span className="opacity-80">{NOMBRE_CARA[c]}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <Campo etiqueta="Nota (opcional)">
            <Area value={nota} onChange={(e) => setNota(e.target.value)} maxLength={300} placeholder="Ej. sensibilidad al frío" />
          </Campo>
          {error && <p className="text-sm text-rose-600">{error}</p>}
          <Boton onClick={guardar} cargando={guardando} className="w-full">
            Registrar en diente {diente}
          </Boton>
        </div>
      )}

      <div className={cx(!soloLectura && "mt-6 border-t border-line pt-4")}>
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">Historial del diente</p>
        {historial.length ? (
          <ul className="space-y-2">
            {[...historial]
              .sort((a, b) => b.creado_en.localeCompare(a.creado_en))
              .map((h) => (
                <li key={h.id} className="flex items-start gap-2 text-sm">
                  <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: CONDICION[h.condicion].color }} />
                  <div className="min-w-0 flex-1">
                    <p>
                      <strong>{CONDICION[h.condicion].nombre}</strong>
                      {h.caras.length > 0 && <span className="text-muted"> · {h.caras.join(", ")}</span>}
                    </p>
                    {h.nota && <p className="text-zinc-600">{h.nota}</p>}
                    <p className="text-xs text-muted">{fecha(h.creado_en)}</p>
                  </div>
                  {!soloLectura && puedeBorrar(h) && (
                    <button type="button" onClick={() => borrar(h)} className="p-1 text-muted hover:text-rose-600" aria-label="Borrar registro">
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </li>
              ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Aún no hay registros de este diente.</p>
        )}
      </div>
    </Modal>
  );
}
