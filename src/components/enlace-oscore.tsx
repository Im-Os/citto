import { LEGAL } from "@/lib/legal";

/** «OsCore» como enlace a oscore.com.mx (se abre en otra pestaña). */
export function EnlaceOsCore({ className = "" }: { className?: string }) {
  return (
    <a href={LEGAL.marcaUrl} target="_blank" rel="noopener" className={`underline-offset-2 hover:underline ${className}`}>
      {LEGAL.marca}
    </a>
  );
}
