"use client";

import { useId, useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { Area, Boton, Campo, Modal, cx, useAvisos } from "@/components/ui";
import {
  ARCADAS,
  CONDICION,
  CONDICIONES,
  NOMBRE_CARA,
  POR_CARA,
  carasEnDibujo,
  cuadrante,
  esSuperior,
  estadoDientes,
  resumenDiente,
  tipoDiente,
  type Cara,
  type Condicion,
  type Denticion,
  type EstadoDiente,
  type Hallazgo,
  type NuevoHallazgo,
  type TipoDiente,
} from "@/lib/odontograma";

/* ---------------------------------------------------------------------------------------------
 * Dibujo. Cada diente se dibuja de perfil (corona y raíces) y en vista oclusal (las 5 caras).
 * Coordenadas locales: el cuello del diente está en y = 0; la corona crece hacia +y y la raíz hacia −y.
 * Así queda la arcada superior (raíces arriba); la inferior se voltea.
 * ------------------------------------------------------------------------------------------- */

type Forma = { a: number; b: number; h: number; r: number; raices: 1 | 2 | 3; borde: "plano" | "punta" | "cuspides" | "molar" };

function forma(d: number): Forma {
  const tipo = tipoDiente(d);
  const sup = esSuperior(d);
  const temporal = cuadrante(d) >= 5;
  const f: Record<TipoDiente, Forma> = {
    central: { a: 7, b: sup ? 11.5 : 8, h: 30, r: 44, raices: 1, borde: "plano" },
    lateral: { a: 6, b: sup ? 9 : 8.5, h: 27, r: 42, raices: 1, borde: "plano" },
    canino: { a: 7.5, b: 10.5, h: 31, r: 54, raices: 1, borde: "punta" },
    premolar: { a: 7.5, b: 10.5, h: 28, r: 42, raices: sup && d % 10 === 4 ? 2 : 1, borde: "cuspides" },
    molar: { a: 11, b: 15.5, h: 27, r: 33, raices: sup ? 3 : 2, borde: "molar" },
  };
  const x = { ...f[tipo] };
  if (temporal) {
    x.a *= 0.85;
    x.b *= 0.85;
    x.h *= 0.85;
    x.r *= 0.75;
    if (tipo === "molar") x.raices = 2;
  }
  return x;
}

function rutaCorona({ a, b, h, borde }: Forma) {
  const lado = `M ${-a},0 C ${-b},${h * 0.2} ${-b * 1.04},${h * 0.62} ${-b * 0.92},${h * 0.88}`;
  const vuelta = `C ${b * 1.04},${h * 0.62} ${b},${h * 0.2} ${a},0 Z`;
  const fondo = {
    plano: `Q ${-b * 0.86},${h} ${-b * 0.55},${h} L ${b * 0.55},${h} Q ${b * 0.86},${h} ${b * 0.92},${h * 0.88}`,
    punta: `Q ${-b * 0.55},${h * 0.98} 0,${h * 1.08} Q ${b * 0.55},${h * 0.98} ${b * 0.92},${h * 0.88}`,
    cuspides: `Q ${-b * 0.7},${h * 1.04} ${-b * 0.28},${h * 1.01} Q 0,${h * 0.95} ${b * 0.28},${h * 1.01} Q ${b * 0.7},${h * 1.04} ${b * 0.92},${h * 0.88}`,
    molar: `Q ${-b * 0.78},${h * 1.05} ${-b * 0.45},${h * 1.02} Q ${-b * 0.2},${h * 0.95} 0,${h * 1.0} Q ${b * 0.2},${h * 0.95} ${b * 0.45},${h * 1.02} Q ${b * 0.78},${h * 1.05} ${b * 0.92},${h * 0.88}`,
  }[borde];
  return `${lado} ${fondo} ${vuelta}`;
}

function rutaRaiz({ a, r, raices }: Forma) {
  if (raices === 1) return `M ${-a},1 C ${-a * 1.02},${-r * 0.45} ${-a * 0.55},${-r * 0.94} 0,${-r} C ${a * 0.55},${-r * 0.94} ${a * 1.02},${-r * 0.45} ${a},1 Z`;
  // Dos raíces con su bifurcación.
  return `M ${-a},1 C ${-a * 1.05},${-r * 0.45} ${-a * 0.9},${-r * 0.88} ${-a * 0.6},${-r} C ${-a * 0.38},${-r * 0.92} ${-a * 0.2},${-r * 0.55} 0,${-r * 0.32} C ${a * 0.2},${-r * 0.55} ${a * 0.38},${-r * 0.92} ${a * 0.6},${-r} C ${a * 0.9},${-r * 0.88} ${a * 1.05},${-r * 0.45} ${a},1 Z`;
}

/** Contorno de la vista oclusal (incisivos y caninos más angostos; molares más cuadrados). */
function contornoOclusal(d: number) {
  const tipo = tipoDiente(d);
  const c = 16;
  if (tipo === "central" || tipo === "lateral") {
    const w = tipo === "central" ? 13 : 11.5;
    return `M ${c - w},${c} Q ${c - w},${c - 7} ${c},${c - 8} Q ${c + w},${c - 7} ${c + w},${c} Q ${c + w},${c + 7} ${c},${c + 8} Q ${c - w},${c + 7} ${c - w},${c} Z`;
  }
  if (tipo === "canino") return `M ${c - 11},${c} Q ${c - 10},${c - 9} ${c},${c - 11} Q ${c + 10},${c - 9} ${c + 11},${c} Q ${c + 10},${c + 9} ${c},${c + 11} Q ${c - 10},${c + 9} ${c - 11},${c} Z`;
  const w = tipo === "molar" ? 13.5 : 11.5;
  const rr = tipo === "molar" ? 6 : 7;
  const x0 = c - w,
    x1 = c + w,
    y0 = c - 12.5,
    y1 = c + 12.5;
  return `M ${x0 + rr},${y0} L ${x1 - rr},${y0} Q ${x1},${y0} ${x1},${y0 + rr} L ${x1},${y1 - rr} Q ${x1},${y1} ${x1 - rr},${y1} L ${x0 + rr},${y1} Q ${x0},${y1} ${x0},${y1 - rr} L ${x0},${y0 + rr} Q ${x0},${y0} ${x0 + rr},${y0} Z`;
}

const ANCHO = 40;
const ALTO_PERFIL = 96;

/** Diente de perfil: corona y raíces, con corona, prótesis, endodoncia, implante y extracción indicada. */
export function Perfil({ d, estado }: { d: number; estado?: EstadoDiente }) {
  const id = useId().replace(/:/g, "");
  const f = forma(d);
  const sup = esSuperior(d);
  const total = estado?.total ?? [];
  const implante = total.includes("implante");
  const corona = total.includes("corona");
  const protesis = total.includes("protesis");
  const endo = total.includes("endodoncia");
  const extraer = total.includes("extraccion_indicada");
  const cuello = sup ? ALTO_PERFIL - f.h - 6 : f.h + 6;
  const relleno = corona ? "#E0F2FE" : protesis ? "#FEF3C7" : `url(#c${id})`;
  const borde = corona ? CONDICION.corona.color : protesis ? CONDICION.protesis.color : "#C9C6BD";
  return (
    <svg viewBox={`0 0 ${ANCHO} ${ALTO_PERFIL}`} className="block h-[84px] w-full sm:h-[96px]" aria-hidden>
      <defs>
        <linearGradient id={`c${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#F2F0EA" />
          <stop offset="0.45" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#ECE9E1" />
        </linearGradient>
        <linearGradient id={`r${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#EEE2C6" />
          <stop offset="0.5" stopColor="#F8F1E1" />
          <stop offset="1" stopColor="#E8DABB" />
        </linearGradient>
      </defs>
      <g transform={`translate(${ANCHO / 2},${cuello}) scale(1,${sup ? 1 : -1})`}>
        {implante ? (
          <g>
            <path d={`M -4,1 L -3.2,${-f.r * 0.85} Q 0,${-f.r * 0.95} 3.2,${-f.r * 0.85} L 4,1 Z`} fill="#E4E4E7" stroke="#A1A1AA" strokeWidth="0.8" />
            {Array.from({ length: 6 }, (_, i) => (
              <line key={i} x1="-5" x2="5" y1={-4 - i * (f.r * 0.13)} y2={-6 - i * (f.r * 0.13)} stroke="#A1A1AA" strokeWidth="0.9" strokeLinecap="round" />
            ))}
          </g>
        ) : (
          <>
            {f.raices === 3 && (
              <path
                d={`M ${-f.a * 0.35},-4 C ${-f.a * 0.4},${-f.r * 0.6} ${-f.a * 0.15},${-f.r * 1.02} 0,${-f.r * 1.04} C ${f.a * 0.15},${-f.r * 1.02} ${f.a * 0.4},${-f.r * 0.6} ${f.a * 0.35},-4 Z`}
                fill="#E9DAB8"
                stroke="#D8C9A6"
                strokeWidth="0.8"
              />
            )}
            <path d={rutaRaiz(f)} fill={`url(#r${id})`} stroke="#D8C9A6" strokeWidth="0.9" strokeLinejoin="round" />
            {endo && (
              <path
                d={f.raices === 1 ? `M 0,2 L 0,${-f.r * 0.88}` : `M 0,2 L 0,${-f.r * 0.25} L ${-f.a * 0.55},${-f.r * 0.9} M 0,${-f.r * 0.25} L ${f.a * 0.55},${-f.r * 0.9}`}
                stroke={CONDICION.endodoncia.color}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            )}
          </>
        )}
        <path d={rutaCorona(f)} fill={relleno} stroke={borde} strokeWidth={corona || protesis ? 1.6 : 1} strokeLinejoin="round" />
      </g>
      {extraer && (
        <g stroke={CONDICION.extraccion_indicada.color} strokeWidth="2" strokeLinecap="round" opacity="0.85">
          <line x1="8" y1="14" x2={ANCHO - 8} y2={ALTO_PERFIL - 14} />
          <line x1={ANCHO - 8} y1="14" x2="8" y2={ALTO_PERFIL - 14} />
        </g>
      )}
    </svg>
  );
}

function Oclusal({ d, estado }: { d: number; estado?: EstadoDiente }) {
  const id = useId().replace(/:/g, "");
  const pos = carasEnDibujo(d);
  const contorno = contornoOclusal(d);
  const color = (c: Cara) => {
    const cond = estado?.caras[c];
    return cond ? CONDICION[cond].color : "transparent";
  };
  const S = 32,
    m = 10;
  return (
    <svg viewBox={`0 0 ${S} ${S}`} className="mx-auto block size-[30px] sm:size-[34px]" aria-hidden>
      <defs>
        <clipPath id={`o${id}`}>
          <path d={contorno} />
        </clipPath>
      </defs>
      <path d={contorno} fill="#FFFFFF" />
      <g clipPath={`url(#o${id})`} opacity="0.85">
        <polygon points={`0,0 ${S},0 ${S - m},${m} ${m},${m}`} fill={color(pos.arriba)} />
        <polygon points={`0,${S} ${S},${S} ${S - m},${S - m} ${m},${S - m}`} fill={color(pos.abajo)} />
        <polygon points={`0,0 ${m},${m} ${m},${S - m} 0,${S}`} fill={color(pos.izquierda)} />
        <polygon points={`${S},0 ${S - m},${m} ${S - m},${S - m} ${S},${S}`} fill={color(pos.derecha)} />
        <rect x={m} y={m} width={S - 2 * m} height={S - 2 * m} rx="2.5" fill={color("O")} />
      </g>
      <g clipPath={`url(#o${id})`} stroke="#DEDBD3" strokeWidth="0.8" fill="none">
        <rect x={m} y={m} width={S - 2 * m} height={S - 2 * m} rx="2.5" />
        <line x1="0" y1="0" x2={m} y2={m} />
        <line x1={S} y1="0" x2={S - m} y2={m} />
        <line x1="0" y1={S} x2={m} y2={S - m} />
        <line x1={S} y1={S} x2={S - m} y2={S - m} />
      </g>
      <path d={contorno} fill="none" stroke="#C9C6BD" strokeWidth="1" />
    </svg>
  );
}

function ColumnaDiente({ d, estado, activo, onClick }: { d: number; estado?: EstadoDiente; activo: boolean; onClick: () => void }) {
  const sup = esSuperior(d);
  const ausente = estado?.total.includes("ausente");
  const marcado = !!estado && (Object.keys(estado.caras).length > 0 || estado.total.length > 0);
  const numero = (
    <span
      className={cx(
        "mx-auto grid h-6 min-w-6 place-items-center rounded-full px-1 text-[11px] font-semibold tabular-nums transition",
        activo ? "bg-brand text-brand-ink" : marcado ? "text-zinc-900" : "text-zinc-400",
      )}
    >
      {d}
    </span>
  );
  return (
    <button
      type="button"
      onClick={onClick}
      title={`Diente ${d}: ${resumenDiente(estado)}`}
      aria-label={`Diente ${d}: ${resumenDiente(estado)}`}
      className={cx("flex w-10 shrink-0 flex-col items-stretch gap-1 rounded-2xl py-1 transition sm:w-11", activo ? "bg-zinc-100" : "hover:bg-zinc-100/70")}
    >
      {!sup && numero}
      {!sup && <Oclusal d={d} estado={estado} />}
      <div className={cx("transition", ausente && "opacity-20 grayscale")}>
        <Perfil d={d} estado={estado} />
      </div>
      {sup && <Oclusal d={d} estado={estado} />}
      {sup && numero}
    </button>
  );
}

/* ---------------------------------------------------------------------------------------------
 * Odontograma. No escribe en la base por sí mismo: quien lo usa decide qué hace al marcar
 * (guardarlo en el expediente, ligarlo a una cita o dejarlo en borrador hasta crear la cita).
 * ------------------------------------------------------------------------------------------- */

export type AccionesOdontograma = {
  registrar: (h: NuevoHallazgo) => Promise<string | null>;
  borrar?: (h: Hallazgo) => Promise<string | null>;
  puedeBorrar?: (h: Hallazgo) => boolean;
};

export function Odontograma({
  hallazgos,
  soloLectura,
  resaltar,
  ...acciones
}: { hallazgos: Hallazgo[]; soloLectura?: boolean; resaltar?: (h: Hallazgo) => boolean } & AccionesOdontograma) {
  const soloTemporal = hallazgos.length > 0 && hallazgos.every((h) => h.diente >= 51);
  const [denticion, setDenticion] = useState<Denticion>(soloTemporal ? "temporal" : "permanente");
  const [diente, setDiente] = useState<number | null>(null);
  const estados = useMemo(() => estadoDientes(hallazgos), [hallazgos]);
  const arcada = ARCADAS[denticion];
  const mitad = arcada.superior.length / 2;
  const usadas = useMemo(() => {
    const s = new Set<Condicion>();
    estados.forEach((e) => {
      Object.values(e.caras).forEach((c) => c && s.add(c));
      e.total.forEach((t) => s.add(t));
    });
    return CONDICIONES.filter((c) => s.has(c.id));
  }, [estados]);

  const fila = (dientes: readonly number[]) => (
    <div className="flex justify-center">
      <div className="flex gap-px pr-2">
        {dientes.slice(0, mitad).map((d) => (
          <ColumnaDiente key={d} d={d} estado={estados.get(d)} activo={diente === d} onClick={() => setDiente(d)} />
        ))}
      </div>
      <div className="w-px self-stretch bg-zinc-200" />
      <div className="flex gap-px pl-2">
        {dientes.slice(mitad).map((d) => (
          <ColumnaDiente key={d} d={d} estado={estados.get(d)} activo={diente === d} onClick={() => setDiente(d)} />
        ))}
      </div>
    </div>
  );

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-full bg-zinc-100 p-1 text-[13px]">
          {(["permanente", "temporal"] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDenticion(d)}
              className={cx("rounded-full px-3.5 py-1.5 font-medium transition", denticion === d ? "bg-white text-zinc-900 shadow-xs" : "text-muted")}
            >
              {d === "permanente" ? "Adulto" : "Infantil"}
            </button>
          ))}
        </div>
        {!soloLectura && <p className="text-xs text-muted">Toca un diente para marcarlo</p>}
      </div>

      {/* En teléfonos angostos se desliza de lado para que cada diente siga siendo fácil de tocar. */}
      <div className="-mx-4 overflow-x-auto px-4 pb-2 [scrollbar-width:thin]">
        <div className="mx-auto w-max rounded-3xl bg-gradient-to-b from-zinc-50/80 to-white px-3 py-4 ring-1 ring-inset ring-zinc-100">
          <div className="mb-1 flex justify-between px-1 text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-400">
            <span>Derecha</span>
            <span>Superior</span>
            <span>Izquierda</span>
          </div>
          {fila(arcada.superior)}
          <div className="mx-auto my-2 h-px w-full bg-zinc-200" />
          {fila(arcada.inferior)}
          <div className="mt-1 text-center text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-400">Inferior</div>
        </div>
      </div>
      <p className="mt-1 text-center text-[11px] text-zinc-400 sm:hidden">Desliza de lado para ver toda la boca</p>

      {usadas.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-zinc-600">
          {usadas.map((c) => (
            <span key={c.id} className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ background: c.color }} />
              {c.nombre}
            </span>
          ))}
        </div>
      )}

      {diente !== null && (
        <EditorDiente
          diente={diente}
          estado={estados.get(diente)}
          historial={hallazgos.filter((h) => h.diente === diente)}
          soloLectura={soloLectura}
          resaltar={resaltar}
          onCerrar={() => setDiente(null)}
          {...acciones}
        />
      )}
    </div>
  );
}

function EditorDiente({
  diente,
  estado,
  historial,
  soloLectura,
  resaltar,
  onCerrar,
  registrar,
  borrar,
  puedeBorrar,
}: {
  diente: number;
  estado?: EstadoDiente;
  historial: Hallazgo[];
  soloLectura?: boolean;
  resaltar?: (h: Hallazgo) => boolean;
  onCerrar: () => void;
} & AccionesOdontograma) {
  const avisar = useAvisos();
  const [condicion, setCondicion] = useState<Condicion>("caries");
  const [caras, setCaras] = useState<Cara[]>([]);
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const porCara = POR_CARA.includes(condicion) || condicion === "sano";

  async function guardar() {
    setError(null);
    if (POR_CARA.includes(condicion) && condicion !== "fractura" && !caras.length) return setError("Toca al menos una cara del diente.");
    setGuardando(true);
    const e = await registrar({ diente, condicion, caras: porCara ? caras : [], nota: nota.trim() || null });
    setGuardando(false);
    if (e) return setError(e);
    avisar(`Diente ${diente}: ${CONDICION[condicion].nombre.toLowerCase()}`);
    setCaras([]);
    setNota("");
  }

  async function quitar(h: Hallazgo) {
    if (!borrar) return;
    const e = await borrar(h);
    if (e) avisar(e, "error");
  }

  const fecha = (s: string) => new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short" }).format(new Date(s));

  return (
    <Modal abierto titulo={`Diente ${diente}`} onCerrar={onCerrar}>
      <div className="-mt-1 mb-5 flex items-center gap-4 rounded-2xl bg-zinc-50 p-3">
        <div className="w-11 shrink-0">
          <Perfil d={diente} estado={estado} />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Estado actual</p>
          <p className="text-sm font-medium">{resumenDiente(estado)}</p>
        </div>
      </div>

      {!soloLectura && (
        <div className="space-y-5">
          <div>
            <p className="mb-2 text-[13px] font-medium text-zinc-700">¿Qué encontraste?</p>
            <div className="flex flex-wrap gap-1.5">
              {CONDICIONES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCondicion(c.id)}
                  className={cx(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] ring-1 ring-inset transition",
                    condicion === c.id ? "bg-zinc-900 text-white ring-zinc-900" : "text-zinc-700 ring-line hover:ring-zinc-400",
                  )}
                >
                  <span className="size-2 rounded-full" style={{ background: c.color }} />
                  {c.nombre}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-muted">{CONDICION[condicion].ayuda}.</p>
          </div>

          {porCara && (
            <div>
              <p className="mb-2 text-[13px] font-medium text-zinc-700">
                Toca las caras {condicion === "sano" && <span className="font-normal text-muted">(ninguna = todo el diente)</span>}
              </p>
              <div className="flex items-center gap-4">
                <SelectorCaras diente={diente} estado={estado} caras={caras} onCambio={setCaras} />
                <ul className="space-y-0.5 text-xs text-muted">
                  {(["O", "M", "D", "V", "L"] as Cara[]).map((c) => (
                    <li key={c} className={cx(caras.includes(c) && "font-medium text-zinc-900")}>
                      <strong className="inline-block w-4">{c}</strong> {NOMBRE_CARA[c]}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <Campo etiqueta="Nota (opcional)">
            <Area value={nota} onChange={(e) => setNota(e.target.value)} maxLength={300} placeholder="Ej. sensibilidad al frío" />
          </Campo>
          {error && <p className="text-sm text-rose-600">{error}</p>}
          <Boton onClick={guardar} cargando={guardando} className="w-full">
            Marcar diente {diente}
          </Boton>
        </div>
      )}

      <div className={cx(!soloLectura && "mt-6 border-t border-line pt-4")}>
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">Historial del diente</p>
        {historial.length ? (
          <ul className="space-y-2.5">
            {[...historial]
              .sort((a, b) => b.creado_en.localeCompare(a.creado_en))
              .map((h) => (
                <li key={h.id} className="flex items-start gap-2.5 text-sm">
                  <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: CONDICION[h.condicion].color }} />
                  <div className="min-w-0 flex-1">
                    <p>
                      <span className="font-medium">{CONDICION[h.condicion].nombre}</span>
                      {h.caras.length > 0 && <span className="text-muted"> · {h.caras.join(", ")}</span>}
                      {resaltar?.(h) && <span className="ml-1.5 rounded-full bg-zinc-100 px-1.5 py-0.5 text-[11px] font-medium text-zinc-700">esta cita</span>}
                    </p>
                    {h.nota && <p className="text-zinc-600">{h.nota}</p>}
                    <p className="text-xs text-muted">{fecha(h.creado_en)}</p>
                  </div>
                  {!soloLectura && borrar && puedeBorrar?.(h) && (
                    <button type="button" onClick={() => quitar(h)} className="p-1 text-muted hover:text-rose-600" aria-label="Quitar marca">
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </li>
              ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Sin marcas en este diente.</p>
        )}
      </div>
    </Modal>
  );
}

/** Vista oclusal grande: las caras se tocan directamente. */
function SelectorCaras({ diente, estado, caras, onCambio }: { diente: number; estado?: EstadoDiente; caras: Cara[]; onCambio: (c: Cara[]) => void }) {
  const pos = carasEnDibujo(diente);
  const S = 32,
    m = 10;
  const alternar = (c: Cara) => onCambio(caras.includes(c) ? caras.filter((x) => x !== c) : [...caras, c]);
  const zona = (c: Cara, puntos: string) => {
    const elegida = caras.includes(c);
    const previa = estado?.caras[c];
    return (
      <polygon
        points={puntos}
        fill={elegida ? "var(--brand)" : previa ? CONDICION[previa].color : "#FFFFFF"}
        fillOpacity={elegida ? 0.9 : previa ? 0.3 : 1}
        className="cursor-pointer transition hover:fill-zinc-100"
        onClick={() => alternar(c)}
      >
        <title>{NOMBRE_CARA[c]}</title>
      </polygon>
    );
  };
  return (
    <svg viewBox={`-1 -1 ${S + 2} ${S + 2}`} className="size-28 shrink-0" role="group" aria-label="Caras del diente">
      <g stroke="#C9C6BD" strokeWidth="0.6" strokeLinejoin="round">
        {zona(pos.arriba, `0,0 ${S},0 ${S - m},${m} ${m},${m}`)}
        {zona(pos.abajo, `0,${S} ${S},${S} ${S - m},${S - m} ${m},${S - m}`)}
        {zona(pos.izquierda, `0,0 ${m},${m} ${m},${S - m} 0,${S}`)}
        {zona(pos.derecha, `${S},0 ${S - m},${m} ${S - m},${S - m} ${S},${S}`)}
        {zona("O", `${m},${m} ${S - m},${m} ${S - m},${S - m} ${m},${S - m}`)}
      </g>
      <g fontSize="4.2" fontWeight="600" fill="#52525B" textAnchor="middle" pointerEvents="none">
        <text x={S / 2} y={m / 2 + 1.5}>{pos.arriba}</text>
        <text x={S / 2} y={S - m / 2 + 1.5}>{pos.abajo}</text>
        <text x={m / 2} y={S / 2 + 1.5}>{pos.izquierda}</text>
        <text x={S - m / 2} y={S / 2 + 1.5}>{pos.derecha}</text>
        <text x={S / 2} y={S / 2 + 1.5}>O</text>
      </g>
    </svg>
  );
}
