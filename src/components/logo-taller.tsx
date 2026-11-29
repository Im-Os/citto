import { cx } from "@/components/ui";

/**
 * Logo del taller llenando la figura (los logos se guardan ya cuadrados al subirlos).
 * Si no tiene logo, la inicial sobre su color de marca.
 */
export function LogoTaller({ nombre, logo, className }: { nombre: string; logo?: string | null; className?: string }) {
  if (logo)
    return (
      <span className={cx("grid shrink-0 place-items-center overflow-hidden bg-zinc-100 ring-1 ring-black/5", className)}>
        <img src={logo} alt={`Logo de ${nombre}`} className="size-full object-cover" />
      </span>
    );
  return (
    <span className={cx("grid shrink-0 place-items-center bg-brand font-bold text-brand-ink", className)}>{nombre.slice(0, 1).toUpperCase()}</span>
  );
}
