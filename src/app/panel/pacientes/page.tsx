"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ChevronRight, MessageCircle, Search, Sparkles, Users } from "lucide-react";
import { usePanel } from "@/components/panel-contexto";
import { Aviso, Cargando, EncabezadoPagina, Entrada, Tarjeta, Vacio } from "@/components/ui";
import { DIAS_AVISO_LIMPIEZA, esClinico, textoLimpieza, type FichaClinica } from "@/lib/clinico";
import { enlaceWhatsApp, fechaCorta, hoyClave, sumarDias, telefonoBonito } from "@/lib/fechas";
import { supabase } from "@/lib/supabase";

type Paciente = { id: string; nombre: string; telefono: string | null; email: string | null };

/** Pacientes del consultorio con su expediente de apoyo (solo personal clínico). */
export default function Pacientes() {
  const { taller, rol } = usePanel();
  const [pacientes, setPacientes] = useState<Paciente[] | null>(null);
  const [fichas, setFichas] = useState<Map<string, FichaClinica>>(new Map());
  const [busca, setBusca] = useState("");
  const permitido = esClinico(rol);

  useEffect(() => {
    if (!permitido) return;
    const sb = supabase();
    (async () => {
      const [{ data: ps }, { data: fs }] = await Promise.all([
        sb.from("clientes").select("id,nombre,telefono,email").eq("taller_id", taller.id).order("nombre").limit(2000),
        sb.from("pacientes_clinico").select("cliente_id,alertas,proxima_limpieza").eq("taller_id", taller.id),
      ]);
      setPacientes((ps ?? []) as Paciente[]);
      setFichas(new Map(((fs ?? []) as FichaClinica[]).map((f) => [f.cliente_id, f])));
    })();
  }, [taller.id, permitido]);

  const hoy = hoyClave(taller.zona_horaria);
  const limite = sumarDias(hoy, DIAS_AVISO_LIMPIEZA);
  const enlaceCitas = typeof window !== "undefined" ? `${window.location.origin}/${taller.slug}` : "";

  const porLimpieza = useMemo(
    () =>
      (pacientes ?? [])
        .map((p) => ({ p, f: fichas.get(p.id) }))
        .filter(({ f }) => f?.proxima_limpieza && f.proxima_limpieza <= limite)
        .sort((a, b) => a.f!.proxima_limpieza!.localeCompare(b.f!.proxima_limpieza!)),
    [pacientes, fichas, limite],
  );

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    const digitos = q.replace(/\D/g, "");
    return (pacientes ?? []).filter(
      (p) => !q || p.nombre.toLowerCase().includes(q) || (digitos.length >= 3 && (p.telefono ?? "").includes(digitos)),
    );
  }, [pacientes, busca]);

  if (!permitido)
    return (
      <Aviso tono="alerta">
        El expediente de apoyo de los pacientes solo lo ve el personal clínico del consultorio (dueño y profesionales).
      </Aviso>
    );
  if (!pacientes) return <Cargando />;

  return (
    <div>
      <EncabezadoPagina
        titulo="Pacientes"
        descripcion="Odontograma, plan de tratamiento, notas y alertas de cada paciente. Es un apoyo: no sustituye el expediente clínico (NOM-004-SSA3-2012)."
      />

      {porLimpieza.length > 0 && (
        <Tarjeta className="mb-6 p-4">
          <h2 className="mb-3 flex items-center gap-2 font-semibold">
            <Sparkles className="size-4 text-brand" /> Limpiezas por agendar
          </h2>
          <ul className="divide-y divide-line">
            {porLimpieza.map(({ p, f }) => {
              const vencida = f!.proxima_limpieza! < hoy;
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-3 py-2.5">
                  <Link href={`/panel/pacientes/${p.id}`} className="min-w-0 flex-1">
                    <p className="truncate font-medium">{p.nombre}</p>
                    <p className={vencida ? "text-sm text-rose-600" : "text-sm text-muted"}>
                      {vencida ? "Le tocaba el " : "Le toca el "}
                      {fechaCorta(f!.proxima_limpieza!)}
                    </p>
                  </Link>
                  {p.telefono && (
                    <a
                      href={enlaceWhatsApp(p.telefono, textoLimpieza(p.nombre, taller.nombre, enlaceCitas))}
                      target="_blank"
                      rel="noopener"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="size-4" /> Invitar por WhatsApp
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </Tarjeta>
      )}

      <div className="relative mb-4">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <Entrada value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nombre o teléfono" className="pl-9" />
      </div>

      {filtrados.length === 0 ? (
        <Vacio
          icono={<Users className="size-6" />}
          titulo={pacientes.length ? "Nadie coincide con la búsqueda" : "Aún no hay pacientes"}
          texto={pacientes.length ? undefined : "Los pacientes aparecen aquí cuando agendan o cuando registras una cita."}
        />
      ) : (
        <Tarjeta className="divide-y divide-line">
          {filtrados.map((p) => {
            const f = fichas.get(p.id);
            return (
              <Link key={p.id} href={`/panel/pacientes/${p.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-zinc-50">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{p.nombre}</p>
                  <p className="truncate text-sm text-muted">{telefonoBonito(p.telefono) || p.email || "Sin contacto"}</p>
                </div>
                {f?.alertas && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700">
                    <AlertTriangle className="size-3.5" /> Alerta
                  </span>
                )}
                <ChevronRight className="size-4 shrink-0 text-muted" />
              </Link>
            );
          })}
        </Tarjeta>
      )}
    </div>
  );
}
