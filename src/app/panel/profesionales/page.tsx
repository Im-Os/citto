"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarOff, Check, Pencil, Plus, Stethoscope, Trash2 } from "lucide-react";
import { usePanel } from "@/components/panel-contexto";
import { Aviso, Boton, Campo, Cargando, EncabezadoPagina, Entrada, Interruptor, Modal, Tarjeta, Vacio, cx, useAvisos } from "@/components/ui";
import { GIRO, nombreProfesional } from "@/giros";
import { aInstante, fechaCorta, hoyClave, mayus, sumarDias } from "@/lib/fechas";
import { mensajeError, supabase } from "@/lib/supabase";
import type { Categoria, Profesional, Servicio, Titulo } from "@/lib/tipos";

const COLORES = ["#1D5C68", "#A27B4F", "#2F5D50", "#24406B", "#5B3A5E", "#9A4A32", "#6B655C", "#1E2422"];

type Ausencia = { id: string; inicio: string; fin: string; motivo: string | null; profesional_id: string };

/**
 * Profesionales del consultorio (giro dental).
 * El título Dr. / Dra. se elige siempre a mano: nunca se deduce del nombre.
 */
export default function Profesionales() {
  const { taller, esDueno } = usePanel();
  const avisar = useAvisos();
  const [lista, setLista] = useState<Profesional[] | null>(null);
  const [asignaciones, setAsignaciones] = useState<{ profesional_id: string; servicio_id: string }[]>([]);
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [ausencias, setAusencias] = useState<Ausencia[]>([]);
  const [editando, setEditando] = useState<Profesional | "nuevo" | null>(null);

  const cargar = useCallback(async () => {
    const sb = supabase();
    const [p, ps, s, c, b] = await Promise.all([
      sb.from("profesionales").select("id,titulo,nombre,especialidad,color,activo,orden").eq("taller_id", taller.id).order("orden").order("nombre"),
      sb.from("profesional_servicios").select("profesional_id,servicio_id, profesionales!inner(taller_id)").eq("profesionales.taller_id", taller.id),
      sb.from("servicios").select("id,categoria_id,nombre,tipo,activo,orden,duracion_min").eq("taller_id", taller.id).eq("activo", true).order("orden"),
      sb.from("categorias_servicio").select("id,nombre,orden").eq("taller_id", taller.id).order("orden"),
      sb.from("bloqueos").select("id,inicio,fin,motivo,profesional_id").eq("taller_id", taller.id).not("profesional_id", "is", null).gte("fin", new Date().toISOString()).order("inicio"),
    ]);
    if (p.error) avisar(mensajeError(p.error), "error");
    setLista((p.data ?? []) as Profesional[]);
    setAsignaciones((ps.data ?? []).map((r) => ({ profesional_id: r.profesional_id as string, servicio_id: r.servicio_id as string })));
    setServicios((s.data ?? []) as Servicio[]);
    setCategorias((c.data ?? []) as Categoria[]);
    setAusencias((b.data ?? []) as Ausencia[]);
  }, [taller.id, avisar]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  if (!GIRO.funciones.profesionales) return <Vacio titulo="Esta sección no aplica" />;
  if (!lista) return <Cargando />;

  const activos = lista.filter((p) => p.activo).length;

  return (
    <div>
      <EncabezadoPagina
        titulo="Profesionales"
        descripcion={`${activos} ${activos === 1 ? "profesional atiende" : "profesionales atienden"} en tu página de citas.`}
        acciones={
          esDueno && (
            <Boton icono={<Plus className="size-4" />} onClick={() => setEditando("nuevo")}>
              Agregar profesional
            </Boton>
          )
        }
      />

      {lista.length === 0 ? (
        <Tarjeta className="p-2">
          <Vacio
            icono={<Stethoscope className="size-6" />}
            titulo="Aún no hay profesionales"
            texto="Agrega a los doctores y doctoras del consultorio. Sin al menos uno, tus pacientes no verán horarios disponibles."
            accion={
              esDueno && (
                <Boton icono={<Plus className="size-4" />} onClick={() => setEditando("nuevo")}>
                  Agregar profesional
                </Boton>
              )
            }
          />
        </Tarjeta>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {lista.map((p) => {
            const suyos = asignaciones.filter((a) => a.profesional_id === p.id).length;
            const fuera = ausencias.filter((a) => a.profesional_id === p.id);
            return (
              <Tarjeta key={p.id} className={cx("flex items-start gap-3 p-4", !p.activo && "opacity-60")}>
                <span className="grid size-11 shrink-0 place-items-center rounded-full text-base font-semibold text-white" style={{ background: p.color }}>
                  {p.nombre.charAt(0)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[16px] font-semibold leading-snug">{nombreProfesional(p)}</p>
                  <p className="text-sm text-muted">{p.especialidad || "Sin especialidad registrada"}</p>
                  <p className="mt-1.5 text-xs text-muted">
                    {suyos ? `Especialista en ${suyos} ${suyos === 1 ? "servicio" : "servicios"} · ` : ""}
                    {p.activo ? "Recibe citas" : "No recibe citas"}
                  </p>
                  {fuera.length > 0 && (
                    <p className="mt-1 flex items-center gap-1 text-xs font-medium text-amber-700">
                      <CalendarOff className="size-3.5" /> Ausente: {fuera.map((a) => mayus(fechaCorta(a.inicio.slice(0, 10)))).join(", ")}
                    </p>
                  )}
                </div>
                {esDueno && (
                  <button onClick={() => setEditando(p)} className="grid size-9 place-items-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700" aria-label={`Editar ${nombreProfesional(p)}`}>
                    <Pencil className="size-4" />
                  </button>
                )}
              </Tarjeta>
            );
          })}
        </div>
      )}

      <Tarjeta className="mt-6 p-4 text-sm text-muted">
        <span className="font-medium text-zinc-900">¿Cómo se asignan las citas?</span> Si marcas servicios en un profesional, solo él o ella los atiende (por
        ejemplo, ortodoncia). Los servicios sin especialista los puede atender cualquiera. Cuando el paciente elige “sin preferencia”, la cita va con quien
        tenga menos citas ese día.
      </Tarjeta>

      {editando && (
        <EditorProfesional
          profesional={editando === "nuevo" ? null : editando}
          servicios={servicios}
          categorias={categorias}
          asignados={editando === "nuevo" ? [] : asignaciones.filter((a) => a.profesional_id === editando.id).map((a) => a.servicio_id)}
          ausencias={editando === "nuevo" ? [] : ausencias.filter((a) => a.profesional_id === editando.id)}
          orden={lista.length + 1}
          onCerrar={() => setEditando(null)}
          onGuardado={() => {
            setEditando(null);
            cargar();
          }}
          onCambio={cargar}
        />
      )}
    </div>
  );
}

function EditorProfesional({
  profesional,
  servicios,
  categorias,
  asignados,
  ausencias,
  orden,
  onCerrar,
  onGuardado,
  onCambio,
}: {
  profesional: Profesional | null;
  servicios: Servicio[];
  categorias: Categoria[];
  asignados: string[];
  ausencias: Ausencia[];
  orden: number;
  onCerrar: () => void;
  onGuardado: () => void;
  onCambio: () => void;
}) {
  const { taller } = usePanel();
  const avisar = useAvisos();
  const tz = taller.zona_horaria;
  // Sin título preseleccionado: se elige a mano para cada profesional.
  const [titulo, setTitulo] = useState<Titulo | null>(profesional?.titulo ?? null);
  const [nombre, setNombre] = useState(profesional?.nombre ?? "");
  const [especialidad, setEspecialidad] = useState(profesional?.especialidad ?? "");
  const [color, setColor] = useState(profesional?.color ?? COLORES[(orden - 1) % COLORES.length]);
  const [activo, setActivo] = useState(profesional?.activo ?? true);
  const [marcados, setMarcados] = useState<string[]>(asignados);
  const [aus, setAus] = useState({ desde: hoyClave(tz), hasta: hoyClave(tz), motivo: "" });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const grupos = useMemo(
    () =>
      [...categorias, { id: "", nombre: "Otros", orden: 999 }]
        .map((c) => ({ ...c, lista: servicios.filter((s) => (s.categoria_id ?? "") === c.id) }))
        .filter((g) => g.lista.length),
    [categorias, servicios],
  );

  async function guardar() {
    setError(null);
    if (!titulo) return setError("Elige el título: Dr. o Dra.");
    const limpio = nombre.trim().replace(/^(dra?\.?\s+)/i, "");
    if (limpio.length < 2) return setError("Escribe el nombre completo (sin el título).");
    setGuardando(true);
    const sb = supabase();
    const datos = { titulo, nombre: limpio, especialidad: especialidad.trim() || null, color, activo };
    let id = profesional?.id;
    if (id) {
      const { error } = await sb.from("profesionales").update(datos).eq("id", id);
      if (error) {
        setGuardando(false);
        return setError(mensajeError(error));
      }
    } else {
      const { data, error } = await sb.from("profesionales").insert({ ...datos, taller_id: taller.id, orden }).select("id").single();
      if (error || !data) {
        setGuardando(false);
        return setError(mensajeError(error));
      }
      id = data.id as string;
    }
    // Servicios: se reemplaza la lista completa.
    const quitar = asignados.filter((s) => !marcados.includes(s));
    const poner = marcados.filter((s) => !asignados.includes(s));
    if (quitar.length) await sb.from("profesional_servicios").delete().eq("profesional_id", id).in("servicio_id", quitar);
    if (poner.length) {
      const { error } = await sb.from("profesional_servicios").insert(poner.map((servicio_id) => ({ profesional_id: id, servicio_id })));
      if (error) {
        setGuardando(false);
        return setError(mensajeError(error));
      }
    }
    setGuardando(false);
    avisar(profesional ? "Cambios guardados" : `${titulo} ${limpio} agregado${titulo === "Dra." ? "a" : ""}`);
    onGuardado();
  }

  async function eliminar() {
    if (!profesional) return;
    if (!confirm(`¿Eliminar a ${nombreProfesional(profesional)}? Sus citas pasadas se conservan sin profesional. Si solo dejará de atender, mejor desactívalo.`)) return;
    const { error } = await supabase().from("profesionales").delete().eq("id", profesional.id);
    if (error) return setError(mensajeError(error));
    avisar("Profesional eliminado");
    onGuardado();
  }

  async function agregarAusencia() {
    if (!profesional) return;
    if (aus.hasta < aus.desde) return setError("La fecha final debe ser igual o posterior a la inicial.");
    const { error } = await supabase()
      .from("bloqueos")
      .insert({
        taller_id: taller.id,
        profesional_id: profesional.id,
        inicio: aInstante(aus.desde, "00:00", tz),
        fin: aInstante(sumarDias(aus.hasta, 1), "00:00", tz),
        motivo: aus.motivo.trim() || null,
      });
    if (error) return setError(mensajeError(error));
    avisar("Ausencia registrada: no se ofrecerán sus horarios esos días");
    onCambio();
  }

  async function quitarAusencia(a: Ausencia) {
    const { error } = await supabase().from("bloqueos").delete().eq("id", a.id);
    if (error) return setError(mensajeError(error));
    onCambio();
  }

  return (
    <Modal
      abierto
      onCerrar={onCerrar}
      titulo={profesional ? `Editar a ${nombreProfesional(profesional)}` : "Agregar profesional"}
      ancho="max-w-xl"
      pie={
        <>
          {profesional && (
            <Boton variante="peligro" icono={<Trash2 className="size-4" />} onClick={eliminar} className="mr-auto">
              Eliminar
            </Boton>
          )}
          <Boton variante="secundario" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton onClick={guardar} cargando={guardando} icono={<Check className="size-4" />}>
            Guardar
          </Boton>
        </>
      }
    >
      <div className="space-y-5">
        <div>
          <p className="mb-2 text-[13px] font-medium text-zinc-700">Título</p>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Título">
            {(["Dr.", "Dra."] as Titulo[]).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={titulo === t}
                onClick={() => setTitulo(t)}
                className={cx(
                  "h-11 rounded-xl text-[15px] font-semibold ring-1 transition",
                  titulo === t ? "bg-brand text-brand-ink ring-brand" : "bg-white text-zinc-700 ring-line hover:ring-zinc-300",
                )}
              >
                {t === "Dr." ? "Dr. (doctor)" : "Dra. (doctora)"}
              </button>
            ))}
          </div>
        </div>
        <Campo etiqueta="Nombre completo" ayuda="Sin el título; se agrega solo. Ej.: Ana Torres">
          <Entrada value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre y apellido" />
        </Campo>
        {titulo && nombre.trim().length > 1 && (
          <p className="-mt-2 text-sm text-muted">
            Así lo verán tus pacientes: <span className="font-semibold text-zinc-900">{titulo} {nombre.trim().replace(/^(dra?\.?\s+)/i, "")}</span>
          </p>
        )}
        <Campo etiqueta="Especialidad (opcional)">
          <Entrada value={especialidad} onChange={(e) => setEspecialidad(e.target.value)} placeholder="Ortodoncia, endodoncia, odontología general…" />
        </Campo>
        <div>
          <p className="mb-2 text-[13px] font-medium text-zinc-700">Color en la agenda</p>
          <div className="flex flex-wrap gap-2">
            {COLORES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Color ${c}`}
                aria-pressed={color === c}
                className={cx("grid size-9 place-items-center rounded-full ring-2 ring-offset-2 transition", color === c ? "ring-zinc-900" : "ring-transparent")}
                style={{ background: c }}
              >
                {color === c && <Check className="size-4 text-white" />}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-xl bg-zinc-50 p-3.5">
          <div>
            <p className="text-[15px] font-medium">Recibe citas</p>
            <p className="text-sm text-muted">Desactívalo si deja de atender; sus citas pasadas se conservan.</p>
          </div>
          <Interruptor activo={activo} onCambio={setActivo} etiqueta="Recibe citas" />
        </div>

        <div>
          <p className="text-[13px] font-medium text-zinc-700">Servicios de especialidad</p>
          <p className="mb-2 text-sm text-muted">Marca solo lo que únicamente este profesional atiende. Lo que nadie tenga marcado lo atiende cualquiera.</p>
          <div className="max-h-64 space-y-3 overflow-y-auto rounded-xl p-3 ring-1 ring-line">
            {grupos.map((g) => (
              <div key={g.id || "otros"}>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{g.nombre}</p>
                {g.lista.map((s) => (
                  <label key={s.id} className="flex cursor-pointer items-center gap-2.5 py-1 text-[14px]">
                    <input
                      type="checkbox"
                      checked={marcados.includes(s.id)}
                      onChange={(e) => setMarcados((m) => (e.target.checked ? [...m, s.id] : m.filter((x) => x !== s.id)))}
                      className="size-4 accent-[var(--brand)]"
                    />
                    {s.nombre}
                  </label>
                ))}
              </div>
            ))}
          </div>
        </div>

        {profesional && (
          <div>
            <p className="text-[13px] font-medium text-zinc-700">Ausencias (vacaciones, congresos…)</p>
            <p className="mb-2 text-sm text-muted">Esos días no se ofrecen sus horarios.</p>
            {ausencias.length > 0 && (
              <ul className="mb-3 divide-y divide-line rounded-xl ring-1 ring-line">
                {ausencias.map((a) => (
                  <li key={a.id} className="flex items-center gap-2 px-3 py-2 text-sm">
                    <CalendarOff className="size-4 text-amber-600" />
                    <span className="flex-1">
                      {mayus(fechaCorta(a.inicio.slice(0, 10)))}
                      {a.motivo && <span className="text-muted"> · {a.motivo}</span>}
                    </span>
                    <button onClick={() => quitarAusencia(a)} className="text-xs font-medium text-rose-600 hover:underline">
                      Quitar
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="grid gap-2 sm:grid-cols-[1fr_1fr_1.4fr_auto]">
              <Entrada type="date" value={aus.desde} min={hoyClave(tz)} onChange={(e) => setAus({ ...aus, desde: e.target.value })} aria-label="Desde" />
              <Entrada type="date" value={aus.hasta} min={aus.desde} onChange={(e) => setAus({ ...aus, hasta: e.target.value })} aria-label="Hasta" />
              <Entrada value={aus.motivo} onChange={(e) => setAus({ ...aus, motivo: e.target.value })} placeholder="Motivo (opcional)" />
              <Boton variante="secundario" onClick={agregarAusencia}>
                Agregar
              </Boton>
            </div>
          </div>
        )}

        {error && <Aviso tono="error">{error}</Aviso>}
      </div>
    </Modal>
  );
}
