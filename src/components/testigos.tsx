"use client";

import { cx } from "@/components/ui";
import { TESTIGOS, leerTestigo, type Gravedad } from "@/lib/testigos";

const COLOR: Record<Gravedad, string> = { rojo: "#ff3b30", ambar: "#ffb020" };

/** Símbolos estilo ISO 2575 dibujados a mano (24×24, trazo = currentColor). */
const TRAZOS: Record<string, React.ReactNode> = {
  aceite: (
    <>
      <path d="M2.5 9.5 5 11h3.5V9.5h4V11H15l6-2.5-5.5 6.5H5.5V11" />
      <path d="M8.5 8h4M10.5 8V9.5" />
      <path d="M20.5 14.5c0 1-.5 1.8-1.1 1.8s-1.1-.8-1.1-1.8 1.1-2.3 1.1-2.3 1.1 1.3 1.1 2.3z" fill="currentColor" stroke="none" />
    </>
  ),
  temperatura: (
    <>
      <path d="M12 3v10.5M12 4.5h3M12 7.5h3M12 10.5h3" />
      <circle cx="12" cy="15.5" r="2" fill="currentColor" />
      <path d="M3 20c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0 3-1 4.5 0" />
    </>
  ),
  bateria: (
    <>
      <rect x="3" y="8" width="18" height="11" rx="1" />
      <path d="M6 8V6h3v2M15 8V6h3v2M6 13.5h3M15 13.5h3M16.5 12v3" />
    </>
  ),
  frenos: (
    <>
      <circle cx="12" cy="12" r="6" />
      <path d="M12 8.5v4.2M12 15.4v.1M4.6 6.4a9.5 9.5 0 0 0 0 11.2M19.4 6.4a9.5 9.5 0 0 1 0 11.2" />
    </>
  ),
  abs: (
    <>
      <circle cx="12" cy="12" r="6" />
      <path d="M4.6 6.4a9.5 9.5 0 0 0 0 11.2M19.4 6.4a9.5 9.5 0 0 1 0 11.2" />
      <text x="12" y="13.9" textAnchor="middle" fontSize="5.4" fontWeight="700" fill="currentColor" stroke="none" fontFamily="Arial, sans-serif">
        ABS
      </text>
    </>
  ),
  bolsa_aire: (
    <>
      <circle cx="7.5" cy="4.5" r="1.6" fill="currentColor" stroke="none" />
      <path d="M7 7.5 8 13h5l2.5 6.5M5.5 8l1 7.5h5" />
      <circle cx="15.5" cy="8.5" r="3.6" />
    </>
  ),
  direccion: (
    <>
      <circle cx="10.5" cy="12" r="6.5" />
      <circle cx="10.5" cy="12" r="1.6" />
      <path d="M4 12h4.9M12.1 12H17M10.5 13.6v4.9M21 8.5v5M21 16v.1" />
    </>
  ),
  motor: (
    <path d="M3 10.5v5M3 13h2M5 9.5h2.5l1.2-2h5.3v2h2l2 2h1.5V10H21v7.5h-1.5V16H18l-2 2.5H8L5 16z M9 7.5V5.5h4.5v2" />
  ),
  estabilidad: (
    <>
      <path d="M6.5 11.5 8.3 7h7.4l1.8 4.5M5 11.5h14v4H5zM7 15.5v1.8M17 15.5v1.8" />
      <path d="M5 21c1.3-1.6 2.6 1.6 3.9 0s2.6-1.6 3.9 0M12.2 21c1.3-1.6 2.6 1.6 3.9 0s2.6-1.6 3.9 0" />
    </>
  ),
  llantas: (
    <>
      <path d="M6.5 4.5c-2.3 4.3-2.3 10.7 0 15M17.5 4.5c2.3 4.3 2.3 10.7 0 15M6.5 19.5h11" />
      <path d="M8.5 19.5V21M11 19.5V21M13 19.5V21M15.5 19.5V21M12 8v5.5M12 16v.1" />
    </>
  ),
  balatas: (
    <>
      <circle cx="12" cy="12" r="6" />
      <path d="M4.6 6.4a9.5 9.5 0 0 0 0 11.2M19.4 6.4a9.5 9.5 0 0 1 0 11.2" strokeDasharray="2.2 1.8" />
      <circle cx="12" cy="12" r="2.4" />
    </>
  ),
  transmision: (
    <>
      <circle cx="12" cy="12" r="7" strokeWidth="3" strokeDasharray="2.6 2.9" />
      <circle cx="12" cy="12" r="5" />
      <path d="M12 9.2v3.4M12 14.9v.1" />
    </>
  ),
  bujias: <path d="M2 12h2c1-4 2.2-4 3 0s2 4 3 0 2-4 3 0 2 4 3 0 2-4 3 0h3" />,
  dpf: (
    <>
      <rect x="4" y="7.5" width="16" height="9" rx="2" />
      <path d="M1.5 12H4M20 12h2.5" />
      {[7, 10, 13, 16].flatMap((x, i) => [
        <circle key={`a${i}`} cx={x + 0.5} cy="10.5" r=".8" fill="currentColor" stroke="none" />,
        <circle key={`b${i}`} cx={x - 0.5} cy="13.5" r=".8" fill="currentColor" stroke="none" />,
      ])}
    </>
  ),
  inmovilizador: (
    <>
      <path d="M3 15.5 4.8 11h8.4l1.8 4.5V19H3zM5 19v1.5M13 19v1.5" />
      <circle cx="19" cy="5.5" r="2" />
      <path d="M19 7.5v7.5M19 11h1.8M19 13.2h1.4" />
    </>
  ),
  servicio: (
    <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94z" />
  ),
  gasolina: (
    <>
      <path d="M5 20.5V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15.5M3.5 20.5h12M7 6.5h5V10H7z" />
      <path d="M14 9h1.8l2 2v6a1.4 1.4 0 0 0 2.8 0V8.5l-2-2" />
    </>
  ),
};

export function IconoTestigo({ id, encendido = true, className }: { id: string; encendido?: boolean; className?: string }) {
  const t = TESTIGOS.find((x) => x.id === id);
  const color = t ? COLOR[t.gravedad] : "#ffb020";
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
      style={encendido ? { color, filter: `drop-shadow(0 0 3px ${color}) drop-shadow(0 0 7px ${color}99)` } : { color: "#3f3f46" }}
    >
      {TRAZOS[id]}
    </svg>
  );
}

/** Tablero oscuro donde el cliente "enciende" los testigos que ve en su auto. */
export function PanelTestigos({ valor, onChange }: { valor: string[]; onChange: (v: string[]) => void }) {
  const activos = new Map(valor.map((v) => [v.split(":")[0], v.endsWith(":parpadea")]));

  function alternar(id: string) {
    if (activos.has(id)) onChange(valor.filter((v) => v.split(":")[0] !== id));
    else onChange([...valor, id]);
  }
  function parpadeo(id: string, si: boolean) {
    onChange(valor.map((v) => (v.split(":")[0] === id ? (si ? `${id}:parpadea` : id) : v)));
  }

  const seleccion = valor.map(leerTestigo).filter((x) => x !== null);

  return (
    <div>
      <div className="rounded-2xl bg-zinc-950 p-3 ring-1 ring-zinc-800 shadow-inner sm:p-4">
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
          {TESTIGOS.map((t) => {
            const on = activos.has(t.id);
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => alternar(t.id)}
                aria-pressed={on}
                className={cx(
                  "flex flex-col items-center gap-1.5 rounded-xl px-1 py-2.5 transition",
                  on ? "bg-zinc-900 ring-1 ring-zinc-700" : "hover:bg-zinc-900/60",
                )}
              >
                <IconoTestigo id={t.id} encendido={on} className={cx("size-9", on && activos.get(t.id) && "animate-[parpadeo_1s_steps(2,start)_infinite]")} />
                <span className={cx("text-center text-[11px] leading-tight", on ? "text-white" : "text-zinc-500")}>{t.nombre}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-zinc-800 pt-3 text-xs text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ background: COLOR.rojo }} /> Rojo: grave, conviene no manejar
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ background: COLOR.ambar }} /> Amarillo: revisar pronto
          </span>
        </div>
      </div>

      {seleccion.length > 0 && (
        <ul className="mt-3 space-y-2">
          {seleccion.map(({ testigo: t, parpadea }) => (
            <li key={t.id} className="rounded-xl bg-white p-3 ring-1 ring-line">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-zinc-950">
                  <IconoTestigo id={t.id} className="size-6" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{t.nombre}</p>
                  <p className="text-sm text-muted">{parpadea && t.parpadeo ? t.parpadeo : t.significado}</p>
                </div>
              </div>
              {t.parpadeo && (
                <div className="mt-2 flex flex-wrap items-center gap-2 pl-[52px] text-sm">
                  <span className="text-zinc-700">¿Cómo se ve?</span>
                  {[
                    { si: false, txt: "Fijo" },
                    { si: true, txt: "Parpadea" },
                  ].map((o) => (
                    <button
                      key={o.txt}
                      type="button"
                      onClick={() => parpadeo(t.id, o.si)}
                      className={cx("rounded-full px-3 py-1 ring-1 transition", parpadea === o.si ? "bg-zinc-900 text-white ring-zinc-900" : "bg-white ring-line hover:ring-zinc-400")}
                    >
                      {o.txt}
                    </button>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Vista compacta para el taller (detalle de la cita). */
export function ResumenTestigos({ claves }: { claves: string[] }) {
  const lista = claves.map(leerTestigo).filter((x) => x !== null);
  if (!lista.length) return null;
  return (
    <div className="rounded-xl bg-zinc-950 p-2.5">
      <div className="flex flex-wrap gap-2">
        {lista.map(({ testigo: t, parpadea }) => (
          <span key={t.id} className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 py-1 pl-1.5 pr-2.5 text-xs text-zinc-100">
            <IconoTestigo id={t.id} className={cx("size-5", parpadea && "animate-[parpadeo_1s_steps(2,start)_infinite]")} />
            {t.nombre}
            {parpadea && <span className="text-zinc-400">· parpadea</span>}
          </span>
        ))}
      </div>
    </div>
  );
}
