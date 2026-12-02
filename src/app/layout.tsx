import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import { GIRO } from "@/giros";
import { SCRIPT_TEMA, SeguirTema } from "@/components/tema";

export const metadata: Metadata = {
  title: {
    default: `${GIRO.producto} — ${GIRO.lema}`,
    template: `%s · ${GIRO.producto}`,
  },
  description: GIRO.descripcion,
  applicationName: GIRO.producto,
  appleWebApp: { capable: true, title: GIRO.productoCorto, statusBarStyle: "default" },
  icons: { icon: `${GIRO.iconos}/icon.svg`, apple: `${GIRO.iconos}/apple-icon.png` },
};

export const viewport: Viewport = {
  themeColor: GIRO.colorTema,
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-MX" data-giro={GIRO.id} className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body className="min-h-full">
        <SeguirTema />
        {children}
      </body>
    </html>
  );
}
