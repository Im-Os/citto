/**
 * Odontograma de apoyo (Citto Dental) — notación FDI.
 * Cada registro de la tabla `odontograma` es un hallazgo fechado. El estado de un diente se arma
 * recorriendo sus hallazgos del más viejo al más nuevo (ver `estadoDientes`).
 */

export type Cara = "O" | "M" | "D" | "V" | "L";
export type Condicion =
  | "sano"
  | "caries"
  | "obturado"
  | "sellador"
  | "fractura"
  | "endodoncia"
  | "corona"
  | "extraccion_indicada"
  | "ausente"
  | "implante"
  | "protesis";

export type NuevoHallazgo = { diente: number; condicion: Condicion; caras: Cara[]; nota: string | null };

export type Hallazgo = {
  id: string;
  diente: number;
  condicion: Condicion;
  caras: Cara[];
  nota: string | null;
  cita_id: string | null;
  creado_por: string | null;
  creado_en: string;
};

/** Condiciones que se marcan por cara; las demás aplican al diente completo. */
export const POR_CARA: Condicion[] = ["caries", "obturado", "sellador", "fractura"];

export const CONDICIONES: { id: Condicion; nombre: string; color: string; ayuda: string }[] = [
  { id: "caries", nombre: "Caries", color: "#DC2626", ayuda: "Marca las caras afectadas" },
  { id: "obturado", nombre: "Obturación", color: "#2563EB", ayuda: "Resina o amalgama; marca las caras" },
  { id: "sellador", nombre: "Sellador", color: "#16A34A", ayuda: "Marca las caras selladas" },
  { id: "fractura", nombre: "Fractura", color: "#EA580C", ayuda: "Marca las caras fracturadas" },
  { id: "endodoncia", nombre: "Endodoncia", color: "#7C3AED", ayuda: "Tratamiento de conductos" },
  { id: "corona", nombre: "Corona", color: "#0891B2", ayuda: "Corona o funda" },
  { id: "protesis", nombre: "Prótesis", color: "#A16207", ayuda: "Puente o prótesis" },
  { id: "implante", nombre: "Implante", color: "#0F766E", ayuda: "Reemplaza el diente" },
  { id: "extraccion_indicada", nombre: "Extracción indicada", color: "#B91C1C", ayuda: "Pendiente de extraer" },
  { id: "ausente", nombre: "Ausente", color: "#71717A", ayuda: "El diente no está" },
  { id: "sano", nombre: "Sano / corregir", color: "#52525B", ayuda: "Quita lo marcado (en las caras elegidas o en todo el diente)" },
];
export const CONDICION = Object.fromEntries(CONDICIONES.map((c) => [c.id, c])) as Record<Condicion, (typeof CONDICIONES)[number]>;

export const NOMBRE_CARA: Record<Cara, string> = { O: "Oclusal / incisal", M: "Mesial", D: "Distal", V: "Vestibular", L: "Lingual / palatino" };

/** Filas del odontograma en el orden en que se ven (lado derecho del paciente a la izquierda). */
export const ARCADAS = {
  permanente: {
    superior: [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28],
    inferior: [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38],
  },
  temporal: {
    superior: [55, 54, 53, 52, 51, 61, 62, 63, 64, 65],
    inferior: [85, 84, 83, 82, 81, 71, 72, 73, 74, 75],
  },
} as const;

export type Denticion = keyof typeof ARCADAS;

export const cuadrante = (d: number) => Math.floor(d / 10);
export const esSuperior = (d: number) => [1, 2, 5, 6].includes(cuadrante(d));
/** Cuadrantes que se dibujan del lado izquierdo de la pantalla (derecho del paciente). */
const ladoIzquierdo = (d: number) => [1, 4, 5, 8].includes(cuadrante(d));

/** Qué cara del diente queda arriba, abajo, a la izquierda y a la derecha en el dibujo. */
export function carasEnDibujo(d: number): { arriba: Cara; abajo: Cara; izquierda: Cara; derecha: Cara } {
  const sup = esSuperior(d);
  const izq = ladoIzquierdo(d);
  return {
    arriba: sup ? "V" : "L",
    abajo: sup ? "L" : "V",
    izquierda: izq ? "D" : "M",
    derecha: izq ? "M" : "D",
  };
}

export type EstadoDiente = { caras: Partial<Record<Cara, Condicion>>; total: Condicion[] };

/** Estado actual de cada diente a partir de su historial. */
export function estadoDientes(hallazgos: Hallazgo[]): Map<number, EstadoDiente> {
  const mapa = new Map<number, EstadoDiente>();
  const orden = [...hallazgos].sort((a, b) => a.creado_en.localeCompare(b.creado_en));
  for (const h of orden) {
    const e = mapa.get(h.diente) ?? { caras: {}, total: [] };
    if (h.condicion === "sano") {
      if (h.caras.length) h.caras.forEach((c) => delete e.caras[c]);
      else {
        e.caras = {};
        e.total = [];
      }
    } else if (POR_CARA.includes(h.condicion) && h.caras.length) {
      h.caras.forEach((c) => (e.caras[c] = h.condicion));
    } else if (h.condicion === "ausente" || h.condicion === "implante") {
      e.caras = {};
      e.total = [h.condicion];
    } else if (!e.total.includes(h.condicion)) {
      e.total = [...e.total.filter((t) => t !== "ausente"), h.condicion];
    }
    mapa.set(h.diente, e);
  }
  return mapa;
}

/** Texto corto del estado para listas: "Caries (O, M) · Endodoncia". */
export function resumenDiente(e: EstadoDiente | undefined) {
  if (!e) return "Sin hallazgos";
  const porCond = new Map<Condicion, Cara[]>();
  (Object.entries(e.caras) as [Cara, Condicion][]).forEach(([cara, cond]) => porCond.set(cond, [...(porCond.get(cond) ?? []), cara]));
  const partes = [...porCond].map(([c, caras]) => `${CONDICION[c].nombre} (${caras.join(", ")})`);
  e.total.forEach((t) => partes.push(CONDICION[t].nombre));
  return partes.length ? partes.join(" · ") : "Sano";
}

export type TipoDiente = "central" | "lateral" | "canino" | "premolar" | "molar";

/** Tipo de diente según su número FDI (en dientes temporales, 4 y 5 son molares). */
export function tipoDiente(d: number): TipoDiente {
  const pos = d % 10;
  const temporal = cuadrante(d) >= 5;
  if (pos === 1) return "central";
  if (pos === 2) return "lateral";
  if (pos === 3) return "canino";
  if (temporal || pos >= 6) return "molar";
  return "premolar";
}
