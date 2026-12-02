/**
 * Datos legales y de ayuda en UN solo lugar.
 * Si cambian los datos de la empresa matriz (OsCore), se cambian aquí y se actualiza
 * la fecha de `actualizado` (la página /privacidad avisa del cambio con esa fecha).
 */
import { GIRO } from "@/giros";

export const LEGAL = {
  responsable: "Oscar Aramis Valadez Ayala",
  // Citto es marca de OsCore; el piloto de talleres conserva MYRAC OS hasta su renombre.
  marca: GIRO.id === "auto" ? "MYRAC OS" : "OsCore",
  domicilio: "C. Vicente Segura 112, col. Ignacio Ramírez, Morelia, Michoacán, México",
  // Talleres (piloto MYRAC) conserva el teléfono del taller hasta su renombre; Citto usa el de OsCore.
  telefono: GIRO.id === "auto" ? "443 410 8475" : "443 379 7305",
  /** Correo de OsCore para derechos ARCO y contacto. */
  correo: "contacto@oscore.com.mx",
  actualizado: "2 de diciembre de 2026",
};

/** Sitio de manuales de uso (GitHub Pages). */
export const MANUAL_URL =
  GIRO.id === "dental" ? "https://im-os.github.io/manuales/citto-dental/" : "https://im-os.github.io/manuales/myrac-appointments/";
