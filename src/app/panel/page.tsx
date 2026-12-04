"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { CalendarPlus, Check, ChevronLeft, ChevronRight, Copy, DoorOpen, PartyPopper, X, Clock, Warehouse, CalendarCheck2 } from "lucide-react";
import { GIRO, T } from "@/giros";
import { LEGAL } from "@/lib/legal";
import { usePanel } from "@/components/panel-contexto";
import { AvisoConfirmada, DetalleCita, SELECT_CITA, TarjetaCita, tituloCita } from "@/components/citas";
import { avisarCliente } from "@/lib/avisos";
import { Aviso, Boton, Cargando, Tarjeta, Vacio, cx, useAvisos } from "@/components/ui";
import {
  aInstante,
  diaClave,
  fechaCorta,
  fechaLarga,
  hora,
  hoyClave,
  inicioSemana,
  inicioMes,
  sumarMeses,
  diasCuadriculaMes,
  mesAnio,
  nombreDia,
  numeroDia,
  mayus,
  relativoDia,
  sumarDias,
} from "@/lib/fechas";
import { mensajeError, supabase } from "@/lib/supabase";
import type { CitaAgenda } from "@/lib/tipos";

type Vista = "dia" | "semana" | "mes";

export default function Agenda() {
  const { taller, esDueno } = usePanel();
  const tz = taller.zona_horaria;
  const [aviso, setAviso] = useState<{ dias: number; vigente: boolean; suspendida: boolean } | null>(null);
  const avisar = useAvisos();
  const [vista, setVista] = useState<Vista>("dia");
  const [dia, setDia] = useState(() => hoyClave(tz));
  const [citas, setCitas] = useState<CitaAgenda[] | null>(null);
  const [pendientes, setPendientes] = useState<CitaAgenda[]>([]);
  const [ocupadas, setOcupadas] = useState(0);
  const [abierta, setAbierta] = useState<CitaAgenda | null>(null);
  const [bienvenida, setBienvenida] = useState(false);
  const [verCanceladas, setVerCanceladas] = useState(false);
  const [recienConfirmada, setRecienConfirmada] = useState<CitaAgenda | null>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("bienvenida")) setBienvenida(true);
  }, []);

  // Aviso de suscripción: prueba por terminar o citas en línea pausadas.
  useEffect(() => {
    supabase()
      .from("suscripciones")
      .select("estado,vence_en,mp_estado,suspendida")
      .eq("taller_id", taller.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        const restante = data.vence_en ? (new Date(data.vence_en).getTime() - Date.now()) / 86400e3 : Infinity;
        const suspendida = !!data.suspendida;
        const vigente = !suspendida && (data.estado === "prueba" || data.estado === "activa") && restante > 0;
        const porVencer = vigente && esDueno && data.mp_estado !== "authorized" && restante <= 7;
        if (!vigente || porVencer) setAviso({ dias: Math.max(0, Math.ceil(restante)), vigente, suspendida });
      });
  }, [esDueno, taller.id]);

  const rango = useMemo(() => {
    if (vista === "mes") {
      const dias = diasCuadriculaMes(dia);
      return { desde: dias[0], hasta: sumarDias(dias[dias.length - 1], 1) };
    }
    const desde = vista === "dia" ? dia : inicioSemana(dia);
    const hasta = sumarDias(desde, vista === "dia" ? 1 : 7);
    return { desde, hasta };
  }, [vista, dia]);

  const cargar = useCallback(async () => {
    const sb = supabase();
    const [r1, r2, r3] = await Promise.all([
      sb
        .from("citas")
        .select(SELECT_CITA)
        .eq("taller_id", taller.id)
        .gte("inicio", aInstante(rango.desde, "00:00", tz))
        .lt("inicio", aInstante(rango.hasta, "00:00", tz))
        .order("inicio"),
      sb
        .from("citas")
        .select(SELECT_CITA)
        .eq("taller_id", taller.id)
        .eq("estado", "pendiente")
        .gte("inicio", new Date(Date.now() - 12 * 3600e3).toISOString())
        .order("inicio")
        .limit(20),
      GIRO.funciones.bahias
        ? sb.from("estancias").select("id", { count: "exact", head: true }).eq("taller_id", taller.id).is("salida_real", null)
        : Promise.resolve({ count: 0 }),
    ]);
    if (r1.error) avisar(mensajeError(r1.error), "error");
    setCitas((r1.data ?? []) as unknown as CitaAgenda[]);
    setPendientes((r2.data ?? []) as unknown as CitaAgenda[]);
    setOcupadas(r3.count ?? 0);
  }, [taller.id, rango, tz, avisar]);

  useEffect(() => {
    setCitas(null);
    cargar();
  }, [cargar]);

  // Tiempo real: si llega o cambia una cita, se actualiza sola.
  useEffect(() => {
    const sb = supabase();
    const canal = sb
      .channel(`agenda-${taller.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "citas", filter: `taller_id=eq.${taller.id}` }, () => cargar())
      .on("postgres_changes", { event: "*", schema: "public", table: "estancias", filter: `taller_id=eq.${taller.id}` }, () => cargar())
      .subscribe();
    return () => {
      sb.removeChannel(canal);
    };
  }, [taller.id, cargar]);

  async function confirmarRapido(c: CitaAgenda) {
    const { error } = await supabase().rpc("confirmar_cita", { p_cita_id: c.id });
    if (error) return avisar(mensajeError(error), "error");
    avisar("Cita confirmada");
    avisarCliente(c.token_cliente);
    setRecienConfirmada({ ...c, estado: "confirmada" });
    cargar();
  }

  const hoy = hoyClave(tz);
  const visibles = (citas ?? []).filter((c) => verCanceladas || (c.estado !== "cancelada" && c.estado !== "no_asistio"));
  const activasDia = (citas ?? []).filter(
    (c) => c.estado !== "cancelada" && c.estado !== "no_asistio" && (vista !== "mes" || diaClave(c.inicio, tz).startsWith(dia.slice(0, 7))),
  );
  const enlace = typeof window !== "undefined" ? `${window.location.origin}/${taller.slug}` : `/${taller.slug}`;

  const diasSemana = Array.from({ length: 7 }, (_, i) => sumarDias(inicioSemana(dia), i));
  return (
    <div>
      {bienvenida && (
        <Tarjeta className="aparecer mb-6 overflow-hidden">
          <div className="flex flex-wrap items-center gap-4 bg-zinc-950 p-5 text-white">
            <PartyPopper className="size-7 text-brand" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">¡Tu {T.negocio} está listo!</p>
              <p className="text-sm text-zinc-400">Comparte tu página de citas con tus {T.clientes}.</p>
            </div>
            <button onClick={() => setBienvenida(false)} className="text-zinc-400 hover:text-white" aria-label="Cerrar">
              <X className="size-5" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 p-4">
            <code className="min-w-0 flex-1 break-all rounded-lg bg-zinc-100 px-3 py-2 text-sm">{enlace}</code>
            <Boton
              variante="secundario"
              tam="sm"
              icono={<Copy className="size-4" />}
              onClick={() => {
                navigator.clipboard.writeText(enlace);
                avisar("Enlace copiado");
              }}
            >
              Copiar
            </Boton>
            <Link href="/panel/configuracion#pagina" className="text-sm font-medium text-zinc-700 hover:underline">
              Ver código QR
            </Link>
          </div>
        </Tarjeta>
      )}

      {aviso && (
        <Aviso tono={aviso.vigente ? "alerta" : "error"} className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <span>
            {aviso.suspendida ? (
              <>
                <strong>Tu cuenta está suspendida por Citto.</strong> Tu página no recibe citas y el panel está en solo lectura: puedes consultar tu
                información, pero no agendar ni hacer cambios. Escríbenos para resolverlo.
              </>
            ) : aviso.vigente ? (
              `Tu periodo de prueba termina en ${aviso.dias} ${aviso.dias === 1 ? "día" : "días"}. Suscríbete para no pausar tus citas en línea.`
            ) : (
              <>
                <strong>Tu suscripción no está vigente.</strong> Tu página de citas está pausada y el panel está en solo lectura: puedes consultar
                tu información, pero no agendar ni hacer cambios hasta suscribirte.
              </>
            )}
          </span>
          {aviso.suspendida ? (
            <a
              href={`https://wa.me/52${LEGAL.telefono.replace(/\D/g, "")}?text=${encodeURIComponent(`Hola, mi ${T.negocio} ${taller.nombre} aparece suspendido en ${GIRO.producto}.`)}`}
              className="rounded-lg bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-800"
            >
              Escribir a Citto
            </a>
          ) : esDueno ? (
            <Link href="/panel/suscripcion" className="rounded-lg bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-800">
              Ver planes
            </Link>
          ) : null}
        </Aviso>
      )}

      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-muted">{vista === "mes" ? "Calendario del mes" : mayus(mesAnio(dia))}</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">
            {vista === "dia" ? (
              <>
                {relativoDia(dia, tz) && <span className="text-brand">{relativoDia(dia, tz)} · </span>}
                <span>{relativoDia(dia, tz) ? fechaLarga(dia) : mayus(fechaLarga(dia))}</span>
              </>
            ) : vista === "semana" ? (
              <span>
                Semana del {numeroDia(inicioSemana(dia))} al {fechaCorta(sumarDias(inicioSemana(dia), 6))}
              </span>
            ) : (
              <span>{mayus(mesAnio(dia))}</span>
            )}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-white p-1 ring-1 ring-line">
            {(["dia", "semana", "mes"] as Vista[]).map((v) => (
              <button
                key={v}
                onClick={() => setVista(v)}
                className={cx("rounded-lg px-3 py-1.5 text-sm font-medium", vista === v ? "bg-zinc-900 text-white" : "text-zinc-600 hover:text-zinc-900")}
              >
                {v === "dia" ? "Día" : v === "semana" ? "Semana" : "Mes"}
              </button>
            ))}
          </div>
          <div className="flex items-center rounded-xl bg-white ring-1 ring-line">
            <button onClick={() => setDia(vista === "mes" ? sumarMeses(inicioMes(dia), -1) : sumarDias(dia, vista === "dia" ? -1 : -7))} className="grid size-10 place-items-center text-zinc-600 hover:text-zinc-900" aria-label="Anterior">
              <ChevronLeft className="size-5" />
            </button>
            <button onClick={() => setDia(hoy)} className="px-2 text-sm font-medium text-zinc-700 hover:text-zinc-950">
              Hoy
            </button>
            <button onClick={() => setDia(vista === "mes" ? sumarMeses(inicioMes(dia), 1) : sumarDias(dia, vista === "dia" ? 1 : 7))} className="grid size-10 place-items-center text-zinc-600 hover:text-zinc-900" aria-label="Siguiente">
              <ChevronRight className="size-5" />
            </button>
          </div>
          <Link href={`/panel/citas/nueva?dia=${dia}`} className="hidden h-10 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-brand-ink hover:brightness-110 sm:inline-flex">
            <CalendarPlus className="size-4" /> Nueva cita
          </Link>
        </div>
      </div>

      {/* Indicadores */}
      <div className="mb-6 grid grid-cols-3 gap-3">
        <Indicador icono={<CalendarCheck2 className="size-4" />} titulo={vista === "dia" ? "Citas del día" : vista === "semana" ? "Citas de la semana" : "Citas del mes"} valor={citas ? activasDia.length : "–"} />
        <Indicador icono={<Clock className="size-4" />} titulo="Por confirmar" valor={pendientes.length} resaltar={pendientes.length > 0} />
        {GIRO.funciones.bahias ? (
          <Indicador
            icono={<Warehouse className="size-4" />}
            titulo="Bahías ocupadas"
            valor={`${ocupadas}/${taller.bahias_total}`}
            href="/panel/bahias"
          />
        ) : (
          <Indicador icono={<DoorOpen className="size-4" />} titulo="Ya llegaron" valor={citas ? citas.filter((c) => c.estado === "recibida").length : "–"} />
        )}
      </div>

      {pendientes.length > 0 && (
        <Tarjeta className="mb-6 overflow-hidden ring-amber-200">
          <div className="flex items-center gap-2 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
            <Clock className="size-4" /> {pendientes.length === 1 ? "1 cita espera" : `${pendientes.length} citas esperan`} tu confirmación
          </div>
          <ul className="divide-y divide-line">
            {pendientes.slice(0, 5).map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-4 py-3">
                <button onClick={() => setAbierta(c)} className="min-w-0 flex-1 text-left">
                  <p className="break-words text-[15px] font-medium leading-snug">
                    {tituloCita(c)} · <span className="font-normal text-muted">{c.servicio?.nombre}</span>
                  </p>
                  <p className="text-sm text-muted">
                    {mayus(fechaCorta(diaClave(c.inicio, tz)))}, {hora(c.inicio, tz)} · {GIRO.funciones.vehiculo ? c.cliente?.nombre : c.profesional ? `${c.profesional.titulo} ${c.profesional.nombre}` : ""}
                  </p>
                </button>
                <Boton tam="sm" variante="oscuro" icono={<Check className="size-4" />} onClick={() => confirmarRapido(c)}>
                  Confirmar
                </Boton>
              </li>
            ))}
          </ul>
        </Tarjeta>
      )}

      {citas === null ? (
        <Cargando />
      ) : vista === "dia" ? (
        <Tarjeta className="p-2 sm:p-3">
          {visibles.length === 0 ? (
            <Vacio
              icono={<CalendarCheck2 className="size-6" />}
              titulo={dia < hoy ? "No hubo citas este día" : "Sin citas por ahora"}
              texto={dia >= hoy ? `Cuando un ${T.cliente} reserve en tu página aparecerá aquí al instante.` : undefined}
              accion={
                dia >= hoy && (
                  <Link href={`/panel/citas/nueva?dia=${dia}`} className="inline-flex h-10 items-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-medium text-white">
                    <CalendarPlus className="size-4" /> Agendar una cita
                  </Link>
                )
              }
            />
          ) : (
            <ListaPorHora citas={visibles} tz={tz} onAbrir={setAbierta} />
          )}
        </Tarjeta>
      ) : vista === "mes" ? (
        <VistaMes
          dia={dia}
          hoy={hoy}
          tz={tz}
          citas={visibles}
          onElegirDia={(d) => {
            setDia(d);
            setVista("dia");
          }}
        />
      ) : (
        <>
          {/* Celular y tablet: un día por renglón, con sus citas completas. */}
          <div className="space-y-2 xl:hidden">
            {diasSemana.map((d) => {
              const delDia = visibles.filter((c) => diaClave(c.inicio, tz) === d);
              return (
                <div key={d} className={cx("flex gap-3 rounded-2xl bg-white p-3 ring-1", d === hoy ? "ring-2 ring-brand" : "ring-line")}>
                  <button
                    onClick={() => {
                      setDia(d);
                      setVista("dia");
                    }}
                    className="flex w-14 shrink-0 flex-col items-center rounded-xl py-1.5 hover:bg-zinc-50"
                    aria-label={`Ver el ${nombreDia(d)} ${numeroDia(d)}`}
                  >
                    <span className="text-xs font-medium uppercase text-muted">{nombreDia(d)}</span>
                    <span className={cx("text-2xl font-semibold tabular-nums", d === hoy && "text-brand")}>{numeroDia(d)}</span>
                  </button>
                  <div className="min-w-0 flex-1 space-y-1.5 self-center">
                    {delDia.map((c) => (
                      <TarjetaCita key={c.id} cita={c} onAbrir={() => setAbierta(c)} />
                    ))}
                    {delDia.length === 0 && <p className="text-sm text-zinc-400">Sin citas</p>}
                  </div>
                </div>
              );
            })}
          </div>
          {/* Computadora: las 7 columnas. */}
          <div className="hidden grid-cols-7 gap-2 xl:grid">
            {diasSemana.map((d) => {
              const delDia = visibles.filter((c) => diaClave(c.inicio, tz) === d);
              return (
                <div key={d} className={cx("flex min-h-64 min-w-0 flex-col rounded-2xl bg-white p-2 ring-1", d === hoy ? "ring-brand" : "ring-line")}>
                  <button
                    onClick={() => {
                      setDia(d);
                      setVista("dia");
                    }}
                    className="mb-2 flex items-baseline justify-between rounded-lg px-1.5 py-1 text-left hover:bg-zinc-50"
                  >
                    <span className="text-xs font-medium uppercase text-muted">{nombreDia(d)}</span>
                    <span className={cx("text-lg font-semibold tabular-nums", d === hoy && "text-brand")}>{numeroDia(d)}</span>
                  </button>
                  <div className="space-y-1.5">
                    {delDia.map((c) => (
                      <TarjetaCita key={c.id} cita={c} compacta onAbrir={() => setAbierta(c)} />
                    ))}
                    {delDia.length === 0 && <p className="px-1.5 pt-2 text-xs text-zinc-400">Sin citas</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {citas && citas.some((c) => c.estado === "cancelada" || c.estado === "no_asistio") && (
        <button onClick={() => setVerCanceladas((v) => !v)} className="mt-3 text-sm text-muted hover:text-zinc-900">
          {verCanceladas ? "Ocultar canceladas y no asistidas" : "Mostrar canceladas y no asistidas"}
        </button>
      )}

      <DetalleCita cita={abierta} onCerrar={() => setAbierta(null)} onCambio={cargar} />
      {recienConfirmada && <AvisoConfirmada abierto cita={recienConfirmada} onCerrar={() => setRecienConfirmada(null)} />}
    </div>
  );
}

function ListaPorHora({ citas, tz, onAbrir }: { citas: CitaAgenda[]; tz: string; onAbrir: (c: CitaAgenda) => void }) {
  const grupos = new Map<string, CitaAgenda[]>();
  for (const c of citas) {
    const h = hora(c.inicio, tz);
    grupos.set(h, [...(grupos.get(h) ?? []), c]);
  }
  return (
    <div className="divide-y divide-line">
      {[...grupos.entries()].map(([h, lista]) => (
        <div key={h} className="flex gap-3 px-1 py-2 sm:gap-5 sm:px-2 sm:py-3">
          <div className="hidden w-20 shrink-0 pt-3 text-right text-sm font-semibold tabular-nums text-zinc-500 sm:block">{h}</div>
          <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {lista.map((c) => (
              <TarjetaCita key={c.id} cita={c} onAbrir={() => onAbrir(c)} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function Indicador({ icono, titulo, valor, resaltar, href }: { icono: ReactNode; titulo: string; valor: ReactNode; resaltar?: boolean; href?: string }) {
  const cuerpo = (
    <Tarjeta className={cx("p-3.5 sm:p-4", href && "transition hover:ring-zinc-300")}>
      <div className="flex items-center gap-2 text-muted">
        <span className={cx("hidden size-7 shrink-0 place-items-center rounded-lg sm:grid", resaltar ? "bg-amber-100 text-amber-700" : "bg-zinc-100 text-zinc-600")}>{icono}</span>
        <span className="text-xs font-medium leading-tight sm:text-sm">{titulo}</span>
      </div>
      <p className={cx("mt-1.5 text-2xl font-semibold tabular-nums tracking-tight sm:mt-2", resaltar && "text-amber-600")}>{valor}</p>
    </Tarjeta>
  );
  return href ? <Link href={href}>{cuerpo}</Link> : cuerpo;
}

/** Calendario del mes: en celular, número del día y cuántas citas tiene; en pantallas grandes, las primeras citas. */
function VistaMes({
  dia,
  hoy,
  tz,
  citas,
  onElegirDia,
}: {
  dia: string;
  hoy: string;
  tz: string;
  citas: CitaAgenda[];
  onElegirDia: (d: string) => void;
}) {
  const dias = diasCuadriculaMes(dia);
  const mes = dia.slice(0, 7);
  const porDia = new Map<string, CitaAgenda[]>();
  for (const c of citas) {
    const d = diaClave(c.inicio, tz);
    porDia.set(d, [...(porDia.get(d) ?? []), c]);
  }
  const encabezados = dias.slice(0, 7).map((d) => nombreDia(d));
  return (
    <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-line">
      <div className="grid grid-cols-7 border-b border-line bg-zinc-50">
        {encabezados.map((n) => (
          <div key={n} className="py-2 text-center text-[11px] font-semibold uppercase tracking-wide text-muted sm:text-xs">
            {n}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {dias.map((d, i) => {
          const delDia = porDia.get(d) ?? [];
          const activas = delDia.filter((c) => c.estado !== "cancelada" && c.estado !== "no_asistio");
          const porConfirmar = activas.filter((c) => c.estado === "pendiente").length;
          const fuera = !d.startsWith(mes);
          return (
            <button
              key={d}
              onClick={() => onElegirDia(d)}
              className={cx(
                "flex min-h-16 min-w-0 flex-col items-stretch gap-1 border-line p-1 text-left hover:bg-zinc-50 sm:min-h-24 sm:p-1.5 lg:min-h-32",
                i % 7 !== 6 && "border-r",
                i < dias.length - 7 && "border-b",
                fuera && "bg-zinc-50/60",
              )}
              aria-label={`${nombreDia(d, "long")} ${numeroDia(d)}: ${activas.length} ${activas.length === 1 ? "cita" : "citas"}`}
            >
              <span
                className={cx(
                  "grid size-7 place-items-center self-center rounded-full text-sm font-semibold tabular-nums sm:self-start",
                  d === hoy ? "bg-brand text-brand-ink" : fuera ? "text-zinc-300" : "text-zinc-800",
                )}
              >
                {numeroDia(d)}
              </span>
              {/* Celular: solo el conteo, grande y legible. */}
              {activas.length > 0 && (
                <span
                  className={cx(
                    "mx-auto rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none sm:hidden",
                    porConfirmar ? "bg-amber-100 text-amber-800" : "bg-zinc-900 text-white",
                  )}
                >
                  {activas.length}
                </span>
              )}
              {/* Tablet y computadora: las primeras citas con hora. */}
              <span className="hidden min-w-0 space-y-1 sm:block">
                {activas.slice(0, 3).map((c) => (
                  <span
                    key={c.id}
                    className={cx(
                      "block break-words rounded-md px-1.5 py-1 text-[11px] font-medium leading-tight lg:text-xs",
                      c.estado === "pendiente" ? "bg-amber-50 text-amber-900" : c.estado === "recibida" ? "bg-emerald-50 text-emerald-900" : "bg-sky-50 text-sky-900",
                    )}
                  >
                    {hora(c.inicio, tz)} · {tituloCita(c)}
                  </span>
                ))}
                {activas.length > 3 && <span className="block px-1.5 text-[11px] font-medium text-muted">+{activas.length - 3} más</span>}
              </span>
            </button>
          );
        })}
      </div>
      <p className="border-t border-line px-3 py-2 text-xs text-muted sm:hidden">
        El número indica cuántas citas hay; en amarillo si alguna falta por confirmar. Toca un día para ver sus citas.
      </p>
      <div className="hidden flex-wrap gap-x-4 gap-y-1 border-t border-line px-3 py-2 text-xs text-muted sm:flex">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-amber-300" /> Por confirmar
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-sky-300" /> Confirmada
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-emerald-300" /> Recibida
        </span>
        <span>Toca un día para ver sus citas.</span>
      </div>
    </div>
  );
}
