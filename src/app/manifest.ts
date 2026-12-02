import type { MetadataRoute } from "next";
import { GIRO } from "@/giros";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: GIRO.producto,
    short_name: GIRO.productoCorto,
    description: GIRO.lema,
    start_url: "/panel",
    display: "standalone",
    background_color: GIRO.id === "dental" ? "#FAF7F2" : "#f6f6f7",
    theme_color: GIRO.colorTema,
    lang: "es-MX",
    icons: [
      { src: `${GIRO.iconos}/icon.svg`, sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: `${GIRO.iconos}/icon-maskable.svg`, sizes: "any", type: "image/svg+xml", purpose: "maskable" },
      { src: `${GIRO.iconos}/icon-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `${GIRO.iconos}/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: `${GIRO.iconos}/icon-maskable-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
