"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { AccionesOdontograma } from "@/components/odontograma";
import type { Hallazgo, NuevoHallazgo } from "@/lib/odontograma";
import { mensajeError, supabase } from "@/lib/supabase";

const CAMPOS = "id,diente,condicion,caras,nota,cita_id,creado_por,creado_en";
const UN_DIA = 24 * 3600e3;

/**
 * Odontograma de un paciente guardado en su expediente. Con citaId, cada marca queda ligada a esa cita
 * (como los testigos de Citto Auto). Una marca propia se puede quitar el mismo día.
 */
export function useOdontogramaPaciente({ tallerId, clienteId, citaId, usuarioId }: { tallerId: string; clienteId: string | null; citaId?: string | null; usuarioId: string }) {
  const [hallazgos, setHallazgos] = useState<Hallazgo[]>([]);
  const [cargado, setCargado] = useState(false);
  const [ahora] = useState(() => Date.now());

  const cargar = useCallback(async () => {
    if (!clienteId) {
      setHallazgos([]);
      setCargado(true);
      return;
    }
    const { data } = await supabase().from("odontograma").select(CAMPOS).eq("cliente_id", clienteId).order("creado_en");
    setHallazgos((data ?? []) as Hallazgo[]);
    setCargado(true);
  }, [clienteId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const acciones: AccionesOdontograma = useMemo(
    () => ({
      registrar: async (h: NuevoHallazgo) => {
        if (!clienteId) return "Falta el paciente.";
        const { data, error } = await supabase()
          .from("odontograma")
          .insert({ taller_id: tallerId, cliente_id: clienteId, cita_id: citaId ?? null, ...h })
          .select(CAMPOS)
          .single();
        if (error) return mensajeError(error);
        setHallazgos((l) => [...l, data as Hallazgo]);
        return null;
      },
      borrar: async (h: Hallazgo) => {
        const { error } = await supabase().from("odontograma").delete().eq("id", h.id);
        if (error) return mensajeError(error);
        setHallazgos((l) => l.filter((x) => x.id !== h.id));
        return null;
      },
      puedeBorrar: (h: Hallazgo) => h.creado_por === usuarioId && ahora - new Date(h.creado_en).getTime() < UN_DIA,
    }),
    [tallerId, clienteId, citaId, usuarioId, ahora],
  );

  return { hallazgos, cargado, acciones, recargar: cargar };
}

/** Marcas hechas al capturar una cita nueva: se guardan en el expediente cuando la cita ya existe. */
export function useOdontogramaBorrador(previos: Hallazgo[], usuarioId: string) {
  const [borradores, setBorradores] = useState<Hallazgo[]>([]);
  const hallazgos = useMemo(() => [...previos, ...borradores], [previos, borradores]);
  const acciones: AccionesOdontograma = useMemo(
    () => ({
      registrar: async (h: NuevoHallazgo) => {
        setBorradores((l) => [...l, { ...h, id: `borrador-${l.length}-${h.diente}-${Math.random()}`, cita_id: null, creado_por: usuarioId, creado_en: new Date().toISOString() }]);
        return null;
      },
      borrar: async (h: Hallazgo) => {
        setBorradores((l) => l.filter((x) => x.id !== h.id));
        return null;
      },
      puedeBorrar: (h: Hallazgo) => h.id.startsWith("borrador-"),
    }),
    [usuarioId],
  );

  /** Guarda las marcas en el expediente, ligadas a la cita recién creada. */
  async function guardar(tallerId: string, clienteId: string, citaId: string) {
    if (!borradores.length) return null;
    const filas = [...borradores]
      .sort((a, b) => a.creado_en.localeCompare(b.creado_en))
      .map((b) => ({ taller_id: tallerId, cliente_id: clienteId, cita_id: citaId, diente: b.diente, condicion: b.condicion, caras: b.caras, nota: b.nota }));
    // Una por una, para que cada marca conserve su orden (el estado del diente depende de él).
    for (const f of filas) {
      const { error } = await supabase().from("odontograma").insert(f);
      if (error) return mensajeError(error);
    }
    return null;
  }

  return { hallazgos, borradores, acciones, guardar };
}
