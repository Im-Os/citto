"use client";

import { Check, Circle } from "lucide-react";
import { cx } from "@/components/ui";

/**
 * Política de contraseñas de Citto (cuentas nuevas y cambios de contraseña).
 * Debe coincidir con Supabase → Authentication → Sign In / Providers → Email:
 * longitud mínima 10 y "Lowercase, uppercase letters, digits and symbols".
 */
export const MIN_CONTRASENA = 10;

const REGLAS: { texto: string; cumple: (c: string) => boolean }[] = [
  { texto: `Al menos ${MIN_CONTRASENA} caracteres`, cumple: (c) => c.length >= MIN_CONTRASENA },
  // Mismos conjuntos que Supabase: letras sin acento (A-Z, a-z), dígitos y estos símbolos.
  { texto: "Una letra mayúscula", cumple: (c) => /[A-Z]/.test(c) },
  { texto: "Una letra minúscula", cumple: (c) => /[a-z]/.test(c) },
  { texto: "Un número", cumple: (c) => /[0-9]/.test(c) },
  { texto: "Un símbolo, por ejemplo ! ? # $ % * - _ .", cumple: (c) => /[!@#$%^&*()_+\-=[\]{};'\\:"|<>?,./`~]/.test(c) },
];

/** Devuelve un mensaje de error si la contraseña no cumple, o null si está bien. */
export function errorContrasena(clave: string): string | null {
  const falta = REGLAS.filter((r) => !r.cumple(clave)).map((r) => r.texto.toLowerCase());
  return falta.length ? `A tu contraseña le falta: ${falta.join(", ")}.` : null;
}

/** Lista que se va palomeando mientras la persona escribe. */
export function RequisitosContrasena({ clave }: { clave: string }) {
  return (
    <ul className="mt-2 grid gap-1 text-[13px]" aria-live="polite">
      {REGLAS.map((r) => {
        const ok = r.cumple(clave);
        return (
          <li key={r.texto} className={cx("flex items-center gap-2", ok ? "text-emerald-700" : "text-muted")}>
            {ok ? <Check className="size-3.5" /> : <Circle className="size-3" />}
            {r.texto}
          </li>
        );
      })}
    </ul>
  );
}
