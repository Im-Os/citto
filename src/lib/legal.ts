/**
 * Datos legales y de ayuda en UN solo lugar.
 * Si cambian los datos de la empresa matriz (OsCore), se cambian aquí y se actualiza
 * la fecha de `actualizado` (la página /privacidad avisa del cambio con esa fecha).
 */
import { GIRO } from "@/giros";

export const LEGAL = {
  responsable: "Oscar Aramis Valadez Ayala",
  // Citto es marca de OsCore (todos los giros).
  marca: "OsCore",
  /** Sitio de OsCore: cada mención de la marca enlaza aquí. */
  marcaUrl: "https://oscore.com.mx",
  domicilio: "C. Vicente Segura 112, col. Ignacio Ramírez, C. P. 58149, Morelia, Michoacán, México",
  telefono: "443 379 7305",
  /** Correo de OsCore para derechos ARCO y contacto. */
  correo: "contacto@oscore.com.mx",
  actualizado: "3 de diciembre de 2026",
};

/**
 * Términos y condiciones (/terminos). Al cambiarlos, subir `version` y la fecha:
 * la versión queda guardada en la suscripción de cada negocio cuando acepta los cobros.
 * Proveedor y responsable: Oscar (decisión del 3-dic). Los cobros se reciben en la cuenta de Mercado Pago de Nicole.
 * PENDIENTE: RFC (en trámite).
 */
export const TERMINOS = {
  version: "2026-12-03",
  actualizado: "3 de diciembre de 2026",
  /** Persona que presta el servicio y cobra la suscripción. */
  proveedor: LEGAL.responsable,
  /** Quien recibe los cobros en su cuenta de Mercado Pago, por cuenta del proveedor. */
  receptorCobros: "Nicole Serrano Almanza",
  rfc: "" as string,
  horario: "lunes a viernes de 9:00 a 18:00 (hora del centro de México)",
  /** Días de anticipación con que se avisa cada cobro automático (LFPC art. 76 Bis, fr. VIII: mínimo 5 naturales; Oscar eligió 7). */
  diasAvisoCobro: 7,
};

/** Sitio general de Citto (carpeta `web/`): página de marca y manuales de cada giro. */
export const SITIO_CITTO = "https://citto.oscore.com.mx";

/** Términos y condiciones (uno solo para todos los giros), en el sitio general. */
export const TERMINOS_URL = `${SITIO_CITTO}/terminos`;

/** Manual de uso de este giro, en el sitio general. */
export const MANUAL_URL = `${SITIO_CITTO}/manuales/${GIRO.id}`;
