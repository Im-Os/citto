"use client";

import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { cx } from "@/components/ui";
import { GIRO } from "@/giros";

export type Tema = "sistema" | "claro" | "oscuro";
const CLAVE = "myrac:tema";

/** Se ejecuta en <head> antes de pintar: evita el destello blanco al abrir en modo noche. */
export const SCRIPT_TEMA = `(function(){try{var t=localStorage.getItem("${CLAVE}")||"sistema";var o=t==="oscuro"||(t==="sistema"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("oscuro",o)}catch(e){}})()`;

function aplicar(t: Tema) {
  const oscuro = t === "oscuro" || (t === "sistema" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("oscuro", oscuro);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", oscuro ? "#0e0e10" : GIRO.colorTema);
}

function leer(): Tema {
  try {
    const t = localStorage.getItem(CLAVE);
    return t === "claro" || t === "oscuro" ? t : "sistema";
  } catch {
    return "sistema";
  }
}

/** Sigue los cambios del sistema (p. ej. el celular pasa a modo noche al anochecer). Montar una vez. */
export function SeguirTema() {
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const cambio = () => leer() === "sistema" && aplicar("sistema");
    mq.addEventListener("change", cambio);
    return () => mq.removeEventListener("change", cambio);
  }, []);
  return null;
}

/** Selector Sistema / Claro / Oscuro. */
export function SelectorTema({ claro: fondoOscuro = false, className }: { claro?: boolean; className?: string }) {
  const [tema, setTema] = useState<Tema>("sistema");
  useEffect(() => setTema(leer()), []);

  function elegir(t: Tema) {
    setTema(t);
    try {
      localStorage.setItem(CLAVE, t);
    } catch {}
    // Animación de "pintura" si el navegador la soporta; si no, cambia al instante.
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (doc.startViewTransition && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) doc.startViewTransition(() => aplicar(t));
    else aplicar(t);
  }

  const opciones: { t: Tema; Icono: typeof Sun; txt: string }[] = [
    { t: "claro", Icono: Sun, txt: "Claro" },
    { t: "oscuro", Icono: Moon, txt: "Noche" },
    { t: "sistema", Icono: Monitor, txt: "Auto" },
  ];
  return (
    <div role="radiogroup" aria-label="Tema" className={cx("grid grid-cols-3 gap-1 rounded-xl p-1", fondoOscuro ? "bg-white/5 ring-1 ring-white/10" : "bg-zinc-100", className)}>
      {opciones.map(({ t, Icono, txt }) => (
        <button
          key={t}
          role="radio"
          aria-checked={tema === t}
          onClick={() => elegir(t)}
          className={cx(
            "flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition",
            tema === t ? (fondoOscuro ? "bg-white/15 text-white" : "bg-white text-zinc-900 shadow-sm") : fondoOscuro ? "text-zinc-400 hover:text-white" : "text-muted hover:text-zinc-900",
          )}
        >
          <Icono className="size-3.5" /> {txt}
        </button>
      ))}
    </div>
  );
}
