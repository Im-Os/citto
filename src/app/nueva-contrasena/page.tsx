import { Suspense } from "react";
import type { Metadata } from "next";
import { NuevaContrasena } from "@/components/nueva-contrasena";

export const metadata: Metadata = { title: "Nueva contraseña" };

export default function Pagina() {
  return (
    <Suspense>
      <NuevaContrasena />
    </Suspense>
  );
}
