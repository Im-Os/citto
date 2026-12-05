/**
 * Citto — giros (líneas de negocio).
 *
 * Un solo código, una publicación y una base de datos por giro. La variable NEXT_PUBLIC_GIRO
 * (en Vercel) decide qué giro se construye; sin ella se construye "auto" para que el piloto
 * de talleres siga igual.
 *
 * Aquí vive TODO lo que cambia entre giros: marca del producto, vocabulario que ve la gente,
 * colores y qué funciones existen. El resto del código pregunta a `GIRO` en vez de suponer
 * que habla con un taller.
 *
 * Nombres internos (base de datos y código) se conservan del núcleo: `talleres` = negocios,
 * `clientes` = clientes o pacientes, `bahias_total` = bahías o sillones.
 */

export type GiroId = "auto" | "dental";

/** Días de prueba gratis de un negocio nuevo (todos los giros). Debe coincidir con crear_taller en la base. */
export const DIAS_PRUEBA = 15;

/** Precio con formato de México: 4490 → "$4,490". */
export function pesos(n: number) {
  return `$${n.toLocaleString("es-MX")}`;
}

type Vocabulario = {
  /** Sustantivo del negocio en singular, minúsculas: "taller", "consultorio". */
  negocio: string;
  negocios: string;
  /** Persona que agenda: "cliente", "paciente". */
  cliente: string;
  clientes: string;
  /** Lugar físico que se ocupa: "bahía", "sillón". */
  lugar: string;
  lugares: string;
  /** Rol operativo del equipo (enum interno "mecanico"). */
  rolOperativo: string;
  /** Pregunta del primer paso de la reserva. */
  preguntaServicio: string;
  /** Ejemplos del buscador de servicios. */
  buscarServicio: string;
};

export type Giro = {
  id: GiroId;
  /** Nombre del producto que ve el negocio. */
  producto: string;
  productoCorto: string;
  lema: string;
  descripcion: string;
  t: Vocabulario;
  /** Color del giro (identidad Citto v0.3) y acento por defecto de los negocios nuevos. */
  colorMarca: string;
  /** Tono claro del giro: punto del símbolo sobre fondos oscuros y acentos en modo noche. */
  colorClaro: string;
  /** Precios públicos del plan Plus (MXN). El cobro real sale de la tabla `planes` de cada base. */
  precios: { mensual: number; anual: number };
  /** Paleta de colores que ofrece la configuración del negocio. */
  coloresMarca: { nombre: string; valor: string }[];
  /** Color de la barra del navegador / PWA. */
  colorTema: string;
  /** Carpeta pública de los íconos de la app ("" = raíz, íconos de talleres). */
  iconos: string;
  funciones: {
    /** Tablero de bahías, recibir auto con bahía y fecha de entrega. */
    bahias: boolean;
    /** Datos del vehículo en la cita. */
    vehiculo: boolean;
    /** Testigos del tablero y audio del ruido. */
    detallesFalla: boolean;
    /** Profesionales con título (Dr./Dra.), duración por servicio y sillones. */
    profesionales: boolean;
    /** Tipo de servicio "deja el auto / mientras espera". */
    tipoServicio: boolean;
    /** Recepciones por bloque (talleres). */
    cupoPorBloque: boolean;
    /** Los datos son de salud (datos sensibles, LFPDPPP): pide consentimiento expreso. */
    datosSensibles: boolean;
    /** Expediente de apoyo: odontograma, plan de tratamiento, notas clínicas, alertas y limpiezas (solo personal clínico). */
    apoyoClinico: boolean;
  };
};

const COLORES_GENERALES = [
  { nombre: "Rojo", valor: "#E11D2E" },
  { nombre: "Naranja", valor: "#EA580C" },
  { nombre: "Ámbar", valor: "#D97706" },
  { nombre: "Verde", valor: "#16A34A" },
  { nombre: "Turquesa", valor: "#0D9488" },
  { nombre: "Azul", valor: "#2563EB" },
  { nombre: "Índigo", valor: "#4F46E5" },
  { nombre: "Violeta", valor: "#7C3AED" },
  { nombre: "Grafito", valor: "#27272A" },
];

export const GIROS: Record<GiroId, Giro> = {
  auto: {
    id: "auto",
    // Antes "MYRAC Appointments" (renombre de la fase 3, 2-dic-2026). Las direcciones no cambian.
    producto: "Citto Auto",
    productoCorto: "Citto Auto",
    lema: "Citas para talleres",
    descripcion:
      "Agenda en línea para talleres automotrices: tus clientes reservan en los horarios con espacio real y tú controlas citas y bahías desde cualquier dispositivo.",
    t: {
      negocio: "taller",
      negocios: "talleres",
      cliente: "cliente",
      clientes: "clientes",
      lugar: "bahía",
      lugares: "bahías",
      rolOperativo: "Mecánico",
      preguntaServicio: "¿Qué necesita tu auto?",
      buscarServicio: "Buscar servicio (frenos, aceite, escáner…)",
    },
    colorMarca: "#8A1C24",
    colorClaro: "#E58A80",
    precios: { mensual: 449, anual: 4490 },
    coloresMarca: [
      { nombre: "Rojo Citto", valor: "#8A1C24" },
      { nombre: "Rojo profundo", valor: "#6A141A" },
      ...COLORES_GENERALES,
    ],
    colorTema: "#FAF7F2",
    iconos: "/giros/auto",
    funciones: {
      bahias: true,
      vehiculo: true,
      detallesFalla: true,
      profesionales: false,
      tipoServicio: true,
      cupoPorBloque: true,
      datosSensibles: false,
      apoyoClinico: false,
    },
  },
  dental: {
    id: "dental",
    producto: "Citto Dental",
    productoCorto: "Citto Dental",
    lema: "Citas para consultorios dentales",
    descripcion:
      "Agenda en línea para consultorios dentales: tus pacientes reservan con el profesional y el horario que realmente están libres, y tú controlas la agenda de cada sillón desde cualquier dispositivo.",
    t: {
      negocio: "consultorio",
      negocios: "consultorios",
      cliente: "paciente",
      clientes: "pacientes",
      lugar: "sillón",
      lugares: "sillones",
      rolOperativo: "Profesional",
      preguntaServicio: "¿Qué tratamiento necesitas?",
      buscarServicio: "Buscar tratamiento (limpieza, resina, brackets…)",
    },
    colorMarca: "#1D5C68",
    colorClaro: "#7FC0C9",
    precios: { mensual: 449, anual: 4490 },
    coloresMarca: [
      { nombre: "Petróleo", valor: "#1D5C68" },
      { nombre: "Petróleo profundo", valor: "#15444D" },
      { nombre: "Tinta", valor: "#1E2422" },
      { nombre: "Bronce", valor: "#8A6A43" },
      { nombre: "Verde pino", valor: "#2F5D50" },
      { nombre: "Azul marino", valor: "#24406B" },
      { nombre: "Ciruela", valor: "#5B3A5E" },
      { nombre: "Terracota", valor: "#9A4A32" },
    ],
    colorTema: "#FAF7F2",
    iconos: "/giros/dental",
    funciones: {
      bahias: false,
      vehiculo: false,
      detallesFalla: false,
      profesionales: true,
      tipoServicio: false,
      cupoPorBloque: false,
      datosSensibles: true,
      apoyoClinico: true,
    },
  },
};

function leerGiro(): GiroId {
  const v = process.env.NEXT_PUBLIC_GIRO;
  return v === "dental" ? "dental" : "auto";
}

/** Giro de esta publicación (se fija al construir). */
export const GIRO: Giro = GIROS[leerGiro()];
export const T = GIRO.t;

/** Primera letra en mayúscula: "consultorio" → "Consultorio". */
export function may(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Nombre de un profesional con su título elegido al darlo de alta: "Dra. Ana Torres". */
export function nombreProfesional(p: { titulo: string; nombre: string } | null | undefined) {
  return p ? `${p.titulo} ${p.nombre}` : "";
}

/** "con la Dra. Ana Torres" / "con el Dr. Luis Méndez" (el artículo sigue al título, no al nombre). */
export function conProfesional(p: { titulo: string; nombre: string } | null | undefined) {
  if (!p) return "";
  return `con ${p.titulo === "Dra." ? "la" : "el"} ${nombreProfesional(p)}`;
}

/** Igual que conProfesional pero desde el texto ya armado ("Dra. Ana Torres"). */
export function conProfesionalTexto(texto: string | null | undefined) {
  if (!texto) return "";
  return `con ${texto.startsWith("Dra.") ? "la" : "el"} ${texto}`;
}

/** Duración legible: 90 → "1 h 30 min". */
export function duracionTexto(min: number | null | undefined) {
  if (!min) return "";
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}
