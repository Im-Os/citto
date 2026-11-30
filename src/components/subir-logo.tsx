"use client";

import { useRef, useState } from "react";
import { ImageUp, Trash2 } from "lucide-react";
import { usePanel } from "@/components/panel-contexto";
import { LogoTaller } from "@/components/logo-taller";
import { Boton, useAvisos } from "@/components/ui";
import { mensajeError, supabase } from "@/lib/supabase";

const LADO = 512;

/** Color promedio del borde de la imagen (para rellenar logos alargados sin que se note). */
function colorDeBorde(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const d = ctx.getImageData(0, 0, w, h).data;
  let r = 0, g = 0, b = 0, a = 0, n = 0;
  const sumar = (x: number, y: number) => {
    const k = (y * w + x) * 4;
    r += d[k]; g += d[k + 1]; b += d[k + 2]; a += d[k + 3]; n++;
  };
  for (let x = 0; x < w; x += 2) { sumar(x, 0); sumar(x, h - 1); }
  for (let y = 0; y < h; y += 2) { sumar(0, y); sumar(w - 1, y); }
  // Bordes transparentes → fondo blanco.
  if (a / n < 128) return "#ffffff";
  return `rgb(${Math.round(r / n)}, ${Math.round(g / n)}, ${Math.round(b / n)})`;
}

/**
 * Convierte el logo en un cuadrado de 512 px (WebP) para que llene la figura en toda la app:
 * - Casi cuadrado (proporción 0.8–1.25): se recorta al centro.
 * - Alargado: se centra completo sobre el color de su propio borde, sin cortar el texto.
 */
async function prepararImagen(archivo: File): Promise<Blob> {
  const bitmap = await createImageBitmap(archivo);
  const { width: w, height: h } = bitmap;
  const lienzo = document.createElement("canvas");
  lienzo.width = LADO;
  lienzo.height = LADO;
  const ctx = lienzo.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  const proporcion = w / h;
  if (proporcion >= 0.8 && proporcion <= 1.25) {
    const lado = Math.min(w, h);
    ctx.drawImage(bitmap, (w - lado) / 2, (h - lado) / 2, lado, lado, 0, 0, LADO, LADO);
  } else {
    const muestra = document.createElement("canvas");
    muestra.width = w;
    muestra.height = h;
    const cm = muestra.getContext("2d")!;
    cm.drawImage(bitmap, 0, 0);
    ctx.fillStyle = colorDeBorde(cm, w, h);
    ctx.fillRect(0, 0, LADO, LADO);
    const util = LADO * 0.86; // pequeño margen para que el texto no toque las esquinas redondeadas
    const escala = Math.min(util / w, util / h);
    const dw = w * escala, dh = h * escala;
    ctx.drawImage(bitmap, (LADO - dw) / 2, (LADO - dh) / 2, dw, dh);
  }
  return new Promise((res, rej) => lienzo.toBlob((b) => (b ? res(b) : rej(new Error("No se pudo procesar la imagen"))), "image/webp", 0.92));
}

function rutaDesdeUrl(url: string | null) {
  const i = url?.indexOf("/logos/") ?? -1;
  return url && i >= 0 ? url.slice(i + "/logos/".length).split("?")[0] : null;
}

export function SubirLogo() {
  const { taller, recargarTaller } = usePanel();
  const avisar = useAvisos();
  const entrada = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);

  async function subir(archivo: File) {
    if (!["image/png", "image/jpeg", "image/webp"].includes(archivo.type)) return avisar("Usa una imagen PNG, JPG o WebP.", "error");
    if (archivo.size > 10 * 1024 * 1024) return avisar("La imagen pesa demasiado (máximo 10 MB).", "error");
    setSubiendo(true);
    try {
      const sb = supabase();
      const blob = await prepararImagen(archivo);
      const ruta = `${taller.id}/logo-${Date.now()}.webp`;
      const { error } = await sb.storage.from("logos").upload(ruta, blob, { contentType: "image/webp", cacheControl: "31536000" });
      if (error) throw error;
      const url = sb.storage.from("logos").getPublicUrl(ruta).data.publicUrl;
      const anterior = rutaDesdeUrl(taller.logo_url);
      const { error: e2 } = await sb.from("talleres").update({ logo_url: url }).eq("id", taller.id);
      if (e2) throw e2;
      if (anterior) await sb.storage.from("logos").remove([anterior]);
      await recargarTaller();
      avisar("Logo actualizado");
    } catch (e) {
      avisar(mensajeError(e), "error");
    } finally {
      setSubiendo(false);
      if (entrada.current) entrada.current.value = "";
    }
  }

  async function quitar() {
    const sb = supabase();
    const anterior = rutaDesdeUrl(taller.logo_url);
    const { error } = await sb.from("talleres").update({ logo_url: null }).eq("id", taller.id);
    if (error) return avisar(mensajeError(error), "error");
    if (anterior) await sb.storage.from("logos").remove([anterior]);
    await recargarTaller();
    avisar("Logo quitado");
  }

  return (
    <div>
      <p className="mb-2 text-[13px] font-medium text-zinc-700">Logo del taller</p>
      <div className="flex flex-wrap items-center gap-4">
        <LogoTaller nombre={taller.nombre} logo={taller.logo_url} className="size-20 rounded-2xl text-3xl" />
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <Boton variante="secundario" tam="sm" icono={<ImageUp className="size-4" />} cargando={subiendo} onClick={() => entrada.current?.click()}>
              {taller.logo_url ? "Cambiar logo" : "Subir logo"}
            </Boton>
            {taller.logo_url && (
              <Boton variante="fantasma" tam="sm" icono={<Trash2 className="size-4" />} onClick={quitar}>
                Quitar
              </Boton>
            )}
          </div>
          <p className="text-xs text-muted">PNG, JPG o WebP. Mejor cuadrado y con fondo transparente o blanco.</p>
        </div>
        <input
          ref={entrada}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && subir(e.target.files[0])}
        />
      </div>
    </div>
  );
}
