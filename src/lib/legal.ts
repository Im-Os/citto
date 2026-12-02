/**
 * Datos legales y de ayuda en UN solo lugar.
 * Cuando exista el correo/razón social de la empresa matriz, se cambia aquí y se actualiza
 * la fecha de `actualizado` (la página /privacidad avisa del cambio con esa fecha).
 */
import { GIRO } from "@/giros";

export const LEGAL = {
  responsable: "Oscar Aramis Valadez Ayala",
  // Citto es marca de OsCore; el piloto de talleres conserva MYRAC OS hasta su renombre.
  marca: GIRO.id === "auto" ? "MYRAC OS" : "OsCore",
  domicilio: "C. Vicente Segura 112, col. Ignacio Ramírez, Morelia, Michoacán, México",
  telefono: "443 410 8475",
  /** Correo para derechos ARCO. Vacío mientras se crea el correo de la empresa matriz. */
  correo: "",
  actualizado: "29 de noviembre de 2026",
};

/** Sitio de manuales de uso (GitHub Pages). */
export const MANUAL_URL =
  GIRO.id === "dental" ? "https://im-os.github.io/manuales/citto-dental/" : "https://im-os.github.io/manuales/myrac-appointments/";
