"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, CalendarClock, Check, ChevronRight, Clock, Search, Stethoscope, Users } from "lucide-react";
import { MarcoPublico } from "@/components/marco-publico";
import { SelectorHorario } from "@/components/selector-horario";
import { LEGAL } from "@/lib/legal";
import { Area, Aviso, Boton, Campo, Cargando, Entrada, Tarjeta, Vacio, cx } from "@/components/ui";
import { diaClave, enlaceWhatsApp, fechaLarga, hora, mayus } from "@/lib/fechas";
import { mensajeError, supabase } from "@/lib/supabase";
import { avisarCliente } from "@/lib/avisos";
import { duracionTexto, nombreProfesional } from "@/giros";
import type { Categoria, ProfesionalPublico, Servicio, TallerPublico } from "@/lib/tipos";
import { EnlaceOsCore } from "@/components/enlace-oscore";

type Paso = "servicio" | "profesional" | "horario" | "datos";

/** Sin acentos y en minúsculas, para buscar. */
function normal(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Reserva pública del giro dental: tratamiento → profesional (o sin preferencia) → día y hora → datos del paciente.
 * Los datos de salud son sensibles (LFPDPPP): la cita solo se crea con el consentimiento expreso del paciente.
 */
export function ReservaDental({ slug }: { slug: string }) {
  const router = useRouter();
  const [consultorio, setConsultorio] = useState<TallerPublico | null | undefined>(undefined);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [profesionales, setProfesionales] = useState<ProfesionalPublico[]>([]);
  const [paso, setPaso] = useState<Paso>("servicio");
  const [busqueda, setBusqueda] = useState("");
  const [servicio, setServicio] = useState<Servicio | null>(null);
  // undefined = aún no elige; null = sin preferencia.
  const [profesional, setProfesional] = useState<ProfesionalPublico | null | undefined>(undefined);
  const [inicio, setInicio] = useState<string | null>(null);
  const [f, setF] = useState({ nombre: "", telefono: "", email: "", notas: "" });
  const [primeraVez, setPrimeraVez] = useState<boolean | null>(null);
  const [acepta, setAcepta] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const sb = supabase();
      const { data } = await sb.rpc("taller_publico", { p_slug: slug });
      const c = (data as TallerPublico[] | null)?.[0] ?? null;
      setConsultorio(c);
      if (!c) return;
      const [cat, srv, pro] = await Promise.all([
        sb.from("categorias_servicio").select("id,nombre,orden").eq("taller_id", c.id).order("orden"),
        sb.from("servicios").select("id,categoria_id,nombre,tipo,activo,orden,duracion_min").eq("taller_id", c.id).eq("activo", true).order("orden"),
        sb.rpc("profesionales_publicos", { p_slug: slug }),
      ]);
      setCategorias((cat.data ?? []) as Categoria[]);
      setServicios((srv.data ?? []) as Servicio[]);
      setProfesionales((pro.data ?? []) as ProfesionalPublico[]);
    })();
  }, [slug]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [paso]);

  const grupos = useMemo(() => {
    const q = normal(busqueda);
    const coincide = (s: Servicio) => !q || normal(s.nombre).includes(q);
    return [...categorias, { id: "", nombre: "Otros tratamientos", orden: 999 }]
      .map((c) => ({ ...c, lista: servicios.filter((s) => (s.categoria_id ?? "") === c.id && coincide(s)) }))
      .filter((c) => c.lista.length);
  }, [categorias, servicios, busqueda]);

  // Quién atiende el tratamiento elegido: si nadie lo tiene asignado, cualquiera.
  const elegibles = useMemo(() => {
    if (!servicio) return [];
    const asignados = profesionales.filter((p) => p.servicios.includes(servicio.id));
    return asignados.length ? asignados : profesionales;
  }, [servicio, profesionales]);

  if (consultorio === undefined) return <Cargando className="min-h-dvh" />;
  if (consultorio === null)
    return (
      <div className="grid min-h-dvh place-items-center px-6">
        <Vacio icono={<Stethoscope className="size-6" />} titulo="No encontramos este consultorio" texto="Revisa que el enlace esté bien escrito." />
      </div>
    );

  const tz = consultorio.zona_horaria;

  async function reservar() {
    setError(null);
    if (!f.nombre.trim()) return setError("Escribe el nombre del paciente.");
    if (f.telefono.replace(/\D/g, "").length !== 10) return setError("Escribe tu teléfono a 10 dígitos.");
    if (primeraVez === null) return setError("Indica si es tu primera visita.");
    if (!acepta) return setError("Para agendar necesitamos tu autorización para tratar tus datos de salud.");
    setEnviando(true);
    const { data, error } = await supabase().rpc("crear_cita_dental", {
      p_slug: slug,
      p_servicio_id: servicio!.id,
      p_profesional_id: profesional?.id ?? null,
      p_inicio: inicio,
      p_nombre: f.nombre,
      p_telefono: f.telefono,
      p_email: f.email || null,
      p_primera_vez: primeraVez,
      p_notas: f.notas || null,
      p_consentimiento: acepta,
    });
    if (error) {
      setEnviando(false);
      setError(mensajeError(error));
      if (String(error.message).includes("HORARIO_NO_DISPONIBLE")) {
        setInicio(null);
        setPaso("horario");
      }
      return;
    }
    const fila = (data as { token: string }[])[0];
    avisarCliente(fila.token);
    void fetch("/api/avisos/cita-nueva", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: fila.token }) }).catch(() => {});
    router.push(`/cita/${fila.token}?nueva=1`);
  }

  if (!consultorio.acepta_citas)
    return (
      <MarcoPublico taller={consultorio}>
        <Tarjeta className="p-6 text-center">
          <p className="font-semibold">Este consultorio no está recibiendo citas en línea por ahora</p>
          <p className="mt-1 text-sm text-muted">Comunícate directamente para agendar.</p>
          {consultorio.telefono && (
            <a href={enlaceWhatsApp(consultorio.telefono)} className="mt-4 inline-flex h-11 items-center rounded-xl bg-brand px-5 text-sm font-semibold text-brand-ink">
              Escribir por WhatsApp
            </a>
          )}
        </Tarjeta>
      </MarcoPublico>
    );

  const pasos: Paso[] = ["servicio", "profesional", "horario", "datos"];
  const idx = pasos.indexOf(paso);

  return (
    <MarcoPublico taller={consultorio}>
      {/* Progreso */}
      <div className="mb-5 flex items-center gap-2">
        {["Tratamiento", "Profesional", "Fecha y hora", "Tus datos"].map((t, i) => (
          <div key={t} className="flex flex-1 flex-col gap-1.5">
            <div className={cx("h-1 rounded-full transition", i <= idx ? "bg-brand" : "bg-zinc-200")} />
            <span className={cx("text-xs font-medium", i === idx ? "text-zinc-900" : "text-zinc-400")}>{t}</span>
          </div>
        ))}
      </div>

      {idx > 0 && (
        <button onClick={() => setPaso(pasos[idx - 1])} className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-zinc-900">
          <ArrowLeft className="size-4" /> Atrás
        </button>
      )}

      {/* Resumen de lo elegido */}
      {idx > 0 && servicio && (
        <Tarjeta className="mb-4 divide-y divide-line">
          <button onClick={() => setPaso("servicio")} className="flex w-full items-center gap-3 px-4 py-3 text-left">
            <Stethoscope className="size-4 text-brand" />
            <span className="flex-1 text-[15px] font-medium">
              {servicio.nombre}
              {!!servicio.duracion_min && <span className="ml-2 whitespace-nowrap text-sm font-normal text-muted">{duracionTexto(servicio.duracion_min)}</span>}
            </span>
            <span className="text-sm text-muted">Cambiar</span>
          </button>
          {idx > 1 && profesional !== undefined && (
            <button onClick={() => setPaso("profesional")} className="flex w-full items-center gap-3 px-4 py-3 text-left">
              <Users className="size-4 text-brand" />
              <span className="flex-1 text-[15px] font-medium">{profesional ? nombreProfesional(profesional) : "Sin preferencia"}</span>
              <span className="text-sm text-muted">Cambiar</span>
            </button>
          )}
          {idx > 2 && inicio && (
            <button onClick={() => setPaso("horario")} className="flex w-full items-center gap-3 px-4 py-3 text-left">
              <CalendarClock className="size-4 text-brand" />
              <span className="flex-1 text-[15px] font-medium">
                {mayus(fechaLarga(diaClave(inicio, tz)))}, {hora(inicio, tz)}
              </span>
              <span className="text-sm text-muted">Cambiar</span>
            </button>
          )}
        </Tarjeta>
      )}

      {paso === "servicio" && (
        <div className="aparecer">
          <h2 className="text-xl font-semibold tracking-tight">¿Qué tratamiento necesitas?</h2>
          <div className="relative mt-4">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
            <Entrada value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar (limpieza, resina, brackets…)" className="pl-10" />
          </div>
          <div className="mt-4 space-y-4">
            {grupos.map((g) => (
              <div key={g.id || "otros"}>
                <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-muted">{g.nombre}</p>
                <Tarjeta className="divide-y divide-line overflow-hidden">
                  {g.lista.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => {
                        setServicio(s);
                        setProfesional(undefined);
                        setInicio(null);
                        setPaso("profesional");
                      }}
                      className={cx("flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-zinc-50", servicio?.id === s.id && "bg-zinc-50")}
                    >
                      <span className="flex-1 text-[15px]">{s.nombre}</span>
                      {!!s.duracion_min && (
                        <span className="inline-flex items-center gap-1 text-xs text-muted">
                          <Clock className="size-3.5" /> {duracionTexto(s.duracion_min)}
                        </span>
                      )}
                      <ChevronRight className="size-4 text-zinc-300" />
                    </button>
                  ))}
                </Tarjeta>
              </div>
            ))}
            {grupos.length === 0 && <Vacio titulo="Sin resultados" texto="Prueba con otra palabra o elige “Consulta de valoración” si no sabes qué tratamiento necesitas." />}
          </div>
        </div>
      )}

      {paso === "profesional" && servicio && (
        <div className="aparecer">
          <h2 className="text-xl font-semibold tracking-tight">¿Con quién quieres tu cita?</h2>
          <p className="mb-4 mt-1 text-sm text-muted">Si te da igual, te mostramos todos los horarios libres.</p>
          <Tarjeta className="divide-y divide-line overflow-hidden">
            {elegibles.length > 1 && (
              <OpcionProfesional
                titulo="Sin preferencia"
                detalle="Cualquier profesional disponible"
                activo={profesional === null}
                inicial={<Users className="size-5" />}
                onClick={() => {
                  setProfesional(null);
                  setInicio(null);
                  setPaso("horario");
                }}
              />
            )}
            {elegibles.map((p) => (
              <OpcionProfesional
                key={p.id}
                titulo={nombreProfesional(p)}
                detalle={p.especialidad ?? undefined}
                activo={profesional?.id === p.id}
                color={p.color}
                inicial={p.nombre.charAt(0)}
                onClick={() => {
                  setProfesional(p);
                  setInicio(null);
                  setPaso("horario");
                }}
              />
            ))}
          </Tarjeta>
          {elegibles.length === 0 && <Vacio titulo="Sin profesionales disponibles" texto="Comunícate con el consultorio para agendar este tratamiento." />}
        </div>
      )}

      {paso === "horario" && servicio && profesional !== undefined && (
        <div className="aparecer">
          <h2 className="text-xl font-semibold tracking-tight">¿Cuándo te queda bien?</h2>
          <p className="mb-4 mt-1 text-sm text-muted">
            Solo ves los horarios en los que {profesional ? `${profesional.titulo === "Dra." ? "la" : "el"} ${nombreProfesional(profesional)}` : "algún profesional"} está libre
            {servicio.duracion_min ? ` durante ${duracionTexto(servicio.duracion_min)}` : ""}.
          </p>
          <Tarjeta className="p-4 sm:p-5">
            <SelectorHorario
              slug={slug}
              servicioId={servicio.id}
              profesionalId={profesional?.id ?? null}
              tz={tz}
              diasMax={consultorio.dias_anticipacion_max}
              valor={inicio}
              onElegir={(i) => {
                setInicio(i);
                setPaso("datos");
              }}
            />
          </Tarjeta>
        </div>
      )}

      {paso === "datos" && servicio && inicio && (
        <div className="aparecer">
          <h2 className="text-xl font-semibold tracking-tight">Tus datos</h2>
          <p className="mb-4 mt-1 text-sm text-muted">Para confirmarte la cita y recordártela.</p>
          <Tarjeta className="space-y-4 p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Nombre del paciente">
                <Entrada value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} autoComplete="name" placeholder="Nombre y apellido" />
              </Campo>
              <Campo etiqueta="Teléfono / WhatsApp">
                <Entrada value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value })} inputMode="tel" autoComplete="tel" placeholder="10 dígitos" />
              </Campo>
            </div>
            <Campo etiqueta="Correo (opcional)">
              <Entrada type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" />
            </Campo>
            <div>
              <p className="mb-2 text-[13px] font-medium text-zinc-700">¿Es tu primera visita a este consultorio?</p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { v: true, t: "Sí, es la primera" },
                  { v: false, t: "No, ya he venido" },
                ].map((o) => (
                  <button
                    key={String(o.v)}
                    type="button"
                    onClick={() => setPrimeraVez(o.v)}
                    aria-pressed={primeraVez === o.v}
                    className={cx(
                      "h-11 rounded-xl text-sm font-medium ring-1 transition",
                      primeraVez === o.v ? "bg-brand text-brand-ink ring-brand" : "bg-white text-zinc-700 ring-line hover:ring-zinc-300",
                    )}
                  >
                    {o.t}
                  </button>
                ))}
              </div>
            </div>
            <Campo etiqueta="Motivo de la consulta (opcional)">
              <Area value={f.notas} onChange={(e) => setF({ ...f, notas: e.target.value })} placeholder="Solo lo necesario: molestia, sensibilidad, revisión de rutina…" />
            </Campo>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-zinc-50 p-3.5 ring-1 ring-line">
              <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[var(--brand)]" />
              <span className="text-[13px] leading-relaxed text-zinc-700">
                Autorizo de forma expresa que {LEGAL.responsable} (<EnlaceOsCore />) trate mis datos personales y mis datos de salud (tratamiento y
                motivo de consulta) solo para agendar y atender mi cita en este consultorio y avisarme sobre ella. Si agendo por un menor de edad,
                declaro ser su madre, padre o tutor. Conforme al{" "}
                <Link href="/privacidad" target="_blank" className="font-medium text-brand underline underline-offset-2">
                  Aviso de privacidad
                </Link>
                .
              </span>
            </label>

            {error && <Aviso tono="error">{error}</Aviso>}
            <Boton onClick={reservar} cargando={enviando} tam="lg" className="w-full" icono={<Check className="size-5" />}>
              {consultorio.confirmacion_automatica ? "Confirmar cita" : "Solicitar cita"}
            </Boton>
            {!consultorio.confirmacion_automatica && <p className="text-center text-xs text-muted">Tu lugar queda apartado. El consultorio confirmará tu cita.</p>}
            <p className="text-[11px] leading-relaxed text-zinc-400">
              Tus datos no se usan para publicidad. Puedes revocar tu autorización o pedir que se corrijan o borren al {LEGAL.telefono}.
            </p>
          </Tarjeta>
        </div>
      )}
    </MarcoPublico>
  );
}

function OpcionProfesional({
  titulo,
  detalle,
  activo,
  color,
  inicial,
  onClick,
}: {
  titulo: string;
  detalle?: string;
  activo: boolean;
  color?: string;
  inicial: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button onClick={onClick} className={cx("flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-zinc-50", activo && "bg-zinc-50")}>
      <span
        className="grid size-10 shrink-0 place-items-center rounded-full text-[15px] font-semibold text-white"
        style={{ background: color ?? "var(--color-zinc-200)", color: color ? "#fff" : "var(--color-zinc-700)" }}
      >
        {inicial}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium">{titulo}</span>
        {detalle && <span className="block text-sm text-muted">{detalle}</span>}
      </span>
      <ChevronRight className="size-4 text-zinc-300" />
    </button>
  );
}
