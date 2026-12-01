"use client";

const LADO = 512;
const OCUPA = 0.88; // el logo ocupa el 88 % del cuadrado; el resto es margen del color de fondo

type Rgba = [number, number, number, number];

/** Color que más se repite entre los píxeles dados (cuantizado), para usarlo de fondo. */
function colorMasComun(d: Uint8ClampedArray, indices: number[]): Rgba & { parte?: number } {
  const cubetas = new Map<string, { n: number; suma: Rgba }>();
  for (const k of indices) {
    const a = d[k + 3];
    const clave = a < 128 ? "t" : `${d[k] >> 4},${d[k + 1] >> 4},${d[k + 2] >> 4}`;
    const c = cubetas.get(clave) ?? { n: 0, suma: [0, 0, 0, 0] };
    c.n++;
    c.suma[0] += d[k]; c.suma[1] += d[k + 1]; c.suma[2] += d[k + 2]; c.suma[3] += a;
    cubetas.set(clave, c);
  }
  let mejor = { n: 0, suma: [255, 255, 255, 255] as Rgba };
  for (const c of cubetas.values()) if (c.n > mejor.n) mejor = c;
  const color = mejor.suma.map((v) => Math.round(v / mejor.n)) as Rgba & { parte?: number };
  color.parte = indices.length ? mejor.n / indices.length : 0; // qué fracción de los píxeles tiene ese color
  return color;
}

/**
 * Convierte el logo en un cuadrado de 512 px (WebP) que llena la figura en toda la app:
 * 1. Detecta el color de fondo (el más repetido en la orilla) y recorta el espacio vacío
 *    alrededor del dibujo.
 * 2. Centra el dibujo ocupando el 88 % del cuadrado sobre ese mismo fondo
 *    (blanco si el fondo era transparente). Nunca se corta el logo.
 * 3. Si no hay fondo liso (foto, degradado), recorta al centro para llenar el cuadrado.
 */
export async function prepararImagen(archivo: File): Promise<Blob> {
  const bitmap = await createImageBitmap(archivo);
  const w = bitmap.width, h = bitmap.height;
  const fuente = document.createElement("canvas");
  fuente.width = w;
  fuente.height = h;
  const cf = fuente.getContext("2d", { willReadFrequently: true })!;
  cf.drawImage(bitmap, 0, 0);
  const d = cf.getImageData(0, 0, w, h).data;

  // Franja de la orilla (4 % del lado): su color más común es el fondo.
  const banda = Math.max(2, Math.round(Math.min(w, h) * 0.04));
  const orilla: number[] = [];
  for (let y = 0; y < h; y += 2)
    for (let x = 0; x < w; x += 2)
      if (x < banda || y < banda || x >= w - banda || y >= h - banda) orilla.push((y * w + x) * 4);
  const fondo = colorMasComun(d, orilla);
  const fondoTransparente = fondo[3] < 128;

  const lienzo = document.createElement("canvas");
  lienzo.width = LADO;
  lienzo.height = LADO;
  const ctx = lienzo.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  const guardar = () =>
    new Promise<Blob>((res, rej) => lienzo.toBlob((b) => (b ? res(b) : rej(new Error("No se pudo procesar la imagen"))), "image/webp", 0.92));

  // Sin fondo liso (foto, degradado): se recorta al centro para llenar el cuadrado.
  if (!fondoTransparente && (fondo.parte ?? 0) < 0.35) {
    const lado = Math.min(w, h);
    ctx.drawImage(bitmap, (w - lado) / 2, (h - lado) / 2, lado, lado, 0, 0, LADO, LADO);
    return guardar();
  }

  // Caja del dibujo: píxeles que se distinguen claramente del fondo.
  const esDibujo = (k: number) =>
    fondoTransparente
      ? d[k + 3] > 40
      : d[k + 3] > 40 && Math.max(Math.abs(d[k] - fondo[0]), Math.abs(d[k + 1] - fondo[1]), Math.abs(d[k + 2] - fondo[2])) > 48;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (esDibujo((y * w + x) * 4)) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
  if (x1 < 0) { x0 = 0; y0 = 0; x1 = w - 1; y1 = h - 1; } // imagen lisa: se usa completa

  // El relleno toma el color más común alrededor del dibujo (no la orilla exterior, que puede traer marcos).
  const mx = Math.round((x1 - x0) * 0.08), my = Math.round((y1 - y0) * 0.08);
  const ax0 = Math.max(0, x0 - mx), ay0 = Math.max(0, y0 - my), ax1 = Math.min(w - 1, x1 + mx), ay1 = Math.min(h - 1, y1 + my);
  const alrededor: number[] = [];
  for (let y = ay0; y <= ay1; y += 2)
    for (let x = ax0; x <= ax1; x += 2) {
      const k = (y * w + x) * 4;
      if (!esDibujo(k)) alrededor.push(k);
    }
  const relleno = fondoTransparente || alrededor.length === 0 ? fondo : colorMasComun(d, alrededor);

  ctx.fillStyle = relleno[3] < 128 ? "#ffffff" : `rgb(${relleno[0]}, ${relleno[1]}, ${relleno[2]})`;
  ctx.fillRect(0, 0, LADO, LADO);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
  const escala = (LADO * OCUPA) / Math.max(cw, ch);
  const dw = cw * escala, dh = ch * escala;
  ctx.drawImage(bitmap, x0, y0, cw, ch, (LADO - dw) / 2, (LADO - dh) / 2, dw, dh);
  return guardar();
}

/** Ruta dentro del bucket "logos" a partir de la URL pública. */
export function rutaDesdeUrl(url: string | null) {
  const i = url?.indexOf("/logos/") ?? -1;
  return url && i >= 0 ? url.slice(i + "/logos/".length).split("?")[0] : null;
}
