import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { LEGAL } from "@/lib/legal";
import { GIRO, T } from "@/giros";
import { AvisoDental } from "@/components/aviso-dental";
import { EnlaceOsCore } from "@/components/enlace-oscore";

const SALUD = GIRO.funciones.datosSensibles;

export const metadata: Metadata = {
  title: "Aviso de privacidad",
  description: `Cómo tratamos tus datos personales al agendar una cita o usar ${GIRO.producto}.`,
};

function Seccion({ n, titulo, children }: { n: number; titulo: string; children: ReactNode }) {
  return (
    <section className="scroll-mt-6" id={`s${n}`}>
      <h2 className="text-lg font-semibold tracking-tight">
        <span className="mr-2" style={{ color: GIRO.colorMarca }}>{n}.</span>
        {titulo}
      </h2>
      <div className="mt-2 space-y-3 text-[15px] leading-relaxed text-zinc-700">{children}</div>
    </section>
  );
}

export default function Privacidad() {
  const contacto = (
    <>
      por WhatsApp o teléfono al <strong>{LEGAL.telefono}</strong>
      {LEGAL.correo && (
        <>
          , por correo a <strong>{LEGAL.correo}</strong>
        </>
      )}{" "}
      o en persona en <strong>{LEGAL.domicilio}</strong>
    </>
  );

  return (
    <div className="min-h-dvh bg-white">
      <div className="mx-auto max-w-2xl px-5 py-10">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-500 hover:text-zinc-900">
          <ArrowLeft className="size-4" /> Volver
        </Link>
        <h1 className="mt-6 text-[30px] font-semibold tracking-tight">Aviso de privacidad</h1>
        <p className="mt-1 text-sm text-muted">{GIRO.producto} · Última actualización: {LEGAL.actualizado}</p>

        {SALUD ? (
          <AvisoDental contacto={contacto} />
        ) : (
          <>
        <div className="mt-6 rounded-2xl bg-zinc-50 p-5 text-[15px] leading-relaxed text-zinc-700 ring-1 ring-zinc-200">
          <strong className="text-zinc-900">En resumen:</strong> usamos tus datos solo para agendar y atender tu cita en el{" "}
          {T.negocio} que elegiste.{SALUD && " Los datos de salud que compartas solo los tratamos con tu autorización expresa."} No los vendemos, no los usamos para publicidad y puedes pedir que los corrijamos o borremos
          cuando quieras.
        </div>

        <div className="mt-8 space-y-8">
          <Seccion n={1} titulo="Quién es responsable de tus datos">
            <p>
              <strong>{LEGAL.responsable}</strong>, quien opera la marca <strong><EnlaceOsCore /></strong> y la plataforma{" "}
              {GIRO.producto}, con domicilio en {LEGAL.domicilio}, es responsable del tratamiento de tus datos personales,
              de acuerdo con la Ley Federal de Protección de Datos Personales en Posesión de los Particulares.
            </p>
          </Seccion>

          <Seccion n={2} titulo="Qué datos recabamos">
            {SALUD ? (
              <p>
                <strong>Si agendas una cita:</strong> nombre del paciente, teléfono o WhatsApp, correo electrónico (opcional),
                el tratamiento que eliges, el profesional, si es tu primera visita y el motivo de consulta que escribas.
              </p>
            ) : (
              <p>
                <strong>Si agendas una cita:</strong> nombre, teléfono o WhatsApp, correo electrónico (opcional), marca, modelo
                y año de tu vehículo, placas (opcional) y lo que nos cuentes sobre la falla o el servicio.
              </p>
            )}
            <p>
              <strong>Si usas la plataforma como {T.negocio}:</strong> nombre, correo y contraseña de acceso (la contraseña se
              guarda cifrada; nadie puede verla), datos del negocio (nombre, teléfono, logo, horarios) y el historial de tu
              suscripción. Los pagos los procesa Mercado Pago: nosotros no recibimos ni guardamos números de tarjeta.
            </p>
            {SALUD ? (
              <p>
                <strong>Datos sensibles:</strong> el tratamiento que eliges y el motivo de consulta pueden revelar información
                sobre tu salud, que la ley considera un dato personal sensible. Por eso <strong>solo los tratamos con tu
                consentimiento expreso</strong>, que das al marcar la casilla de autorización antes de agendar, y los
                protegemos con medidas de seguridad reforzadas. No recabamos otros datos sensibles (religión, origen étnico,
                preferencias sexuales, entre otros).
              </p>
            ) : (
              <p>
                <strong>No recabamos datos personales sensibles</strong> (salud, religión, origen étnico, preferencias
                sexuales, entre otros).
              </p>
            )}
          </Seccion>

          <Seccion n={3} titulo="Para qué usamos tus datos">
            <p>Los usamos únicamente para estas finalidades, necesarias para darte el servicio:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Registrar, confirmar, reprogramar o cancelar tu cita.</li>
              <li>Avisarte sobre tu cita por WhatsApp, teléfono o correo.</li>
              <li>{SALUD ? "Que el consultorio prepare tu atención y asigne al profesional." : "Que el taller identifique tu vehículo y prepare el servicio."}</li>
              <li>Llevar el historial de citas del {T.negocio}.</li>
              <li>Para {T.negocios}: dar acceso a la plataforma, cobrar la suscripción y dar soporte.</li>
              <li>Proteger la plataforma contra abusos (por ejemplo, citas falsas).</li>
            </ul>
            <p>
              <strong>No usamos tus datos para publicidad ni para ninguna finalidad secundaria.</strong> Si algún día
              quisiéramos hacerlo, te pediremos antes tu consentimiento.
            </p>
          </Seccion>

          <Seccion n={4} titulo="Con quién compartimos tus datos">
            <p>
              Tus datos de la cita se comparten <strong>solo con el {T.negocio} en el que agendaste</strong>, para que pueda
              atenderte. El {T.negocio} no puede ver datos de {T.clientes} de otros {T.negocios}.
            </p>
            <p>
              Para que la plataforma funcione nos apoyamos en proveedores que tratan los datos por nuestra cuenta y bajo
              nuestras instrucciones: Supabase (base de datos), Vercel (servidores) y Mercado Pago (cobros a {T.negocios}).
              Algunos de sus servidores están fuera de México (Estados Unidos). Fuera de estos casos, no transferimos tus
              datos a terceros, salvo que una ley o una autoridad competente lo exija.
            </p>
          </Seccion>

          <Seccion n={5} titulo="Tus derechos ARCO: acceder, corregir, cancelar u oponerte">
            <p>
              Puedes pedir en cualquier momento <strong>acceder</strong> a tus datos, <strong>corregirlos</strong>,{" "}
              <strong>cancelarlos</strong> (borrarlos) u <strong>oponerte</strong> a su uso, así como revocar tu
              consentimiento. Para hacerlo, contáctanos {contacto}.
            </p>
            <p>Tu solicitud debe incluir:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Tu nombre y un medio para responderte.</li>
              <li>El teléfono con el que agendaste (así encontramos tus datos).</li>
              <li>Qué derecho quieres ejercer y, si es una corrección, el dato correcto.</li>
            </ul>
            <p>
              Verificaremos tu identidad y te responderemos dentro de los plazos que marca la ley. Si no quedas conforme,
              puedes acudir a la Secretaría Anticorrupción y Buen Gobierno, autoridad en materia de protección de datos
              personales.
            </p>
          </Seccion>

          <Seccion n={6} titulo="Cómo limitar el uso de tus datos">
            <p>
              Puedes pedirnos que dejemos de contactarte o que no usemos tus datos más allá de tu cita, por los mismos medios
              de la sección anterior. Si solo quieres cancelar una cita, usa el enlace que recibiste al agendarla.
            </p>
          </Seccion>

          <Seccion n={7} titulo="Cookies y seguridad">
            <p>
              Solo usamos las cookies indispensables para mantener abierta la sesión de los {T.negocios}. No usamos cookies de
              publicidad ni de rastreo. Protegemos los datos con conexiones cifradas, acceso restringido por {T.negocio} y
              verificación en dos pasos en las cuentas que administran la plataforma.
            </p>
          </Seccion>

          <Seccion n={8} titulo="Cambios a este aviso">
            <p>
              Cualquier cambio se publicará en esta misma página ({" "}
              <span className="font-mono text-sm">/privacidad</span> de este sitio), indicando la fecha de
              última actualización al inicio.
            </p>
          </Seccion>
        </div>
          </>
        )}

        <p className="mt-12 border-t border-zinc-100 pt-6 text-xs text-zinc-400">
          © {new Date().getFullYear()} Citto by <EnlaceOsCore />
        </p>
      </div>
    </div>
  );
}
