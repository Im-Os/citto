"use client";

import { cx } from "@/components/ui";
import { TESTIGOS, leerTestigo, type Gravedad } from "@/lib/testigos";
import { SVG_TESTIGOS } from "@/lib/iconos-testigos";

const COLOR: Record<Gravedad, string> = { rojo: "#ff3b30", ambar: "#ffb020" };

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
      style={encendido ? { color, filter: `drop-shadow(0 0 3px ${color}) drop-shadow(0 0 7px ${color}99)` } : { color: "#52525b" }}
      dangerouslySetInnerHTML={{ __html: SVG_TESTIGOS[id] ?? "" }}
    />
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
