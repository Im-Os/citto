import Link from "next/link";
import { BellRing, CalendarCheck2, Link2, ShieldCheck, Smartphone, Stethoscope } from "lucide-react";
import { MANUAL_URL } from "@/lib/legal";
import { LogoCitto } from "@/components/ui";
import { LugaresFundador } from "@/components/lugares-fundador";
import { GIRO } from "@/giros";

const PUNTOS = [
  {
    icono: CalendarCheck2,
    titulo: "Solo horarios realmente libres",
    texto: "Cada tratamiento aparta el tiempo que dura, con el profesional y el sillón disponibles. Sin empalmes.",
  },
  {
    icono: Stethoscope,
    titulo: "Cada doctor, su agenda",
    texto: "Tus pacientes eligen con quién atenderse o dejan que el sistema asigne al profesional más libre.",
  },
  {
    icono: Link2,
    titulo: "Tu página de citas",
    texto: "Un enlace y un código QR con el logo y los colores de tu consultorio para WhatsApp, Google y redes.",
  },
  {
    icono: ShieldCheck,
    titulo: "Datos de salud protegidos",
    texto: "Consentimiento expreso del paciente y acceso solo para tu equipo, como pide la ley de datos personales.",
  },
  {
    icono: BellRing,
    titulo: "Confirmaciones en un toque",
    texto: "Confirma cada cita a mano o deja que se confirmen solas, y avisa al paciente por WhatsApp.",
  },
  {
    icono: Smartphone,
    titulo: "Desde el celular o la compu",
    texto: "Agenda del día, semana y mes en cualquier dispositivo. Instálala como app en recepción.",
  },
];

const EJEMPLO = [
  { h: "09:00", n: "Limpieza dental", p: "Dra. Ana Torres", d: "45 min", e: "Llegó", c: "bg-emerald-500" },
  { h: "10:30", n: "Tratamiento de conductos", p: "Dr. Luis Méndez", d: "1 h 30 min", e: "Confirmada", c: "bg-sky-500" },
  { h: "12:00", n: "Consulta infantil", p: "Dra. Sofía Ramírez", d: "30 min", e: "Por confirmar", c: "bg-amber-500" },
];

/** Presentación de Citto Dental (marfil, tinta y azul petróleo; ejemplos con datos ficticios). */
export function InicioDental() {
  const c = GIRO.colorMarca;
  return (
    <div className="min-h-dvh bg-bg">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <LogoCitto giro="dental" color={c} />
        <nav className="flex items-center gap-2">
          <Link href="/entrar" className="rounded-xl px-3.5 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100">
            Entrar
          </Link>
          <Link href="/registro" className="rounded-xl px-3.5 py-2 text-sm font-semibold text-white hover:brightness-110" style={{ background: c }}>
            Crear cuenta
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-5 pb-16 pt-10 sm:pt-16">
          <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-medium text-zinc-700 ring-1 ring-line">
                <Stethoscope className="size-3.5" style={{ color: c }} /> Agenda en línea para consultorios dentales
              </span>
              <h1 className="mt-5 text-balance text-4xl font-semibold tracking-tight text-zinc-950 sm:text-[56px] sm:leading-[1.05]">
                Tu agenda dental, siempre en su punto.
              </h1>
              <p className="mt-5 max-w-xl text-pretty text-lg leading-relaxed text-zinc-600">
                Tus pacientes reservan en segundos con el doctor o la doctora que prefieren. Tú ves cada sillón y cada profesional en un solo lugar.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/registro" className="rounded-2xl px-6 py-3.5 text-[15px] font-semibold text-white hover:brightness-110" style={{ background: c }}>
                  Probar 30 días gratis
                </Link>
                <Link href="/demo-dental" className="rounded-2xl bg-white px-6 py-3.5 text-[15px] font-semibold text-zinc-900 ring-1 ring-line hover:bg-zinc-50">
                  Ver una página de citas
                </Link>
              </div>
            </div>

            <div className="rounded-3xl bg-white p-3 shadow-xl shadow-zinc-900/5 ring-1 ring-line">
              <div className="flex items-center justify-between px-3 pb-3 pt-2">
                <p className="text-sm font-semibold">Martes 9 de diciembre</p>
                <p className="text-xs text-muted">3 sillones · 3 profesionales</p>
              </div>
              <div className="space-y-2">
                {EJEMPLO.map((x) => (
                  <div key={x.h} className="flex items-stretch gap-3 rounded-2xl bg-bg p-3.5 ring-1 ring-line">
                    <span className={`w-1 shrink-0 rounded-full ${x.c}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between text-xs text-muted">
                        <span className="font-semibold tabular-nums text-zinc-900">{x.h}</span>
                        <span>{x.e}</span>
                      </div>
                      <p className="mt-1 font-medium text-zinc-900">{x.n}</p>
                      <p className="text-sm text-muted">
                        {x.p} · {x.d}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              <p className="px-3 pb-1 pt-3 text-[11px] text-zinc-400">Datos de ejemplo.</p>
            </div>
          </div>
        </section>

        <section className="border-y border-line bg-white">
          <div className="mx-auto grid max-w-6xl gap-4 px-5 py-16 sm:grid-cols-2 lg:grid-cols-3">
            {PUNTOS.map(({ icono: Icono, titulo, texto }) => (
              <div key={titulo} className="rounded-2xl bg-bg p-6 ring-1 ring-line">
                <div className="grid size-10 place-items-center rounded-xl text-white" style={{ background: c }}>
                  <Icono className="size-5" />
                </div>
                <h3 className="mt-4 font-semibold text-zinc-900">{titulo}</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-zinc-600">{texto}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 pt-16 text-center">
          <h2 className="text-3xl font-semibold tracking-tight">Un solo plan, todo incluido</h2>
          <p className="mt-2 text-zinc-600">30 días gratis, sin tarjeta. Cancela cuando quieras.</p>
          <div className="mx-auto mt-8 grid max-w-2xl gap-4 sm:grid-cols-2">
            <div className="rounded-3xl bg-white p-6 text-left ring-1 ring-line">
              <p className="font-semibold">Plus mensual</p>
              <p className="mt-2 text-4xl font-semibold tracking-tight">
                $299<span className="text-base font-normal text-zinc-500"> MXN/mes</span>
              </p>
            </div>
            <div className="rounded-3xl bg-zinc-900 p-6 text-left text-white">
              <div className="flex items-center justify-between">
                <p className="font-semibold">Plus anual</p>
                <span className="rounded-full px-2 py-0.5 text-xs font-semibold" style={{ background: c }}>
                  2 meses gratis
                </span>
              </div>
              <p className="mt-2 text-4xl font-semibold tracking-tight">
                $2,990<span className="text-base font-normal text-zinc-400"> MXN/año</span>
              </p>
            </div>
          </div>
          <LugaresFundador />
          <p className="mt-4 text-sm text-zinc-500">Pagos seguros con Mercado Pago.</p>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16">
          <div className="flex flex-col items-start justify-between gap-6 rounded-3xl p-8 text-white sm:flex-row sm:items-center sm:p-10" style={{ background: c }}>
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Configura tu consultorio en minutos</h2>
              <p className="mt-2 text-white/75">Servicios dentales con su duración, horario y sillones precargados. Agrega a tus profesionales y listo.</p>
            </div>
            <Link href="/registro" className="rounded-2xl bg-white px-6 py-3.5 text-[15px] font-semibold text-zinc-900 hover:bg-zinc-100">
              Empezar ahora
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-zinc-500">
          <span>
            © {new Date().getFullYear()} Citto · Un producto de <span className="font-medium text-zinc-700">OsCore</span>
          </span>
          <span className="flex flex-wrap gap-4">
            <a href={MANUAL_URL} target="_blank" className="hover:text-zinc-900">
              Manual de uso
            </a>
            <Link href="/privacidad" className="hover:text-zinc-900">
              Aviso de privacidad
            </Link>
            <span>Hecho en Morelia, Michoacán</span>
          </span>
        </div>
      </footer>
    </div>
  );
}
