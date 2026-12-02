import { diaClave, fechaLarga, hora, mayus, sumarDias } from "@/lib/fechas";
import { GIRO } from "@/giros";

export type CitaResumen = {
  inicio: string;
  estado: "pendiente" | "confirmada" | "recibida" | "cancelada" | "no_asistio";
  cliente: { nombre: string } | null;
  vehiculo: { marca: string; modelo: string } | null;
  servicio: { nombre: string } | null;
  /** Giro dental */
  profesional?: { titulo: string; nombre: string } | null;
};

const linea = (c: CitaResumen, tz: string) => {
  const auto = [c.vehiculo?.marca, c.vehiculo?.modelo].filter(Boolean).join(" ");
  const quien = c.profesional ? ` · ${c.profesional.titulo} ${c.profesional.nombre}` : "";
  return `• ${hora(c.inicio, tz)} ${c.cliente?.nombre ?? "Cliente"}${auto ? ` — ${auto}` : ""} (${c.servicio?.nombre ?? ""}${quien})`;
};

/** Cifras y texto del resumen diario: hoy, mañana y lo pendiente de confirmar. */
export function armarResumen(citas: CitaResumen[], hoy: string, tz: string, taller: string) {
  const vivas = citas.filter((c) => c.estado !== "cancelada");
  const deHoy = vivas.filter((c) => diaClave(c.inicio, tz) === hoy);
  const manana = sumarDias(hoy, 1);
  const deManana = vivas.filter((c) => diaClave(c.inicio, tz) === manana);
  const pendientes = vivas.filter((c) => c.estado === "pendiente" && diaClave(c.inicio, tz) >= hoy);
  const recibidas = deHoy.filter((c) => c.estado === "recibida").length;
  const faltaron = deHoy.filter((c) => c.estado === "no_asistio").length;

  const corto = [
    `Hoy: ${deHoy.length} cita${deHoy.length === 1 ? "" : "s"}${recibidas ? ` (${recibidas} ${GIRO.funciones.bahias ? "recibida" : "llegó"}${GIRO.funciones.bahias && recibidas !== 1 ? "s" : ""})` : ""}.`,
    `Mañana: ${deManana.length}.`,
    pendientes.length ? `${pendientes.length} por confirmar.` : "Nada pendiente por confirmar.",
  ].join(" ");

  const partes = [`*Resumen del día — ${taller}*`, mayus(fechaLarga(hoy)), ""];
  const pl = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
  partes.push(`*Hoy:* ${pl(deHoy.length, "cita", "citas")} · ${GIRO.funciones.bahias ? pl(recibidas, "recibida", "recibidas") : pl(recibidas, "llegó", "llegaron")}${faltaron ? ` · ${pl(faltaron, "no asistió", "no asistieron")}` : ""}`);
  partes.push("", `*Mañana (${fechaLarga(manana)}):* ${pl(deManana.length, "cita", "citas")}`);
  deManana.forEach((c) => partes.push(linea(c, tz)));
  partes.push("", `*Por confirmar:* ${pendientes.length}`);
  pendientes.forEach((c) => partes.push(`${linea(c, tz)} · ${fechaLarga(diaClave(c.inicio, tz))}`));
  return { corto, texto: partes.join("\n"), pendientes: pendientes.length, manana: deManana.length };
}
