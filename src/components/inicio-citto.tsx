import Link from "next/link";
import { BellRing, CalendarCheck2, Car, Gauge, Link2, ShieldCheck, Smartphone, Stethoscope, Warehouse, type LucideIcon } from "lucide-react";
import { MANUAL_URL, TERMINOS_URL } from "@/lib/legal";
import { Logo } from "@/components/ui";
import { LugaresFundador } from "@/components/lugares-fundador";
import { DIAS_PRUEBA, GIRO, pesos } from "@/giros";
import { EnlaceOsCore } from "@/components/enlace-oscore";

type Contenido = {
  insignia: { icono: LucideIcon; texto: string };
  titulo: string;
  subtitulo: string;
  demo: string;
  agenda: { dia: string; resumen: string; citas: { h: string; n: string; p: string; d: string; e: string; c: string }[] };
  /** Ocupación de bahías en el ejemplo (solo talleres). */
  bahias?: number[];
  puntos: { icono: LucideIcon; titulo: string; texto: string }[];
  cierre: { titulo: string; texto: string };
};

const CONTENIDO: Record<typeof GIRO.id, Contenido> = {
  auto: {
    insignia: { icono: Car, texto: "Agenda en línea para talleres automotrices" },
    titulo: "Tu taller, con la agenda en su punto.",
    subtitulo: "Tus clientes reservan en segundos solo donde de verdad hay lugar. Tú controlas recepciones, bahías y confirmaciones desde un solo lugar.",
    demo: "/myrac",
    agenda: {
      dia: "Martes 9 de diciembre",
      resumen: "3 recepciones por bloque · 7 bahías",
      citas: [
        { h: "09:00", n: "Golf GTI 2012", p: "Diagnóstico con escáner", d: "Deja el auto", e: "Recibido", c: "bg-emerald-500" },
        { h: "09:30", n: "Jetta 2019", p: "Cambio de balatas", d: "Deja el auto", e: "Confirmada", c: "bg-sky-500" },
        { h: "10:00", n: "Versa 2021", p: "Afinación mayor", d: "Deja el auto", e: "Por confirmar", c: "bg-amber-500" },
      ],
    },
    bahias: [1, 1, 1, 1, 1, 0, 0],
    puntos: [
      { icono: CalendarCheck2, titulo: "Solo horarios con espacio real", texto: "Tus clientes ven los horarios en los que de verdad puedes recibirlos: respeta tus cupos de recepción y tus bahías." },
      { icono: Warehouse, titulo: "Bahías bajo control", texto: "Un auto ocupa su bahía hasta que se entrega, aunque espere refacciones. Sin sobrecupo ni sorpresas." },
      { icono: Gauge, titulo: "La falla, antes de recibir el auto", texto: "El cliente marca los testigos encendidos del tablero y puede grabar el ruido. Llegas a la recepción con contexto." },
      { icono: Link2, titulo: "Tu página de citas", texto: "Un enlace y un código QR con el logo y los colores de tu taller para WhatsApp, Google y redes." },
      { icono: BellRing, titulo: "Confirmaciones en un toque", texto: "Confirma cada cita a mano o deja que se confirmen solas, y avisa al cliente por WhatsApp." },
      { icono: Smartphone, titulo: "Desde el celular o la compu", texto: "Agenda del día, semana y mes, recepción y tablero de bahías en cualquier dispositivo. Instálala como app." },
    ],
    cierre: { titulo: "Configura tu taller en minutos", texto: "Servicios, horario, cupos y bahías precargados. Ajusta a tu medida y comparte tu página." },
  },
  dental: {
    insignia: { icono: Stethoscope, texto: "Agenda en línea para consultorios dentales" },
    titulo: "Tu agenda dental, siempre en su punto.",
    subtitulo: "Tus pacientes reservan en segundos con el doctor o la doctora que prefieren. Tú ves cada sillón y cada profesional en un solo lugar.",
    demo: "/demo-dental",
    agenda: {
      dia: "Martes 9 de diciembre",
      resumen: "3 sillones · 3 profesionales",
      citas: [
        { h: "09:00", n: "Limpieza dental", p: "Dra. Ana Torres", d: "45 min", e: "Llegó", c: "bg-emerald-500" },
        { h: "10:30", n: "Tratamiento de conductos", p: "Dr. Luis Méndez", d: "1 h 30 min", e: "Confirmada", c: "bg-sky-500" },
        { h: "12:00", n: "Consulta infantil", p: "Dra. Sofía Ramírez", d: "30 min", e: "Por confirmar", c: "bg-amber-500" },
      ],
    },
    puntos: [
      { icono: CalendarCheck2, titulo: "Solo horarios realmente libres", texto: "Cada tratamiento aparta el tiempo que dura, con el profesional y el sillón disponibles. Sin empalmes." },
      { icono: Stethoscope, titulo: "Cada doctor, su agenda", texto: "Tus pacientes eligen con quién atenderse o dejan que el sistema asigne al profesional más libre." },
      { icono: Link2, titulo: "Tu página de citas", texto: "Un enlace y un código QR con el logo y los colores de tu consultorio para WhatsApp, Google y redes." },
      { icono: ShieldCheck, titulo: "Datos de salud protegidos", texto: "Consentimiento expreso del paciente y acceso solo para tu equipo, como pide la ley de datos personales." },
      { icono: BellRing, titulo: "Confirmaciones en un toque", texto: "Confirma cada cita a mano o deja que se confirmen solas, y avisa al paciente por WhatsApp." },
      { icono: Smartphone, titulo: "Desde el celular o la compu", texto: "Agenda del día, semana y mes en cualquier dispositivo. Instálala como app en recepción." },
    ],
    cierre: { titulo: "Configura tu consultorio en minutos", texto: "Servicios dentales con su duración, horario y sillones precargados. Agrega a tus profesionales y listo." },
  },
};

/** Presentación de Citto por giro (identidad v0.3: marfil, tinta y el color del giro; ejemplos ficticios). */
export function InicioCitto() {
  const x = CONTENIDO[GIRO.id];
  const Insignia = x.insignia.icono;
  const c = "var(--giro)";
  return (
    <div className="min-h-dvh bg-bg">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          <Link href="/entrar" className="rounded-xl px-3.5 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100">
            Entrar
          </Link>
          <Link href="/registro" className="tema-fijo rounded-xl px-3.5 py-2 text-sm font-semibold text-white hover:brightness-110" style={{ background: c }}>
            Crear cuenta
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-5 pb-16 pt-10 sm:pt-16">
          <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-medium text-zinc-700 ring-1 ring-line">
                <Insignia className="size-3.5" style={{ color: "var(--giro-logo)" }} /> {x.insignia.texto}
              </span>
              <h1 className="mt-5 text-balance text-4xl font-semibold tracking-tight text-zinc-950 sm:text-[56px] sm:leading-[1.05]">{x.titulo}</h1>
              <p className="mt-5 max-w-xl text-pretty text-lg leading-relaxed text-zinc-600">{x.subtitulo}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/registro" className="tema-fijo rounded-2xl px-6 py-3.5 text-[15px] font-semibold text-white hover:brightness-110" style={{ background: c }}>
                  Probar {DIAS_PRUEBA} días gratis
                </Link>
                <Link href={x.demo} className="rounded-2xl bg-white px-6 py-3.5 text-[15px] font-semibold text-zinc-900 ring-1 ring-line hover:bg-zinc-50">
                  Ver una página de citas
                </Link>
              </div>
            </div>

            <div className="rounded-3xl bg-white p-3 shadow-xl shadow-zinc-900/5 ring-1 ring-line">
              <div className="flex items-center justify-between px-3 pb-3 pt-2">
                <p className="text-sm font-semibold">{x.agenda.dia}</p>
                <p className="text-xs text-muted">{x.agenda.resumen}</p>
              </div>
              <div className="space-y-2">
                {x.agenda.citas.map((a) => (
                  <div key={a.h} className="flex items-stretch gap-3 rounded-2xl bg-bg p-3.5 ring-1 ring-line">
                    <span className={`w-1 shrink-0 rounded-full ${a.c}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between text-xs text-muted">
                        <span className="font-semibold tabular-nums text-zinc-900">{a.h}</span>
                        <span>{a.e}</span>
                      </div>
                      <p className="mt-1 font-medium text-zinc-900">{a.n}</p>
                      <p className="text-sm text-muted">
                        {a.p} · {a.d}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              {x.bahias && (
                <div className="mt-2 rounded-2xl bg-bg p-3.5 ring-1 ring-line">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span className="font-semibold text-zinc-900">Bahías</span>
                    <span>
                      {x.bahias.filter(Boolean).length} de {x.bahias.length} ocupadas
                    </span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-7 gap-1.5">
                    {x.bahias.map((o, i) => (
                      <div key={i} className={`h-7 rounded-lg ${o ? "" : "bg-zinc-200"}`} style={o ? { background: c } : undefined} />
                    ))}
                  </div>
                </div>
              )}
              <p className="px-3 pb-1 pt-3 text-[11px] text-zinc-400">Datos de ejemplo.</p>
            </div>
          </div>
        </section>

        <section className="border-y border-line bg-white">
          <div className="mx-auto grid max-w-6xl gap-4 px-5 py-16 sm:grid-cols-2 lg:grid-cols-3">
            {x.puntos.map(({ icono: Icono, titulo, texto }) => (
              <div key={titulo} className="rounded-2xl bg-bg p-6 ring-1 ring-line">
                <div className="tema-fijo grid size-10 place-items-center rounded-xl text-white" style={{ background: c }}>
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
          <p className="mt-2 text-zinc-600">{DIAS_PRUEBA} días gratis, sin tarjeta. Cancela cuando quieras.</p>
          <div className="mx-auto mt-8 grid max-w-2xl gap-4 sm:grid-cols-2">
            <div className="rounded-3xl bg-white p-6 text-left ring-1 ring-line">
              <p className="font-semibold">Plus mensual</p>
              <p className="mt-2 text-4xl font-semibold tracking-tight">
                {pesos(GIRO.precios.mensual)}
                <span className="text-base font-normal text-zinc-500"> MXN/mes</span>
              </p>
            </div>
            <div className="rounded-3xl bg-zinc-950 p-6 text-left text-white">
              <div className="flex items-center justify-between">
                <p className="font-semibold">Plus anual</p>
                <span className="rounded-full px-2 py-0.5 text-xs font-semibold" style={{ background: c }}>
                  2 meses gratis
                </span>
              </div>
              <p className="mt-2 text-4xl font-semibold tracking-tight">
                {pesos(GIRO.precios.anual)}
                <span className="text-base font-normal text-zinc-400"> MXN/año</span>
              </p>
            </div>
          </div>
          <LugaresFundador />
          <p className="mt-4 text-sm text-zinc-500">Pagos seguros con Mercado Pago.</p>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16">
          <div className="tema-fijo flex flex-col items-start justify-between gap-6 rounded-3xl p-8 text-white sm:flex-row sm:items-center sm:p-10" style={{ background: c }}>
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">{x.cierre.titulo}</h2>
              <p className="mt-2 text-white/75">{x.cierre.texto}</p>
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
            © {new Date().getFullYear()} Citto by <EnlaceOsCore className="font-medium text-zinc-700" />
          </span>
          <span className="flex flex-wrap gap-4">
            <a href={MANUAL_URL} target="_blank" className="hover:text-zinc-900">
              Manual de uso
            </a>
            <Link href="/privacidad" className="hover:text-zinc-900">
              Aviso de privacidad
            </Link>
            <a href={TERMINOS_URL} className="hover:text-zinc-900">
              Términos y condiciones
            </a>
            <span>Hecho en Morelia, Michoacán</span>
          </span>
        </div>
      </footer>
    </div>
  );
}
