"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, Ban, ClipboardPlus, Car, Check, CheckCircle2, DoorOpen, MessageCircle, Phone, Send, Sparkles, Stethoscope, UserRound, UserX, Warehouse, Globe, Store } from "lucide-react";
import { avisarCliente, whatsappConfirmacion } from "@/lib/avisos";
import { Aviso, Boton, Campo, Entrada, Insignia, Modal, cx, useAvisos } from "@/components/ui";
import { usePanel } from "@/components/panel-contexto";
import { ESTADO_CITA } from "@/lib/estados";
import { diaClave, enlaceWhatsApp, fechaLarga, hora, hoyClave, sumarDias, telefonoBonito } from "@/lib/fechas";
import { mensajeError, supabase } from "@/lib/supabase";
import type { CitaAgenda } from "@/lib/tipos";
import { ResumenTestigos } from "@/components/testigos";
import { esClinico } from "@/lib/clinico";
import { Odontograma } from "@/components/odontograma";
import { useOdontogramaPaciente } from "@/components/odontograma-datos";
import { CONDICION } from "@/lib/odontograma";
import { GIRO, T, duracionTexto, may, nombreProfesional } from "@/giros";

export const SELECT_CITA = GIRO.funciones.profesionales
  ? "id,inicio,estado,origen,notas,testigos,audio_path,creado_en,token_cliente,duracion_min,primera_vez,cliente:clientes(id,nombre,telefono,email),vehiculo:vehiculos(id,marca,modelo,anio,placas),servicio:servicios(id,nombre,tipo),profesional:profesionales(id,titulo,nombre,color)"
  : "id,inicio,estado,origen,notas,testigos,audio_path,creado_en,token_cliente,cliente:clientes(id,nombre,telefono,email),vehiculo:vehiculos(id,marca,modelo,anio,placas),servicio:servicios(id,nombre,tipo)";

export function nombreVehiculo(v: CitaAgenda["vehiculo"]) {
  if (!v) return "Vehículo";
  return [v.marca, v.modelo, v.anio].filter(Boolean).join(" ");
}

/** Título de la cita en la agenda: el auto en talleres, el paciente en consultorios. */
export function tituloCita(c: CitaAgenda) {
  return GIRO.funciones.vehiculo ? nombreVehiculo(c.vehiculo) : (c.cliente?.nombre ?? may(T.cliente));
}

/** Segunda línea: servicio y, según el giro, el cliente o el profesional. */
export function detalleCita(c: CitaAgenda) {
  if (GIRO.funciones.profesionales) return [c.servicio?.nombre, nombreProfesional(c.profesional)].filter(Boolean).join(" · ");
  return [c.servicio?.nombre, c.cliente?.nombre].filter(Boolean).join(" · ");
}

export function TarjetaCita({ cita, onAbrir, compacta }: { cita: CitaAgenda; onAbrir: () => void; compacta?: boolean }) {
  const { taller } = usePanel();
  const e = ESTADO_CITA[cita.estado];
  const apagada = cita.estado === "cancelada" || cita.estado === "no_asistio";
  return (
    <button
      onClick={onAbrir}
      className={cx(
        "group flex w-full items-stretch gap-3 rounded-2xl bg-white text-left ring-1 ring-line transition hover:ring-zinc-300 hover:shadow-sm",
        compacta ? "p-2.5" : "p-3.5",
        apagada && "opacity-60",
      )}
    >
      <span className={cx("w-1 shrink-0 rounded-full", e.punto)} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className={cx("font-semibold tabular-nums text-zinc-900", compacta ? "text-[13px]" : "text-[15px]")}>{hora(cita.inicio, taller.zona_horaria)}</span>
          {!compacta && (
            <Insignia className={e.clase} punto={e.punto}>
              {e.etiqueta}
            </Insignia>
          )}
        </span>
        <span className={cx("mt-0.5 block break-words font-medium leading-snug text-zinc-900", compacta ? "text-[13px]" : "text-[15px]", apagada && "line-through")}>
          {tituloCita(cita)}
          {GIRO.funciones.vehiculo && cita.vehiculo?.placas && !compacta && <span className="ml-2 font-mono text-xs font-normal text-muted">{cita.vehiculo.placas}</span>}
          {cita.primera_vez && !compacta && <span className="ml-2 text-xs font-medium text-brand">Primera vez</span>}
        </span>
        <span className={cx("block break-words leading-snug text-muted", compacta ? "text-xs" : "text-sm")}>
          {compacta ? cita.servicio?.nombre : detalleCita(cita)}
        </span>
      </span>
    </button>
  );
}

export function DetalleCita({ cita, onCerrar, onCambio }: { cita: CitaAgenda | null; onCerrar: () => void; onCambio: () => void }) {
  const { taller, rol } = usePanel();
  const avisar = useAvisos();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [recibir, setRecibir] = useState(false);
  const [avisarWa, setAvisarWa] = useState(false);
  if (!cita) return null;

  const e = ESTADO_CITA[cita.estado];
  const activa = cita.estado === "pendiente" || cita.estado === "confirmada";
  const tz = taller.zona_horaria;

  async function accion(nombre: string, fn: () => PromiseLike<{ error: unknown }>, exito: string) {
    setOcupado(nombre);
    const { error } = await fn();
    setOcupado(null);
    if (error) return avisar(mensajeError(error), "error");
    avisar(exito);
    if (nombre === "confirmar" || nombre === "cancelar") avisarCliente(cita!.token_cliente);
    onCambio();
    if (nombre === "confirmar") setAvisarWa(true);
    else onCerrar();
  }

  const sb = supabase();
  const tel = cita.cliente?.telefono ?? "";
  const textoWa = `Hola ${cita.cliente?.nombre?.split(" ")[0] ?? ""}, te escribimos de ${taller.nombre} sobre tu cita del ${fechaLarga(
    diaClave(cita.inicio, tz),
  )} a las ${hora(cita.inicio, tz)}.`;

  return (
    <>
      <Modal
        abierto={!recibir && !avisarWa}
        onCerrar={onCerrar}
        titulo={
          <span className="flex items-center gap-2">
            {hora(cita.inicio, tz)} · <span className="font-normal text-muted">{fechaLarga(diaClave(cita.inicio, tz))}</span>
          </span>
        }
        pie={
          activa ? (
            <>
              <Boton
                variante="peligro"
                tam="sm"
                icono={<Ban className="size-4" />}
                cargando={ocupado === "cancelar"}
                onClick={() => {
                  if (confirm("¿Cancelar esta cita? Se libera el lugar."))
                    accion("cancelar", () => sb.from("citas").update({ estado: "cancelada" }).eq("id", cita.id), "Cita cancelada");
                }}
              >
                Cancelar
              </Boton>
              <Boton
                variante="secundario"
                tam="sm"
                icono={<UserX className="size-4" />}
                cargando={ocupado === "no"}
                onClick={() => accion("no", () => sb.from("citas").update({ estado: "no_asistio" }).eq("id", cita.id), "Marcada como no asistió")}
              >
                No asistió
              </Boton>
              {cita.estado === "pendiente" && (
                <Boton
                  variante="oscuro"
                  tam="sm"
                  icono={<Check className="size-4" />}
                  cargando={ocupado === "confirmar"}
                  onClick={() => accion("confirmar", () => sb.rpc("confirmar_cita", { p_cita_id: cita.id }), "Cita confirmada")}
                >
                  Confirmar
                </Boton>
              )}
              {GIRO.funciones.bahias ? (
                <Boton tam="sm" icono={<Warehouse className="size-4" />} onClick={() => setRecibir(true)}>
                  Recibir auto
                </Boton>
              ) : (
                <Boton
                  tam="sm"
                  icono={<DoorOpen className="size-4" />}
                  cargando={ocupado === "llegada"}
                  onClick={() => accion("llegada", () => sb.rpc("registrar_llegada", { p_cita_id: cita.id }), `Llegada registrada`)}
                >
                  Llegó
                </Boton>
              )}
            </>
          ) : undefined
        }
      >
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Insignia className={e.clase} punto={e.punto}>
              {e.etiqueta}
            </Insignia>
            <Insignia className="bg-zinc-50 text-zinc-600 ring-zinc-200">
              {cita.origen === "web" ? <Globe className="size-3" /> : <Store className="size-3" />}
              {cita.origen === "web" ? "Reservó en línea" : `Agendada por el ${T.negocio}`}
            </Insignia>
            {cita.primera_vez && (
              <Insignia className="bg-zinc-50 text-zinc-600 ring-zinc-200">
                <Sparkles className="size-3" /> Primera vez
              </Insignia>
            )}
            {!!cita.duracion_min && GIRO.funciones.profesionales && (
              <Insignia className="bg-zinc-50 text-zinc-600 ring-zinc-200">{duracionTexto(cita.duracion_min)}</Insignia>
            )}
          </div>

          {GIRO.funciones.vehiculo ? (
            <div className="flex items-start gap-3">
              <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-zinc-100 text-zinc-700">
                <Car className="size-5" />
              </div>
              <div>
                <p className="text-[17px] font-semibold">{nombreVehiculo(cita.vehiculo)}</p>
                <p className="text-sm text-muted">
                  {cita.vehiculo?.placas ? <span className="font-mono">{cita.vehiculo.placas}</span> : "Sin placas registradas"}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3">
              <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-zinc-100 text-zinc-700">
                <UserRound className="size-5" />
              </div>
              <div>
                <p className="text-[17px] font-semibold">{cita.cliente?.nombre}</p>
                <p className="text-sm text-muted">{may(T.cliente)}</p>
              </div>
            </div>
          )}

          {esClinico(rol) && cita.cliente?.id && <ApoyoClinicoCita citaId={cita.id} clienteId={cita.cliente.id} />}

          <div className="rounded-2xl bg-zinc-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Servicio</p>
            <p className="mt-0.5 font-medium">{cita.servicio?.nombre}</p>
            {GIRO.funciones.profesionales && (
              <>
                <p className="mt-3 text-xs font-medium uppercase tracking-wide text-muted">Atiende</p>
                <p className="mt-0.5 flex items-center gap-2 font-medium">
                  <Stethoscope className="size-4 text-brand" />
                  {cita.profesional ? nombreProfesional(cita.profesional) : "Sin asignar"}
                </p>
              </>
            )}
            {!!cita.testigos?.length && (
              <>
                <p className="mb-1.5 mt-3 text-xs font-medium uppercase tracking-wide text-muted">Testigos encendidos</p>
                <ResumenTestigos claves={cita.testigos} />
              </>
            )}
            {cita.audio_path && <AudioCita ruta={cita.audio_path} />}
            {cita.notas && (
              <>
                <p className="mt-3 text-xs font-medium uppercase tracking-wide text-muted">Notas del {T.cliente}</p>
                <p className="mt-0.5 whitespace-pre-line text-[15px]">{cita.notas}</p>
              </>
            )}
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted">{may(T.cliente)}</p>
            <p className="mt-0.5 font-medium">{cita.cliente?.nombre}</p>
            <p className="text-sm text-muted">
              {telefonoBonito(tel)}
              {cita.cliente?.email && ` · ${cita.cliente.email}`}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {cita.estado === "confirmada" && (
                <a
                  href={whatsappConfirmacion({ telefono: tel, cliente: cita.cliente?.nombre, taller: taller.nombre, inicio: cita.inicio, tz, servicio: cita.servicio?.nombre, profesional: nombreProfesional(cita.profesional) || null, token: cita.token_cliente })}
                  target="_blank"
                  className="inline-flex h-9 items-center gap-2 rounded-xl bg-emerald-600 px-3 text-sm font-medium text-white hover:bg-emerald-700"
                >
                  <Send className="size-4" /> Enviar confirmación
                </a>
              )}
              <a
                href={enlaceWhatsApp(tel, textoWa)}
                target="_blank"
                className="inline-flex h-9 items-center gap-2 rounded-xl bg-white px-3 text-sm font-medium ring-1 ring-line hover:bg-zinc-50"
              >
                <MessageCircle className="size-4 text-emerald-600" /> WhatsApp
              </a>
              <a href={`tel:${tel}`} className="inline-flex h-9 items-center gap-2 rounded-xl bg-white px-3 text-sm font-medium ring-1 ring-line hover:bg-zinc-50">
                <Phone className="size-4" /> Llamar
              </a>
            </div>
          </div>
        </div>
      </Modal>
      <AvisoConfirmada
        abierto={avisarWa}
        cita={cita}
        onCerrar={() => {
          setAvisarWa(false);
          onCerrar();
        }}
      />
      <ModalRecibir
        abierto={recibir}
        citaId={cita.id}
        onCerrar={() => setRecibir(false)}
        onListo={() => {
          setRecibir(false);
          onCambio();
          onCerrar();
        }}
      />
    </>
  );
}

/** Tras confirmar: un toque para avisar al cliente por WhatsApp (el correo se manda solo si dejó correo). */
export function AvisoConfirmada({ abierto, cita, onCerrar }: { abierto: boolean; cita: CitaAgenda; onCerrar: () => void }) {
  const { taller } = usePanel();
  const tel = cita.cliente?.telefono ?? "";
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Cita confirmada" ancho="max-w-md">
      <div className="flex flex-col items-center text-center">
        <div className="grid size-14 place-items-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="size-8" />
        </div>
        <p className="mt-3 text-[17px] font-semibold">Avísale a {cita.cliente?.nombre?.split(" ")[0] ?? "tu cliente"}</p>
        <p className="mt-1 text-sm text-muted">
          Se abrirá WhatsApp con el mensaje listo; solo toca enviar.
          {cita.cliente?.email ? " También le llega un correo automático." : ""}
        </p>
        <a
          href={whatsappConfirmacion({ telefono: tel, cliente: cita.cliente?.nombre, taller: taller.nombre, inicio: cita.inicio, tz: taller.zona_horaria, servicio: cita.servicio?.nombre, profesional: nombreProfesional(cita.profesional) || null, token: cita.token_cliente })}
          target="_blank"
          onClick={() => setTimeout(onCerrar, 300)}
          className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-[15px] font-semibold text-white hover:bg-emerald-700"
        >
          <Send className="size-5" /> Avisar por WhatsApp
        </a>
        <button onClick={onCerrar} className="mt-3 text-sm text-muted hover:text-zinc-900">
          Ahora no
        </button>
      </div>
    </Modal>
  );
}

export function ModalRecibir({ abierto, citaId, onCerrar, onListo }: { abierto: boolean; citaId: string; onCerrar: () => void; onListo: () => void }) {
  const { taller } = usePanel();
  const avisar = useAvisos();
  const [ocupadas, setOcupadas] = useState<number[]>([]);
  const [bahia, setBahia] = useState<number | null>(null);
  const [salida, setSalida] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setError(null);
    supabase()
      .from("estancias")
      .select("bahia")
      .eq("taller_id", taller.id)
      .is("salida_real", null)
      .then(({ data }) => {
        const o = (data ?? []).map((d) => d.bahia).filter((b): b is number => b != null);
        setOcupadas(o);
        const libre = Array.from({ length: taller.bahias_total }, (_, i) => i + 1).find((b) => !o.includes(b));
        setBahia(libre ?? null);
      });
  }, [abierto, taller.id, taller.bahias_total]);

  async function guardar() {
    setGuardando(true);
    setError(null);
    const { error } = await supabase().rpc("recibir_cita", { p_cita_id: citaId, p_bahia: bahia, p_salida_estimada: salida || null });
    setGuardando(false);
    if (error) return setError(mensajeError(error));
    avisar(bahia ? `Auto recibido en la bahía ${bahia}` : "Auto recibido");
    onListo();
  }

  const hoy = hoyClave(taller.zona_horaria);
  return (
    <Modal
      abierto={abierto}
      onCerrar={onCerrar}
      titulo="Recibir auto"
      pie={
        <>
          <Boton variante="secundario" onClick={onCerrar}>
            Atrás
          </Boton>
          <Boton onClick={guardar} cargando={guardando} icono={<Check className="size-4" />}>
            Recibir
          </Boton>
        </>
      }
    >
      <div className="space-y-5">
        <div>
          <p className="mb-2 text-[13px] font-medium text-zinc-700">Bahía</p>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {Array.from({ length: taller.bahias_total }, (_, i) => i + 1).map((b) => {
              const ocupada = ocupadas.includes(b);
              return (
                <button
                  key={b}
                  disabled={ocupada}
                  onClick={() => setBahia(b)}
                  className={cx(
                    "h-12 rounded-xl text-[15px] font-semibold tabular-nums ring-1 transition",
                    ocupada && "cursor-not-allowed bg-zinc-100 text-zinc-300 ring-zinc-100 line-through",
                    !ocupada && bahia === b && "bg-brand text-brand-ink ring-brand",
                    !ocupada && bahia !== b && "bg-white ring-line hover:ring-zinc-400",
                  )}
                >
                  {b}
                </button>
              );
            })}
          </div>
          <button onClick={() => setBahia(null)} className={cx("mt-2 text-sm", bahia === null ? "font-medium text-zinc-900" : "text-muted hover:text-zinc-900")}>
            {bahia === null ? "✓ " : ""}Sin bahía asignada por ahora
          </button>
          {ocupadas.length >= taller.bahias_total && (
            <Aviso tono="alerta" className="mt-3">
              Todas las bahías están ocupadas. Puedes recibirlo sin bahía y asignarla después.
            </Aviso>
          )}
        </div>
        <Campo etiqueta="Fecha estimada de entrega" ayuda="Si no la sabes aún, déjala vacía: la bahía se considera ocupada hasta que la definas.">
          <Entrada type="date" min={hoy} max={sumarDias(hoy, 365)} value={salida} onChange={(e) => setSalida(e.target.value)} />
        </Campo>
        {error && <Aviso tono="error">{error}</Aviso>}
      </div>
    </Modal>
  );
}

/** Reproduce el audio del ruido (bucket privado: se pide un enlace firmado de 1 h). */
function AudioCita({ ruta }: { ruta: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [falla, setFalla] = useState(false);
  const [noReproduce, setNoReproduce] = useState(false);
  // Audios viejos grabados en WebM/Ogg (Chrome) no se reproducen en Safari de iPhone: se ofrece descargarlos.
  useEffect(() => {
    const ext = ruta.split(".").pop()?.toLowerCase();
    const tipo = ext === "webm" ? "audio/webm" : ext === "ogg" ? "audio/ogg" : null;
    if (tipo && !document.createElement("audio").canPlayType(tipo)) setNoReproduce(true);
  }, [ruta]);
  useEffect(() => {
    supabase()
      .storage.from("audios")
      .createSignedUrl(ruta, 3600)
      .then(({ data }) => (data?.signedUrl ? setUrl(data.signedUrl) : setFalla(true)));
  }, [ruta]);
  return (
    <>
      <p className="mb-1.5 mt-3 text-xs font-medium uppercase tracking-wide text-muted">Ruido grabado</p>
      {url && !noReproduce ? (
        <audio src={url} controls preload="metadata" className="w-full" onError={() => setNoReproduce(true)} />
      ) : url ? (
        <p className="text-sm text-muted">
          Este audio se grabó en un formato que este teléfono no reproduce.{" "}
          <a href={url} download className="font-medium text-brand underline underline-offset-2">
            Descargarlo
          </a>{" "}
          o ábrelo desde una computadora o un Android.
        </p>
      ) : (
        <p className="text-sm text-muted">{falla ? "No se pudo cargar el audio." : "Cargando audio…"}</p>
      )}
    </>
  );
}

/** Consultorios: alertas del paciente, acceso a su expediente de apoyo y nota clínica rápida de esta cita (solo personal clínico). */
function ApoyoClinicoCita({ citaId, clienteId }: { citaId: string; clienteId: string }) {
  const { taller, usuario } = usePanel();
  const avisar = useAvisos();
  const [alertas, setAlertas] = useState<string | null>(null);
  const [notas, setNotas] = useState<{ id: string; texto: string }[]>([]);
  const [texto, setTexto] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [verOdonto, setVerOdonto] = useState(false);
  const odonto = useOdontogramaPaciente({ tallerId: taller.id, clienteId, citaId, usuarioId: usuario.id });
  const deEstaCita = odonto.hallazgos.filter((h) => h.cita_id === citaId);

  useEffect(() => {
    const sb = supabase();
    sb.from("pacientes_clinico").select("alertas").eq("cliente_id", clienteId).maybeSingle().then(({ data }) => setAlertas(data?.alertas ?? null));
    sb.from("notas_clinicas").select("id,texto").eq("cita_id", citaId).order("creado_en").then(({ data }) => setNotas(data ?? []));
  }, [citaId, clienteId]);

  async function guardar() {
    setGuardando(true);
    const { data, error } = await supabase()
      .from("notas_clinicas")
      .insert({
        taller_id: taller.id,
        cliente_id: clienteId,
        cita_id: citaId,
        texto: texto.trim(),
        autor_nombre: (usuario.user_metadata?.nombre as string | undefined) || usuario.email || null,
      })
      .select("id,texto")
      .single();
    setGuardando(false);
    if (error) return avisar(mensajeError(error), "error");
    setNotas((n) => [...n, data]);
    setTexto("");
    avisar("Nota clínica guardada");
  }

  return (
    <div className="space-y-3">
      {alertas && (
        <div className="flex gap-2 rounded-2xl bg-rose-50 p-3 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <p>
            <strong>Alerta:</strong> {alertas}
          </p>
        </div>
      )}
      <div className="rounded-2xl p-3 ring-1 ring-inset ring-line">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Odontograma de esta cita</p>
          <button type="button" onClick={() => setVerOdonto(true)} className="text-sm font-medium text-brand hover:underline">
            {deEstaCita.length ? "Ver y marcar" : "Marcar dientes"}
          </button>
        </div>
        {deEstaCita.length ? (
          <ul className="flex flex-wrap gap-1.5">
            {deEstaCita.map((h) => (
              <li key={h.id} className="inline-flex items-center gap-1.5 rounded-full bg-zinc-50 px-2.5 py-1 text-[13px] ring-1 ring-inset ring-line">
                <span className="size-2 rounded-full" style={{ background: CONDICION[h.condicion].color }} />
                <strong className="tabular-nums">{h.diente}</strong> {CONDICION[h.condicion].nombre}
                {h.caras.length > 0 && <span className="text-muted">({h.caras.join(", ")})</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Sin dientes marcados en esta cita.</p>
        )}
      </div>
      <Modal abierto={verOdonto} onCerrar={() => setVerOdonto(false)} titulo="Odontograma" ancho="max-w-3xl">
        <p className="-mt-1 mb-4 text-sm text-muted">Lo que marques aquí queda en el expediente del paciente, ligado a esta cita.</p>
        <Odontograma hallazgos={odonto.hallazgos} resaltar={(h) => h.cita_id === citaId} {...odonto.acciones} />
      </Modal>
      <div className="rounded-2xl p-3 ring-1 ring-inset ring-line">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Nota clínica de esta cita</p>
          <Link href={`/panel/pacientes/${clienteId}`} className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline">
            <ClipboardPlus className="size-4" /> Expediente y odontograma
          </Link>
        </div>
        {notas.map((n) => (
          <p key={n.id} className="mb-2 whitespace-pre-wrap rounded-lg bg-zinc-50 px-3 py-2 text-sm">
            {n.texto}
          </p>
        ))}
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          maxLength={2000}
          rows={2}
          placeholder="Qué se hizo, indicaciones, siguiente paso…"
          className="w-full rounded-xl bg-white px-3 py-2 text-[15px] ring-1 ring-inset ring-line outline-none focus:ring-2 focus:ring-brand"
        />
        <div className="mt-2 flex justify-end">
          <Boton tam="sm" onClick={guardar} cargando={guardando} disabled={!texto.trim()}>
            Guardar nota
          </Boton>
        </div>
      </div>
    </div>
  );
}
