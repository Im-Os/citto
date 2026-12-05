import type { ReactNode } from "react";
import { LEGAL } from "@/lib/legal";
import { GIRO } from "@/giros";
import { EnlaceOsCore } from "@/components/enlace-oscore";

/**
 * Aviso de privacidad integral de Citto Dental.
 * Los datos de salud son datos personales sensibles (LFPDPPP): requieren consentimiento expreso,
 * finalidades limitadas y medidas de seguridad reforzadas. Si cambia algo aquí, actualiza LEGAL.actualizado.
 */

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

export function AvisoDental({ contacto }: { contacto: ReactNode }) {
  return (
    <>
      <div className="mt-6 rounded-2xl bg-zinc-50 p-5 text-[15px] leading-relaxed text-zinc-700 ring-1 ring-zinc-200">
        <strong className="text-zinc-900">En resumen:</strong> usamos tus datos solo para agendar y atender tu cita en el
        consultorio que elegiste. El tratamiento y el motivo de consulta son <strong>datos de salud</strong>, así que solo los
        tratamos con tu <strong>autorización expresa</strong>, los ve únicamente ese consultorio y puedes retirar tu
        autorización o pedir que los borremos cuando quieras. No los vendemos ni los usamos para publicidad.
      </div>

      <div className="mt-8 space-y-8">
        <Seccion n={1} titulo="Quién es responsable de tus datos">
          <p>
            <strong>{LEGAL.responsable}</strong>, quien opera la marca <strong><EnlaceOsCore /></strong> y la plataforma{" "}
            {GIRO.producto}, con domicilio en {LEGAL.domicilio}, es responsable del tratamiento de los datos personales que
            se registran en {GIRO.producto}, de acuerdo con la Ley Federal de Protección de Datos Personales en Posesión de
            los Particulares.
          </p>
          <p>
            El <strong>consultorio dental</strong> en el que agendas recibe tus datos para atenderte. Tu{" "}
            <strong>expediente clínico</strong> oficial lo lleva el consultorio por su cuenta y bajo su propio aviso de
            privacidad. Si el consultorio usa las <strong>herramientas de apoyo clínico</strong> de {GIRO.producto}{" "}
            (odontograma, plan de tratamiento, notas clínicas y alertas), esos datos los registra y decide el consultorio, que es
            responsable de ellos; {LEGAL.responsable} solo los guarda por cuenta del consultorio (como encargado) para darle el
            servicio, y únicamente los ve su personal clínico.
          </p>
        </Seccion>

        <Seccion n={2} titulo="Qué datos recabamos">
          <p>
            <strong>Para identificarte y contactarte:</strong> nombre del paciente, teléfono o WhatsApp y correo electrónico
            (opcional).
          </p>
          <p>
            <strong>De tu cita:</strong> fecha y hora, el profesional que te atiende y si es tu primera visita.
          </p>
          <p>
            <strong>Datos personales sensibles (salud):</strong> el <strong>tratamiento</strong> que eliges y el{" "}
            <strong>motivo de consulta</strong> que escribas, porque pueden revelar información sobre tu salud bucal.
          </p>
          <p>
            <strong>Si el consultorio usa el apoyo clínico:</strong> el personal clínico puede registrar el estado de tus dientes
            (odontograma), tu plan de tratamiento y su costo, notas de cada cita, alertas (por ejemplo, alergias o medicamentos)
            y la fecha de tu próxima limpieza. Recepción no tiene acceso a estos datos.
          </p>
          <p>
            <strong>Lo que no te pedimos al agendar:</strong> diagnósticos, radiografías, alergias, medicamentos, padecimientos,
            historia clínica ni datos de pago. Te pedimos que en el motivo de consulta escribas solo lo necesario para preparar tu cita
            (por ejemplo, &ldquo;dolor en una muela&rdquo; o &ldquo;limpieza&rdquo;). Tampoco recabamos otros datos sensibles como religión,
            origen étnico o preferencias sexuales.
          </p>
          <p>
            <strong>Si usas la plataforma como consultorio:</strong> nombre, correo y contraseña de acceso (la contraseña se
            guarda cifrada; nadie puede verla), datos del consultorio y de sus profesionales (nombre, título Dr. o Dra.,
            especialidad, horarios) y el historial de la suscripción. Los pagos los procesa Mercado Pago: nosotros no
            recibimos ni guardamos números de tarjeta.
          </p>
        </Seccion>

        <Seccion n={3} titulo="Tu consentimiento expreso">
          <p>
            Antes de agendar marcas la casilla en la que <strong>autorizas de forma expresa</strong> el tratamiento de tus
            datos de salud para las finalidades de este aviso. Sin esa autorización la cita no se registra. Guardamos la fecha y
            hora en que la diste como constancia.
          </p>
          <p>
            <strong>Menores de edad o personas que no pueden decidir por sí mismas:</strong> la cita la agenda y la autoriza
            su madre, padre o tutor, quien declara tener esa representación al marcar la casilla.
          </p>
          <p>
            Puedes <strong>retirar tu autorización</strong> en cualquier momento por los medios de la sección 7. Si la
            retiras antes de tu cita, la cancelamos y borramos los datos de salud.
          </p>
        </Seccion>

        <Seccion n={4} titulo="Para qué usamos tus datos">
          <p>Solo para estas finalidades, necesarias para darte el servicio:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Registrar, confirmar, reprogramar o cancelar tu cita.</li>
            <li>Avisarte sobre tu cita por WhatsApp, teléfono o correo.</li>
            <li>Que el consultorio prepare tu atención y asigne al profesional adecuado.</li>
            <li>Llevar la agenda e historial de citas del consultorio.</li>
            <li>Si el consultorio lo usa: llevar el odontograma, plan de tratamiento, notas y alertas como apoyo a tu atención, y recordarte tu próxima limpieza.</li>
            <li>Para consultorios: dar acceso a la plataforma, cobrar la suscripción y dar soporte.</li>
            <li>Proteger la plataforma contra abusos (por ejemplo, citas falsas).</li>
          </ul>
          <p>
            <strong>No usamos tus datos para publicidad, estudios de mercado ni ninguna finalidad secundaria</strong>, y no
            creamos perfiles de salud. Si algún día quisiéramos hacerlo, te pediremos antes tu consentimiento.
          </p>
        </Seccion>

        <Seccion n={5} titulo="Quién puede ver tus datos">
          <p>
            Solo el <strong>equipo del consultorio en el que agendaste</strong> (dueño, recepción y profesionales con
            acceso). Ningún otro consultorio puede verlos.
          </p>
          <p>
            Para que la plataforma funcione nos apoyamos en proveedores que tratan los datos por nuestra cuenta, bajo nuestras
            instrucciones y con obligación de confidencialidad: Supabase (base de datos) y Vercel (servidores). Algunos de
            sus servidores están en Estados Unidos. Los avisos por WhatsApp los envía el consultorio desde su propio
            teléfono.
          </p>
          <p>
            <strong>No transferimos tus datos</strong> a aseguradoras, laboratorios, empleadores ni a ningún otro tercero,
            salvo que una ley o una autoridad competente lo exija.
          </p>
        </Seccion>

        <Seccion n={6} titulo="Cómo los protegemos y cuánto tiempo los guardamos">
          <ul className="list-disc space-y-1 pl-5">
            <li>Conexiones cifradas y base de datos cifrada en reposo.</li>
            <li>Cada consultorio solo accede a sus propios pacientes (aislamiento por consultorio en la base de datos).</li>
            <li>Acceso con contraseña y verificación en dos pasos en las cuentas que administran la plataforma.</li>
            <li>Acceso del personal de <EnlaceOsCore /> solo cuando es necesario para dar soporte o cumplir la ley.</li>
          </ul>
          <p>
            Conservamos tus datos mientras el consultorio use {GIRO.producto} para llevar su agenda. Si pides la cancelación,
            o si el consultorio deja la plataforma, los borramos después del periodo de bloqueo que marca la ley, en el que
            solo se guardan para atender posibles responsabilidades y no se usan para nada más.
          </p>
        </Seccion>

        <Seccion n={7} titulo="Tus derechos ARCO y cómo retirar tu autorización">
          <p>
            Puedes pedir en cualquier momento <strong>acceder</strong> a tus datos, <strong>corregirlos</strong>,{" "}
            <strong>cancelarlos</strong> (borrarlos) u <strong>oponerte</strong> a su uso, así como retirar tu
            consentimiento. Contáctanos {contacto}.
          </p>
          <p>Tu solicitud debe incluir:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Nombre del paciente y un medio para responderte.</li>
            <li>El teléfono con el que se agendó y el nombre del consultorio.</li>
            <li>Qué derecho quieres ejercer y, si es una corrección, el dato correcto.</li>
            <li>Si lo pides por otra persona (por ejemplo, un menor), un documento que muestre que la representas.</li>
          </ul>
          <p>
            Verificaremos tu identidad y te responderemos dentro de los plazos que marca la ley. Si no quedas conforme, puedes
            acudir a la Secretaría Anticorrupción y Buen Gobierno, autoridad en materia de protección de datos personales.
          </p>
          <p>Si solo quieres cancelar una cita, usa el enlace que recibiste al agendarla.</p>
        </Seccion>

        <Seccion n={8} titulo="Cookies">
          <p>
            Solo usamos las cookies indispensables para mantener abierta la sesión de los consultorios. No usamos cookies de
            publicidad ni de rastreo.
          </p>
        </Seccion>

        <Seccion n={9} titulo="Cambios a este aviso">
          <p>
            Cualquier cambio se publicará en esta misma página (<span className="font-mono text-sm">/privacidad</span> de
            este sitio), indicando la fecha de última actualización al inicio. Si un cambio afecta el uso de tus datos de
            salud, te pediremos de nuevo tu autorización.
          </p>
        </Seccion>
      </div>
    </>
  );
}
