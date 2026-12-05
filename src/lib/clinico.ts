import { GIRO } from "@/giros";
import type { Rol } from "@/lib/tipos";

/** Personal clínico: dueño y profesionales (rol interno "mecanico"). Recepción no ve el expediente de apoyo. */
export function esClinico(rol: Rol) {
  return GIRO.funciones.apoyoClinico && (rol === "dueno" || rol === "mecanico");
}

/** Meses entre limpiezas que se sugieren al marcar la próxima. */
export const MESES_LIMPIEZA = 6;
/** Días antes de la limpieza en que el paciente aparece en «Limpiezas por agendar». */
export const DIAS_AVISO_LIMPIEZA = 14;

export type FichaClinica = {
  cliente_id: string;
  alertas: string | null;
  proxima_limpieza: string | null;
};

export type Tratamiento = {
  id: string;
  diente: number | null;
  tratamiento: string;
  estado: "planeado" | "en_proceso" | "hecho" | "cancelado";
  costo: number | null;
  nota: string | null;
  orden: number;
  creado_en: string;
  hecho_en: string | null;
};

export const ESTADOS_TRATAMIENTO: Record<Tratamiento["estado"], { nombre: string; clase: string }> = {
  planeado: { nombre: "Planeado", clase: "bg-zinc-100 text-zinc-700" },
  en_proceso: { nombre: "En proceso", clase: "bg-amber-100 text-amber-800" },
  hecho: { nombre: "Hecho", clase: "bg-emerald-100 text-emerald-800" },
  cancelado: { nombre: "Cancelado", clase: "bg-rose-50 text-rose-700 line-through" },
};

export type NotaClinica = {
  id: string;
  cita_id: string | null;
  texto: string;
  autor: string | null;
  autor_nombre: string | null;
  creado_en: string;
};

/** Mensaje de WhatsApp para invitar a la limpieza. */
export function textoLimpieza(nombre: string, consultorio: string, enlace: string) {
  const primero = nombre.split(" ")[0] ?? "";
  return `Hola ${primero}, te escribimos de ${consultorio}. Ya te toca tu limpieza dental. Puedes agendar aquí: ${enlace}`;
}
