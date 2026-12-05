"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowLeft, Check, DoorOpen } from "lucide-react";
import { usePanel } from "@/components/panel-contexto";
import { Area, Aviso, Boton, Campo, Entrada, Interruptor, Selector, Tarjeta, cx, useAvisos } from "@/components/ui";
import { aInstante, fechaLarga, hora, hora24, hoyClave, relativoDia, sumarDias } from "@/lib/fechas";
import { mensajeError, supabase } from "@/lib/supabase";
import { avisarCliente } from "@/lib/avisos";
import { duracionTexto, nombreProfesional } from "@/giros";
import type { Categoria, Profesional, Servicio, Slot } from "@/lib/tipos";
import { Odontograma } from "@/components/odontograma";
import { useOdontogramaBorrador, useOdontogramaPaciente } from "@/components/odontograma-datos";
import { esClinico } from "@/lib/clinico";

/** Cita capturada por el consultorio (teléfono, mostrador o paciente que llega sin cita). */
export function NuevaCitaDental() {
  const { taller, rol, usuario } = usePanel();
  const clinico = esClinico(rol);
  const tz = taller.zona_horaria;
  const router = useRouter();
  const avisar = useAvisos();
  const hoy = hoyClave(tz);

  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [profesionales, setProfesionales] = useState<Profesional[]>([]);
  const [asignaciones, setAsignaciones] = useState<{ profesional_id: string; servicio_id: string }[]>([]);
  const [servicioId, setServicioId] = useState("");
  const [profesionalId, setProfesionalId] = useState("");
  const [ahora, setAhora] = useState(false);
  const [dia, setDia] = useState(hoy);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [horaSel, setHoraSel] = useState("");
  const [otraHora, setOtraHora] = useState(false);

  const [telefono, setTelefono] = useState("");
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [registrado, setRegistrado] = useState(false);
  const [clienteId, setClienteId] = useState<string | null>(null);
  const [alertas, setAlertas] = useState<string | null>(null);
  const [primeraVez, setPrimeraVez] = useState(false);
  const [notas, setNotas] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const d = new URLSearchParams(window.location.search).get("dia");
    if (d && d >= hoy) setDia(d);
  }, [hoy]);

  useEffect(() => {
    const sb = supabase();
    Promise.all([
      sb.from("categorias_servicio").select("id,nombre,orden").eq("taller_id", taller.id).order("orden"),
      sb.from("servicios").select("id,categoria_id,nombre,tipo,activo,orden,duracion_min").eq("taller_id", taller.id).eq("activo", true).order("orden"),
      sb.from("profesionales").select("id,titulo,nombre,especialidad,color,activo,orden").eq("taller_id", taller.id).eq("activo", true).order("orden"),
      sb.from("profesional_servicios").select("profesional_id,servicio_id, profesionales!inner(taller_id)").eq("profesionales.taller_id", taller.id),
    ]).then(([c, s, p, ps]) => {
      setCategorias((c.data ?? []) as Categoria[]);
      setServicios((s.data ?? []) as Servicio[]);
      setProfesionales((p.data ?? []) as Profesional[]);
      setAsignaciones((ps.data ?? []).map((r) => ({ profesional_id: r.profesional_id as string, servicio_id: r.servicio_id as string })));
    });
  }, [taller.id]);

  const servicio = servicios.find((s) => s.id === servicioId) ?? null;

  const elegibles = useMemo(() => {
    if (!servicioId) return profesionales;
    const ids = asignaciones.filter((a) => a.servicio_id === servicioId).map((a) => a.profesional_id);
    return ids.length ? profesionales.filter((p) => ids.includes(p.id)) : profesionales;
  }, [servicioId, profesionales, asignaciones]);

  useEffect(() => {
    if (profesionalId && !elegibles.some((p) => p.id === profesionalId)) setProfesionalId("");
  }, [elegibles, profesionalId]);

  useEffect(() => {
    if (!servicioId || ahora) return setSlots(null);
    setSlots(null);
    supabase()
      .rpc("horarios_disponibles", { p_slug: taller.slug, p_servicio_id: servicioId, p_desde: dia, p_hasta: dia, p_profesional_id: profesionalId || null })
      .then(({ data }) => setSlots((data ?? []) as Slot[]));
  }, [servicioId, profesionalId, dia, ahora, taller.slug]);

  // Busca al paciente por teléfono para no capturar dos veces.
  useEffect(() => {
    const tel = telefono.replace(/\D/g, "");
    if (tel.length !== 10) {
      setClienteId(null);
      return setRegistrado(false);
    }
    supabase()
      .from("clientes")
      .select("id,nombre,email")
      .eq("taller_id", taller.id)
      .eq("telefono", tel)
      .maybeSingle()
      .then(({ data }) => {
        setRegistrado(!!data);
        setClienteId((data?.id as string | undefined) ?? null);
        if (data) {
          setNombre((n) => n || (data.nombre as string));
          setEmail((e) => e || (data.email as string | null) || "");
        } else setPrimeraVez(true);
      });
  }, [telefono, taller.id]);

  // Odontograma de la cita (solo personal clínico): lo que ya tiene el paciente + lo que se marque ahora.
  const previo = useOdontogramaPaciente({ tallerId: taller.id, clienteId: clinico ? clienteId : null, usuarioId: usuario.id });
  const odonto = useOdontogramaBorrador(previo.hallazgos, usuario.id);
  useEffect(() => {
    if (!clinico || !clienteId) return setAlertas(null);
    supabase()
      .from("pacientes_clinico")
      .select("alertas")
      .eq("cliente_id", clienteId)
      .maybeSingle()
      .then(({ data }) => setAlertas(data?.alertas ?? null));
  }, [clinico, clienteId]);

  const porCategoria = useMemo(
    () =>
      [...categorias, { id: "", nombre: "Otros", orden: 999 }]
        .map((c) => ({ ...c, servicios: servicios.filter((s) => (s.categoria_id ?? "") === c.id) }))
        .filter((c) => c.servicios.length),
    [categorias, servicios],
  );

  const enDisponibilidad = slots?.some((s) => hora24(s.inicio, tz) === horaSel);

  async function guardar() {
    setError(null);
    if (!servicioId) return setError("Elige el servicio.");
    if (!ahora && !horaSel) return setError("Elige la hora de la cita.");
    if (telefono.replace(/\D/g, "").length !== 10) return setError("El teléfono debe tener 10 dígitos.");
    if (!nombre.trim()) return setError("Escribe el nombre del paciente.");
    const inicio = ahora ? new Date().toISOString() : aInstante(dia, horaSel, tz);
    setGuardando(true);
    const sb = supabase();
    const { data, error } = await sb.rpc("crear_cita_consultorio", {
      p_taller_id: taller.id,
      p_servicio_id: servicioId,
      p_profesional_id: profesionalId || null,
      p_inicio: inicio,
      p_nombre: nombre,
      p_telefono: telefono,
      p_email: email || null,
      p_primera_vez: primeraVez,
      p_notas: notas || null,
    });
    if (error) {
      setGuardando(false);
      return setError(mensajeError(error));
    }
    const citaId = data as string;
    const { data: creada } = await sb.from("citas").select("token_cliente,cliente_id").eq("id", citaId).maybeSingle();
    if (ahora) await sb.rpc("registrar_llegada", { p_cita_id: citaId });
    else avisarCliente(creada?.token_cliente);
    // Las marcas del odontograma se guardan en el expediente del paciente, ligadas a esta cita.
    const errorOdonto = clinico && creada?.cliente_id ? await odonto.guardar(taller.id, creada.cliente_id as string, citaId) : null;
    setGuardando(false);
    if (errorOdonto) avisar(`La cita se guardó, pero no el odontograma: ${errorOdonto}`, "error");
    else avisar(ahora ? "Llegada registrada" : "Cita agendada");
    router.push("/panel");
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/panel" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-zinc-900">
        <ArrowLeft className="size-4" /> Agenda
      </Link>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight sm:text-[28px]">Nueva cita</h1>

      <div className="space-y-5">
        <Tarjeta className="flex items-center gap-4 p-4">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
            <DoorOpen className="size-5" />
          </div>
          <div className="flex-1">
            <p className="font-medium">El paciente ya está aquí</p>
            <p className="text-sm text-muted">Llegó sin cita: se registra ahora con su llegada.</p>
          </div>
          <Interruptor activo={ahora} onCambio={setAhora} etiqueta="Llegó sin cita" />
        </Tarjeta>

        <Tarjeta className="space-y-5 p-5">
          <h2 className="font-semibold">Tratamiento{!ahora && " y horario"}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Servicio">
              <Selector value={servicioId} onChange={(e) => setServicioId(e.target.value)}>
                <option value="">Elige un servicio…</option>
                {porCategoria.map((c) => (
                  <optgroup key={c.id || "otros"} label={c.nombre}>
                    {c.servicios.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nombre} · {duracionTexto(s.duracion_min)}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </Selector>
            </Campo>
            <Campo etiqueta="Profesional">
              <Selector value={profesionalId} onChange={(e) => setProfesionalId(e.target.value)}>
                <option value="">{elegibles.length > 1 ? "Sin preferencia (el más libre)" : "Asignar automáticamente"}</option>
                {elegibles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {nombreProfesional(p)}
                    {p.especialidad ? ` · ${p.especialidad}` : ""}
                  </option>
                ))}
              </Selector>
            </Campo>
          </div>
          {profesionales.length === 0 && (
            <Aviso tono="alerta">
              Aún no hay profesionales. <Link href="/panel/profesionales" className="font-medium underline">Agrégalos aquí</Link> para que la agenda calcule horarios.
            </Aviso>
          )}

          {!ahora && (
            <>
              <Campo etiqueta="Día">
                <Entrada type="date" min={hoy} max={sumarDias(hoy, 365)} value={dia} onChange={(e) => e.target.value && setDia(e.target.value)} />
              </Campo>
              <div>
                <p className="mb-2 text-[13px] font-medium text-zinc-700">
                  Hora <span className="font-normal text-muted">· {relativoDia(dia, tz) ?? fechaLarga(dia)}</span>
                  {servicio?.duracion_min ? <span className="font-normal text-muted"> · dura {duracionTexto(servicio.duracion_min)}</span> : null}
                </p>
                {!servicioId ? (
                  <p className="text-sm text-muted">Elige primero el servicio para ver los horarios libres.</p>
                ) : slots === null ? (
                  <p className="text-sm text-muted">Buscando horarios…</p>
                ) : (
                  <>
                    {slots.length === 0 && <Aviso tono="alerta">No hay horarios libres este día. Puedes agendar en otra hora bajo tu criterio.</Aviso>}
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                      {slots.map((s) => {
                        const h = hora24(s.inicio, tz);
                        return (
                          <button
                            key={s.inicio}
                            onClick={() => {
                              setHoraSel(h);
                              setOtraHora(false);
                            }}
                            className={cx(
                              "h-11 rounded-xl text-sm font-medium tabular-nums ring-1 transition",
                              horaSel === h && !otraHora ? "bg-brand text-brand-ink ring-brand" : "bg-white ring-line hover:ring-zinc-400",
                            )}
                          >
                            {hora(s.inicio, tz)}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <button onClick={() => setOtraHora(true)} className={cx("text-sm", otraHora ? "font-medium text-zinc-900" : "text-muted hover:text-zinc-900")}>
                        Otra hora…
                      </button>
                      {otraHora && (
                        <input
                          type="time"
                          step={300}
                          value={horaSel}
                          onChange={(e) => setHoraSel(e.target.value)}
                          className="h-10 rounded-lg bg-white px-2 tabular-nums ring-1 ring-line outline-none focus:ring-2 focus:ring-brand"
                        />
                      )}
                    </div>
                    {otraHora && horaSel && !enDisponibilidad && (
                      <Aviso tono="alerta" className="mt-3">
                        En esa hora no hay profesional o sillón libre según la agenda. Se agendará de todos modos.
                      </Aviso>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </Tarjeta>

        <Tarjeta className="space-y-4 p-5">
          <h2 className="font-semibold">Paciente</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Teléfono (WhatsApp)" ayuda={registrado ? "Paciente registrado ✓" : "10 dígitos"}>
              <Entrada inputMode="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="443 123 4567" />
            </Campo>
            <Campo etiqueta="Nombre">
              <Entrada value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre y apellido" />
            </Campo>
            <Campo etiqueta="Correo (opcional)" className="sm:col-span-2">
              <Entrada type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Campo>
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 text-[15px]">
            <input type="checkbox" checked={primeraVez} onChange={(e) => setPrimeraVez(e.target.checked)} className="size-4 accent-[var(--brand)]" />
            Es su primera visita
          </label>
          <Campo etiqueta="Motivo / notas">
            <Area value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Molestia, tratamiento en curso, indicaciones…" />
          </Campo>
        </Tarjeta>

        {clinico && (
          <Tarjeta className="space-y-4 p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-semibold">Odontograma</h2>
              <p className="text-xs text-muted">
                {odonto.borradores.length
                  ? `${odonto.borradores.length} ${odonto.borradores.length === 1 ? "marca nueva" : "marcas nuevas"} · se guardan al ${ahora ? "registrar" : "agendar"}`
                  : "Opcional · se guarda en el expediente del paciente"}
              </p>
            </div>
            {alertas && (
              <div className="flex gap-2 rounded-2xl bg-rose-50 p-3 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <p>
                  <strong>Alerta:</strong> {alertas}
                </p>
              </div>
            )}
            {registrado && previo.hallazgos.length > 0 && (
              <p className="text-sm text-muted">Ya ves lo que el paciente tiene marcado de visitas anteriores; agrega lo nuevo.</p>
            )}
            <Odontograma hallazgos={odonto.hallazgos} resaltar={(h) => h.id.startsWith("borrador-")} {...odonto.acciones} />
          </Tarjeta>
        )}

        {error && <Aviso tono="error">{error}</Aviso>}
        <div className="flex justify-end gap-2">
          <Link href="/panel" className="inline-flex h-12 items-center rounded-xl px-5 text-[15px] font-medium text-zinc-700 hover:bg-zinc-100">
            Cancelar
          </Link>
          <Boton tam="lg" onClick={guardar} cargando={guardando} icono={<Check className="size-4" />}>
            {ahora ? "Registrar llegada" : "Agendar cita"}
          </Boton>
        </div>
      </div>
    </div>
  );
}
