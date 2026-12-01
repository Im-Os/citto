/**
 * Testigos (luces de advertencia) del tablero, con el color que usan los autos reales:
 *  - rojo:  falla grave o de seguridad. Conviene detenerse y no seguir manejando.
 *  - ambar: algo requiere revisión pronto, pero normalmente se puede seguir con cuidado.
 * Los símbolos siguen la norma ISO 2575, que usan casi todas las marcas.
 */
export type Gravedad = "rojo" | "ambar";

export type Testigo = {
  id: string;
  nombre: string;
  gravedad: Gravedad;
  significado: string;
  /** Si parpadear cambia el significado (p. ej. el check engine parpadeando = falla grave). */
  parpadeo?: string;
};

export const TESTIGOS: Testigo[] = [
  { id: "aceite", nombre: "Presión de aceite", gravedad: "rojo", significado: "Baja presión de aceite. Apagar el motor cuanto antes." },
  { id: "temperatura", nombre: "Temperatura del motor", gravedad: "rojo", significado: "El motor se está calentando. Detenerse y no abrir el radiador en caliente." },
  { id: "bateria", nombre: "Batería / carga", gravedad: "rojo", significado: "El alternador no está cargando la batería." },
  { id: "frenos", nombre: "Sistema de frenos", gravedad: "rojo", significado: "Líquido de frenos bajo o falla en el sistema de frenos." },
  { id: "freno_mano", nombre: "Freno de mano", gravedad: "rojo", significado: "Freno de mano puesto o con falla. Si se queda encendido al quitarlo, revisar." },
  { id: "bolsa_aire", nombre: "Bolsas de aire", gravedad: "rojo", significado: "Falla en bolsas de aire: podrían no abrir en un choque." },
  { id: "puerta", nombre: "Puerta abierta", gravedad: "rojo", significado: "Una puerta, cajuela o cofre no cierra bien o su sensor falla." },
  { id: "direccion", nombre: "Dirección", gravedad: "ambar", significado: "Falla en la dirección asistida: el volante se siente duro." },
  {
    id: "motor",
    nombre: "Check engine",
    gravedad: "ambar",
    significado: "El motor o las emisiones tienen una falla registrada.",
    parpadeo: "Parpadeando: el motor está fallando (cascabeleo). Puede dañar el catalizador.",
  },
  { id: "abs", nombre: "ABS", gravedad: "ambar", significado: "El ABS no funciona. Frena normal, pero las llantas pueden bloquearse." },
  {
    id: "estabilidad",
    nombre: "Control de estabilidad",
    gravedad: "ambar",
    significado: "El control de tracción o estabilidad tiene una falla o está apagado.",
    parpadeo: "Parpadeando solo al patinar es normal: el sistema está trabajando.",
  },
  { id: "llantas", nombre: "Presión de llantas", gravedad: "ambar", significado: "Una o más llantas tienen baja presión." },
  { id: "balatas", nombre: "Desgaste de balatas", gravedad: "ambar", significado: "Las balatas están por terminarse." },
  { id: "transmision", nombre: "Transmisión", gravedad: "ambar", significado: "Falla o sobrecalentamiento en la transmisión." },
  { id: "bujias", nombre: "Bujías (diésel)", gravedad: "ambar", significado: "Diésel: falla en el precalentamiento (si se queda encendido)." },
  { id: "dpf", nombre: "Filtro DPF", gravedad: "ambar", significado: "Diésel: el filtro de partículas (DPF) está saturado." },
  { id: "catalizador", nombre: "Catalizador", gravedad: "ambar", significado: "El convertidor catalítico se está sobrecalentando o tiene falla." },
  { id: "agua_combustible", nombre: "Agua en el diésel", gravedad: "ambar", significado: "Diésel: hay agua en el filtro de combustible. Purgar pronto." },
  { id: "focos", nombre: "Focos exteriores", gravedad: "ambar", significado: "Un foco exterior (faro, calavera, freno) está fundido o falla." },
  { id: "suspension", nombre: "Suspensión", gravedad: "ambar", significado: "Falla en amortiguadores o suspensión neumática." },
  { id: "inmovilizador", nombre: "Llave / inmovilizador", gravedad: "ambar", significado: "El auto no reconoce la llave o hay falla en el inmovilizador." },
  { id: "servicio", nombre: "Servicio", gravedad: "ambar", significado: "Recordatorio de servicio o mantenimiento." },
  { id: "gasolina", nombre: "Gasolina", gravedad: "ambar", significado: "Reserva de combustible." },
];

export const TESTIGO_POR_ID = new Map(TESTIGOS.map((t) => [t.id, t]));

/** "motor:parpadea" → { testigo, parpadea: true } (ignora claves desconocidas). */
export function leerTestigo(clave: string) {
  const [id, extra] = clave.split(":");
  const testigo = TESTIGO_POR_ID.get(id);
  return testigo ? { testigo, parpadea: extra === "parpadea" } : null;
}

/** Valida y normaliza la lista que llega del navegador. */
export function limpiarTestigos(valor: unknown): string[] {
  if (!Array.isArray(valor)) return [];
  const vistos = new Set<string>();
  const salida: string[] = [];
  for (const v of valor) {
    if (typeof v !== "string") continue;
    const l = leerTestigo(v);
    if (!l || vistos.has(l.testigo.id)) continue;
    vistos.add(l.testigo.id);
    salida.push(l.parpadea && l.testigo.parpadeo ? `${l.testigo.id}:parpadea` : l.testigo.id);
  }
  return salida;
}
