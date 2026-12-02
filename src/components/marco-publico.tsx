import Link from "next/link";
import { SelectorTema } from "@/components/tema";
import type { ReactNode } from "react";
import { MapPin, MessageCircle, Phone } from "lucide-react";
import { estiloMarca } from "@/lib/estados";
import { LogoTaller } from "@/components/logo-taller";
import { enlaceWhatsApp, telefonoBonito } from "@/lib/fechas";
import type { TallerPublico } from "@/lib/tipos";
import { GIRO } from "@/giros";
import { SimboloCitto } from "@/components/ui";

/** Encabezado de la página de citas de cada negocio (identidad Citto) y pie "Citas con". */
export function MarcoPublico({ taller, children }: { taller: TallerPublico; children: ReactNode }) {
  return <MarcoCitto taller={taller}>{children}</MarcoCitto>;
}

/** Encabezado claro y limpio: marfil, tipografía sobria y el color de cada negocio en los acentos. */
function MarcoCitto({ taller, children }: { taller: TallerPublico; children: ReactNode }) {
  const pastilla = "inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-zinc-700 ring-1 ring-line hover:ring-zinc-300";
  return (
    <div style={estiloMarca(taller.color_marca)} className="min-h-dvh bg-bg">
      <header className="border-b border-line bg-white">
        <div className="h-1 bg-brand" />
        <div className="mx-auto max-w-2xl px-5 pb-7 pt-7">
          <div className="flex items-center gap-3.5">
            <LogoTaller nombre={taller.nombre} logo={taller.logo_url} className="size-14 rounded-2xl text-xl ring-1 ring-line" />
            <div className="min-w-0">
              <h1 className="break-words text-xl font-semibold leading-tight tracking-tight text-zinc-900 sm:text-2xl">{taller.nombre}</h1>
              <p className="text-sm text-muted">Agenda tu cita en línea</p>
            </div>
          </div>
          {taller.descripcion && <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-zinc-600">{taller.descripcion}</p>}
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            {taller.direccion && (
              <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${taller.nombre} ${taller.direccion}`)}`} target="_blank" className={pastilla}>
                <MapPin className="size-3.5 text-brand" /> {taller.direccion}
              </a>
            )}
            {taller.telefono && (
              <>
                <a href={`tel:${taller.telefono}`} className={pastilla}>
                  <Phone className="size-3.5 text-brand" /> {telefonoBonito(taller.telefono)}
                </a>
                <a href={enlaceWhatsApp(taller.telefono)} target="_blank" className={pastilla}>
                  <MessageCircle className="size-3.5 text-brand" /> WhatsApp
                </a>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 pb-16 pt-6 sm:px-5">{children}</main>
      <footer className="pb-8 text-center text-xs text-zinc-400">
        <SimboloCitto trazo="var(--giro-logo)" punto="var(--giro-logo)" className="mx-auto mb-2 size-4 opacity-70" />
        Citas con{" "}
        <Link href="/" className="font-medium text-zinc-500 hover:text-zinc-800">
          {GIRO.producto}
        </Link>
        {" · "}
        <Link href="/privacidad" className="hover:text-zinc-800">
          Aviso de privacidad
        </Link>
        <SelectorTema className="mx-auto mt-4 w-56" />
      </footer>
    </div>
  );
}
