"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowLeft, CalendarDays, ClipboardList, MessageCircle, NotebookPen, Plus, Sparkles, Trash2 } from "lucide-react";
import { usePanel } from "@/components/panel-contexto";
import { Odontograma } from "@/components/odontograma";
import { Area, Aviso, Boton, Campo, Cargando, Entrada, Selector, Tarjeta, cx, useAvisos } from "@/components/ui";
import { nombreProfesional } from "@/giros";
import {
  ESTADOS_TRATAMIENTO,
  MESES_LIMPIEZA,
  esClinico,
  textoLimpieza,
  type FichaClinica,
  type NotaClinica,
  type Tratamiento,
} from "@/lib/clinico";
import { ESTADO_CITA } from "@/lib/estados";
import { diaClave, enlaceWhatsApp, fechaCorta, hoyClave, hora, telefonoBonito } from "@/lib/fechas";
import type { Hallazgo } from "@/lib/odontograma";
import { mensajeError, supabase } from "@/lib/supabase";
import type { EstadoCita } from "@/lib/tipos";

type Paciente = { id: string; nombre: string; telefono: string | null; email: string | null };
type CitaPaciente = {
  id: string;
  inicio: string;
  estado: EstadoCita;
  servicio: { nombre: string } | null;
  profesional: { titulo: string; nombre: string } | null;
};

const pesosMx = (n: number) => `$${n.toLocaleString("es-MX", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

/** Expediente de apoyo de un paciente: alertas, limpieza, odontograma, plan de tratamiento y notas. */
export default function ExpedientePaciente() {
  const { id } = useParams<{ id: string }>();
  const { taller, rol, usuario } = usePanel();
  const avisar = useAvisos();
  const [paciente, setPaciente] = useState<Paciente | null | undefined>(undefined);
  const [ficha, setFicha] = useState<FichaClinica | null>(null);
  const [hallazgos, setHallazgos] = useState<Hallazgo[]>([]);
  const [plan, setPlan] = useState<Tratamiento[]>([]);
  const [notas, setNotas] = useState<NotaClinica[]>([]);
  const [citas, setCitas] = useState<CitaPaciente[]>([]);
  const permitido = esClinico(rol);

  const cargar = useCallback(async () => {
    const sb = supabase();
    const [p, f, o, t, n, c] = await Promise.all([
      sb.from("clientes").select("id,nombre,telefono,email").eq("id", id).eq("taller_id", taller.id).maybeSingle(),
      sb.from("pacientes_clinico").select("cliente_id,alertas,proxima_limpieza").eq("cliente_id", id).maybeSingle(),
      sb.from("odontograma").select("id,diente,condicion,caras,nota,cita_id,creado_por,creado_en").eq("cliente_id", id).order("creado_en"),
      sb.from("tratamientos_plan").select("id,diente,tratamiento,estado,costo,nota,orden,creado_en,hecho_en").eq("cliente_id", id).order("orden").order("creado_en"),
      sb.from("notas_clinicas").select("id,cita_id,texto,autor,autor_nombre,creado_en").eq("cliente_id", id).order("creado_en", { ascending: false }),
      sb
        .from("citas")
        .select("id,inicio,estado,servicio:servicios(nombre),profesional:profesionales(titulo,nombre)")
        .eq("cliente_id", id)
        .order("inicio", { ascending: false })
        .limit(50),
    ]);
    setPaciente((p.data as Paciente | null) ?? null);
    setFicha((f.data as FichaClinica | null) ?? null);
    setHallazgos((o.data ?? []) as Hallazgo[]);
    setPlan((t.data ?? []) as Tratamiento[]);
    setNotas((n.data ?? []) as NotaClinica[]);
    setCitas((c.data ?? []) as unknown as CitaPaciente[]);
  }, [id, taller.id]);

  useEffect(() => {
    if (permitido) cargar();
  }, [cargar, permitido]);

  if (!permitido)
    return <Aviso tono="alerta">El expediente de apoyo solo lo ve el personal clínico del consultorio (dueño y profesionales).</Aviso>;
  if (paciente === undefined) return <Cargando />;
  if (!paciente) return <Aviso tono="error">No encontramos a este paciente en el consultorio.</Aviso>;

  async function guardarFicha(cambios: Partial<Pick<FichaClinica, "alertas" | "proxima_limpieza">>, mensaje: string) {
    const { data, error } = await supabase()
      .from("pacientes_clinico")
      .upsert(
        {
          cliente_id: paciente!.id,
          taller_id: taller.id,
          alertas: ficha?.alertas ?? null,
          proxima_limpieza: ficha?.proxima_limpieza ?? null,
          ...cambios,
          actualizado_en: new Date().toISOString(),
          actualizado_por: usuario.id,
        },
        { onConflict: "cliente_id" },
      )
      .select("cliente_id,alertas,proxima_limpieza")
      .single();
    if (error) return avisar(mensajeError(error), "error");
    setFicha(data as FichaClinica);
    avisar(mensaje);
  }

  const enlaceCitas = typeof window !== "undefined" ? `${window.location.origin}/${taller.slug}` : "";

  return (
    <div className="space-y-6">
      <div>
        <Link href="/panel/pacientes" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-zinc-900">
          <ArrowLeft className="size-4" /> Pacientes
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{paciente.nombre}</h1>
            <p className="text-sm text-muted">
              {[telefonoBonito(paciente.telefono), paciente.email].filter(Boolean).join(" · ") || "Sin datos de contacto"}
            </p>
          </div>
          {paciente.telefono && (
            <a
              href={enlaceWhatsApp(paciente.telefono)}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            >
              <MessageCircle className="size-4" /> WhatsApp
            </a>
          )}
        </div>
        <p className="mt-2 text-xs text-muted">
          Expediente de apoyo: no sustituye el expediente clínico que exige la NOM-004-SSA3-2012. Solo lo ven el dueño y los profesionales.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Alertas ficha={ficha} onGuardar={(alertas) => guardarFicha({ alertas }, "Alertas guardadas")} />
        <Limpieza
          ficha={ficha}
          hoy={hoyClave(taller.zona_horaria)}
          onGuardar={(proxima_limpieza) => guardarFicha({ proxima_limpieza }, proxima_limpieza ? "Próxima limpieza guardada" : "Recordatorio quitado")}
          whatsapp={paciente.telefono ? enlaceWhatsApp(paciente.telefono, textoLimpieza(paciente.nombre, taller.nombre, enlaceCitas)) : null}
        />
      </div>

      <Tarjeta className="p-4 sm:p-5">
        <h2 className="mb-3 flex items-center gap-2 font-semibold">
          <span className="text-lg">🦷</span> Odontograma
        </h2>
        <Odontograma tallerId={taller.id} clienteId={paciente.id} hallazgos={hallazgos} usuarioId={usuario.id} onCambio={cargar} />
      </Tarjeta>

      <PlanTratamiento tallerId={taller.id} clienteId={paciente.id} plan={plan} onCambio={cargar} />

      <Notas
        tallerId={taller.id}
        clienteId={paciente.id}
        notas={notas}
        citas={citas}
        zona={taller.zona_horaria}
        usuarioId={usuario.id}
        autorNombre={(usuario.user_metadata?.nombre as string | undefined) || usuario.email || null}
        onCambio={cargar}
      />

      <Tarjeta className="p-4 sm:p-5">
        <h2 className="mb-3 flex items-center gap-2 font-semibold">
          <CalendarDays className="size-4 text-brand" /> Citas
        </h2>
        {citas.length ? (
          <ul className="divide-y divide-line">
            {citas.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm">
                <span className="w-36 shrink-0 font-medium">
                  {fechaCorta(diaClave(c.inicio, taller.zona_horaria))} · {hora(c.inicio, taller.zona_horaria)}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  {c.servicio?.nombre ?? "Cita"}
                  {c.profesional && <span className="text-muted"> · {nombreProfesional(c.profesional)}</span>}
                </span>
                <span className={cx("rounded-full px-2 py-0.5 text-xs ring-1 ring-inset", ESTADO_CITA[c.estado].clase)}>{ESTADO_CITA[c.estado].etiqueta}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Sin citas registradas.</p>
        )}
      </Tarjeta>
    </div>
  );
}

function Alertas({ ficha, onGuardar }: { ficha: FichaClinica | null; onGuardar: (alertas: string | null) => Promise<void> }) {
  const [texto, setTexto] = useState(ficha?.alertas ?? "");
  const [guardando, setGuardando] = useState(false);
  useEffect(() => setTexto(ficha?.alertas ?? ""), [ficha?.alertas]);
  const cambio = texto.trim() !== (ficha?.alertas ?? "");
  return (
    <Tarjeta className={cx("p-4 sm:p-5", ficha?.alertas && "ring-rose-200")}>
      <h2 className="mb-1 flex items-center gap-2 font-semibold">
        <AlertTriangle className={cx("size-4", ficha?.alertas ? "text-rose-600" : "text-muted")} /> Alertas del paciente
      </h2>
      <p className="mb-3 text-sm text-muted">Alergias, medicamentos o condiciones a tomar en cuenta. Se muestran al abrir cada cita.</p>
      <Area value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={500} placeholder="Ej. alergia a la penicilina; toma anticoagulantes" />
      <div className="mt-2 flex justify-end">
        <Boton
          tam="sm"
          disabled={!cambio}
          cargando={guardando}
          onClick={async () => {
            setGuardando(true);
            await onGuardar(texto.trim() || null);
            setGuardando(false);
          }}
        >
          Guardar alertas
        </Boton>
      </div>
    </Tarjeta>
  );
}

function Limpieza({
  ficha,
  hoy,
  onGuardar,
  whatsapp,
}: {
  ficha: FichaClinica | null;
  hoy: string;
  onGuardar: (fecha: string | null) => Promise<void>;
  whatsapp: string | null;
}) {
  const [fecha, setFecha] = useState(ficha?.proxima_limpieza ?? "");
  useEffect(() => setFecha(ficha?.proxima_limpieza ?? ""), [ficha?.proxima_limpieza]);
  const enMeses = () => {
    const d = new Date(`${hoy}T12:00:00`);
    d.setMonth(d.getMonth() + MESES_LIMPIEZA);
    return d.toISOString().slice(0, 10);
  };
  const actual = ficha?.proxima_limpieza;
  return (
    <Tarjeta className="p-4 sm:p-5">
      <h2 className="mb-1 flex items-center gap-2 font-semibold">
        <Sparkles className="size-4 text-brand" /> Próxima limpieza
      </h2>
      <p className="mb-3 text-sm text-muted">
        {actual
          ? `${actual < hoy ? "Le tocaba el" : "Le toca el"} ${fechaCorta(actual)}. Dos semanas antes aparece en «Limpiezas por agendar».`
          : "Marca cuándo le toca para que aparezca en «Limpiezas por agendar» de Pacientes."}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Entrada type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="w-44" />
        <Boton tam="sm" variante="secundario" disabled={!fecha || fecha === actual} onClick={() => onGuardar(fecha)}>
          Guardar
        </Boton>
        <Boton tam="sm" variante="secundario" onClick={() => onGuardar(enMeses())}>
          En {MESES_LIMPIEZA} meses
        </Boton>
        {actual && (
          <Boton tam="sm" variante="fantasma" onClick={() => onGuardar(null)}>
            Quitar
          </Boton>
        )}
      </div>
      {actual && whatsapp && (
        <a href={whatsapp} target="_blank" rel="noopener" className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:underline">
          <MessageCircle className="size-4" /> Invitarlo a agendar por WhatsApp
        </a>
      )}
    </Tarjeta>
  );
}

function PlanTratamiento({ tallerId, clienteId, plan, onCambio }: { tallerId: string; clienteId: string; plan: Tratamiento[]; onCambio: () => void }) {
  const avisar = useAvisos();
  const [tratamiento, setTratamiento] = useState("");
  const [diente, setDiente] = useState("");
  const [costo, setCosto] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totales = useMemo(() => {
    const activos = plan.filter((t) => t.estado !== "cancelado");
    const suma = (l: Tratamiento[]) => l.reduce((n, t) => n + Number(t.costo ?? 0), 0);
    return {
      hechos: activos.filter((t) => t.estado === "hecho").length,
      total: activos.length,
      pendiente: suma(activos.filter((t) => t.estado !== "hecho")),
      hecho: suma(activos.filter((t) => t.estado === "hecho")),
    };
  }, [plan]);

  async function agregar() {
    setError(null);
    const d = diente.trim() ? Number(diente) : null;
    if (d !== null && !(d >= 11 && d <= 85)) return setError("El diente va en notación FDI (11 a 48, o 51 a 85 en niños).");
    const c = costo.trim() ? Number(costo.replace(/[$,\s]/g, "")) : null;
    if (c !== null && (Number.isNaN(c) || c < 0)) return setError("El costo no es válido.");
    setGuardando(true);
    const { error: e } = await supabase()
      .from("tratamientos_plan")
      .insert({ taller_id: tallerId, cliente_id: clienteId, tratamiento: tratamiento.trim(), diente: d, costo: c, orden: plan.length });
    setGuardando(false);
    if (e) return setError(mensajeError(e));
    setTratamiento("");
    setDiente("");
    setCosto("");
    onCambio();
  }

  async function cambiarEstado(t: Tratamiento, estado: Tratamiento["estado"]) {
    const { error: e } = await supabase()
      .from("tratamientos_plan")
      .update({ estado, hecho_en: estado === "hecho" ? new Date().toISOString() : null })
      .eq("id", t.id);
    if (e) return avisar(mensajeError(e), "error");
    onCambio();
  }

  async function borrar(t: Tratamiento) {
    if (!confirm(`¿Quitar «${t.tratamiento}» del plan?`)) return;
    const { error: e } = await supabase().from("tratamientos_plan").delete().eq("id", t.id);
    if (e) return avisar(mensajeError(e), "error");
    onCambio();
  }

  return (
    <Tarjeta className="p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <ClipboardList className="size-4 text-brand" /> Plan de tratamiento
        </h2>
        {totales.total > 0 && (
          <p className="text-sm text-muted">
            {totales.hechos} de {totales.total} hechos
            {(totales.pendiente > 0 || totales.hecho > 0) && ` · por hacer ${pesosMx(totales.pendiente)} · hecho ${pesosMx(totales.hecho)}`}
          </p>
        )}
      </div>
      {totales.total > 0 && (
        <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-zinc-100">
          <div className="h-full bg-emerald-500 transition-all" style={{ width: `${(totales.hechos / totales.total) * 100}%` }} />
        </div>
      )}

      {plan.length ? (
        <ul className="mb-4 divide-y divide-line">
          {plan.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2.5">
              <div className="min-w-0 flex-1">
                <p className={cx("font-medium", t.estado === "cancelado" && "text-muted line-through")}>
                  {t.tratamiento}
                  {t.diente && <span className="font-normal text-muted"> · diente {t.diente}</span>}
                </p>
                {t.costo !== null && <p className="text-sm text-muted">{pesosMx(Number(t.costo))}</p>}
              </div>
              <Selector value={t.estado} onChange={(e) => cambiarEstado(t, e.target.value as Tratamiento["estado"])} className="h-9 w-36 text-sm">
                {Object.entries(ESTADOS_TRATAMIENTO).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.nombre}
                  </option>
                ))}
              </Selector>
              <button type="button" onClick={() => borrar(t)} className="p-1.5 text-muted hover:text-rose-600" aria-label="Quitar del plan">
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-4 text-sm text-muted">Aún no hay tratamientos planeados.</p>
      )}

      <div className="grid gap-2 sm:grid-cols-[1fr_7rem_8rem_auto]">
        <Entrada value={tratamiento} onChange={(e) => setTratamiento(e.target.value)} maxLength={120} placeholder="Tratamiento (ej. resina)" />
        <Entrada value={diente} onChange={(e) => setDiente(e.target.value.replace(/\D/g, "").slice(0, 2))} inputMode="numeric" placeholder="Diente" />
        <Entrada value={costo} onChange={(e) => setCosto(e.target.value)} inputMode="decimal" placeholder="Costo $" />
        <Boton onClick={agregar} cargando={guardando} disabled={tratamiento.trim().length < 2} icono={<Plus className="size-4" />}>
          Agregar
        </Boton>
      </div>
      {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
    </Tarjeta>
  );
}

function Notas({
  tallerId,
  clienteId,
  notas,
  citas,
  zona,
  usuarioId,
  autorNombre,
  onCambio,
}: {
  tallerId: string;
  clienteId: string;
  notas: NotaClinica[];
  citas: CitaPaciente[];
  zona: string;
  usuarioId: string;
  autorNombre: string | null;
  onCambio: () => void;
}) {
  const avisar = useAvisos();
  const citasUtiles = citas.filter((c) => c.estado !== "cancelada");
  const [texto, setTexto] = useState("");
  const [citaId, setCitaId] = useState(citasUtiles[0]?.id ?? "");
  const [guardando, setGuardando] = useState(false);
  const [ahora] = useState(() => Date.now());
  useEffect(() => {
    if (!citaId && citasUtiles[0]) setCitaId(citasUtiles[0].id);
  }, [citasUtiles, citaId]);

  const etiquetaCita = (id: string | null) => {
    const c = citas.find((x) => x.id === id);
    return c ? `${fechaCorta(diaClave(c.inicio, zona))} · ${c.servicio?.nombre ?? "Cita"}` : null;
  };

  async function agregar() {
    setGuardando(true);
    const { error } = await supabase()
      .from("notas_clinicas")
      .insert({ taller_id: tallerId, cliente_id: clienteId, cita_id: citaId || null, texto: texto.trim(), autor_nombre: autorNombre });
    setGuardando(false);
    if (error) return avisar(mensajeError(error), "error");
    setTexto("");
    onCambio();
  }

  async function borrar(n: NotaClinica) {
    if (!confirm("¿Borrar esta nota? Solo se puede el mismo día en que la escribiste.")) return;
    const { error } = await supabase().from("notas_clinicas").delete().eq("id", n.id);
    if (error) return avisar(mensajeError(error), "error");
    onCambio();
  }

  const fecha = (s: string) => new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: zona }).format(new Date(s));

  return (
    <Tarjeta className="p-4 sm:p-5">
      <h2 className="mb-3 flex items-center gap-2 font-semibold">
        <NotebookPen className="size-4 text-brand" /> Notas clínicas
      </h2>
      <div className="space-y-2">
        <Area value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={2000} placeholder="Qué se hizo, indicaciones, siguiente paso…" />
        <div className="flex flex-wrap items-center gap-2">
          {citasUtiles.length > 0 && (
            <Campo className="min-w-0 flex-1">
              <Selector value={citaId} onChange={(e) => setCitaId(e.target.value)} className="h-10 text-sm">
                <option value="">Sin cita</option>
                {citasUtiles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {etiquetaCita(c.id)}
                  </option>
                ))}
              </Selector>
            </Campo>
          )}
          <Boton onClick={agregar} cargando={guardando} disabled={!texto.trim()}>
            Guardar nota
          </Boton>
        </div>
      </div>

      {notas.length > 0 && (
        <ul className="mt-5 space-y-4 border-t border-line pt-4">
          {notas.map((n) => (
            <li key={n.id} className="flex gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted">
                  {fecha(n.creado_en)}
                  {n.autor_nombre && ` · ${n.autor_nombre}`}
                  {n.cita_id && etiquetaCita(n.cita_id) && ` · cita del ${etiquetaCita(n.cita_id)}`}
                </p>
                <p className="mt-0.5 whitespace-pre-wrap text-sm">{n.texto}</p>
              </div>
              {n.autor === usuarioId && ahora - new Date(n.creado_en).getTime() < 24 * 3600e3 && (
                <button type="button" onClick={() => borrar(n)} className="self-start p-1 text-muted hover:text-rose-600" aria-label="Borrar nota">
                  <Trash2 className="size-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Tarjeta>
  );
}
