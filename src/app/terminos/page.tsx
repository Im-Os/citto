import { redirect } from "next/navigation";
import { TERMINOS_URL } from "@/lib/legal";

/** Los términos son uno solo para todo Citto: viven en el sitio general. */
export default function Terminos() {
  redirect(TERMINOS_URL);
}
