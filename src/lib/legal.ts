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
  domicilio: "C. Vicente Segura 112, col. Ignacio Ramírez, Morelia, Michoacán, México",
  telefono: "443 379 7305",
  /** Correo de OsCore para derechos ARCO y contacto. */
  correo: "contacto@oscore.com.mx",
  actualizado: "2 de diciembre de 2026",
};

/** Sitio general de Citto (carpeta `web/`): página de marca y manuales de cada giro. */
export const SITIO_CITTO = "https://citto-oscore.vercel.app";

/** Manual de uso de este giro, en el sitio general. */
export const MANUAL_URL = `${SITIO_CITTO}/manuales/${GIRO.id}/`;
