"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, BellOff, BellRing, MessageCircle, Share, SquarePlus } from "lucide-react";
import { Aviso, Boton, Modal, cx, useAvisos } from "@/components/ui";
import { usePanel } from "@/components/panel-contexto";
import { enlaceWhatsApp, hoyClave, sumarDias } from "@/lib/fechas";
import { supabase } from "@/lib/supabase";
import { VAPID_PUBLICA } from "@/lib/push-publico";
import { armarResumen, type CitaResumen } from "@/lib/resumen";
import { GIRO, T } from "@/giros";

type EstadoPush = "cargando" | "no_soportado" | "ios_instalar" | "bloqueado" | "apagado" | "activo";

function base64AUint8(b64: string) {
  const p = (b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(p), (c) => c.charCodeAt(0));
}

const esIOS = () => typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);
const instalada = () =>
  typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true);

async function registro() {
  return (await navigator.serviceWorker.getRegistration("/")) ?? navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

/** Notificaciones en este dispositivo: estado, activar y desactivar. */
function useNotificaciones(tallerId: string) {
  const [estado, setEstado] = useState<EstadoPush>("cargando");

  const revisar = useCallback(async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      return setEstado(esIOS() && !instalada() ? "ios_instalar" : "no_soportado");
    }
    if (Notification.permission === "denied") return setEstado("bloqueado");
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sub = await reg?.pushManager.getSubscription();
    setEstado(sub && Notification.permission === "granted" ? "activo" : "apagado");
  }, []);

  useEffect(() => {
    void revisar();
  }, [revisar]);

  async function activar() {
    const permiso = await Notification.requestPermission();
    if (permiso !== "granted") return revisar();
    const reg = await registro();
    await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64AUint8(VAPID_PUBLICA) }));
    const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
    const sb = supabase();
    const { data: u } = await sb.auth.getUser();
    await sb.from("avisos_push").delete().eq("endpoint", j.endpoint);
    const { error } = await sb.from("avisos_push").insert({
      auth_user_id: u.user!.id,
      taller_id: tallerId,
      endpoint: j.endpoint,
      p256dh: j.keys.p256dh,
      auth: j.keys.auth,
      dispositivo: navigator.userAgent.slice(0, 200),
    });
    if (error) {
      await sub.unsubscribe();
      throw error;
    }
    await reg.showNotification("Notificaciones activadas", { body: "Te avisaremos aquí cuando llegue una cita nueva.", icon: `${GIRO.iconos}/icon-192.png` });
    await revisar();
  }

  async function desactivar() {
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await supabase().from("avisos_push").delete().eq("endpoint", sub.endpoint);
      await sub.unsubscribe();
    }
    await revisar();
  }

  return { estado, activar, desactivar };
}

/** Botón de campana + ventana con las notificaciones y el resumen del día por WhatsApp. */
export function CentroAvisos({ variante }: { variante: "movil" | "lateral" }) {
  const { taller } = usePanel();
  const [abierto, setAbierto] = useState(false);
  const { estado, activar, desactivar } = useNotificaciones(taller.id);
  const [ocupado, setOcupado] = useState(false);
  const [resumen, setResumen] = useState<ReturnType<typeof armarResumen> | null>(null);
  const avisar = useAvisos();

  // La notificación de las 7 p. m. abre /panel?resumen=1: mostramos el resumen listo para enviar.
  useEffect(() => {
    const u = new URL(window.location.href);
    if (u.searchParams.get("resumen") === "1") {
      setAbierto(true);
      u.searchParams.delete("resumen");
      window.history.replaceState(null, "", u.pathname + u.search);
    }
  }, []);

  useEffect(() => {
    if (!abierto) return;
    const tz = taller.zona_horaria;
    const hoy = hoyClave(tz);
    supabase()
      .from("citas")
      .select("inicio,estado,cliente:clientes(nombre),vehiculo:vehiculos(marca,modelo),servicio:servicios(nombre)" + (GIRO.funciones.profesionales ? ",profesional:profesionales(titulo,nombre)" : ""))
      .eq("taller_id", taller.id)
      .gte("inicio", new Date(Date.now() - 36 * 3600e3).toISOString())
      .lte("inicio", new Date(`${sumarDias(hoy, 60)}T12:00:00Z`).toISOString())
      .order("inicio")
      .then(({ data }) => setResumen(armarResumen((data ?? []) as unknown as CitaResumen[], hoy, tz, taller.nombre)));
  }, [abierto, taller]);

  async function cambiar() {
    setOcupado(true);
    try {
      if (estado === "activo") await desactivar();
      else await activar();
    } catch {
      avisar("No se pudieron activar las notificaciones. Intenta de nuevo.");
    }
    setOcupado(false);
  }

  const activo = estado === "activo";
  const Icono = activo ? BellRing : Bell;

  return (
    <>
      {variante === "movil" ? (
        <button onClick={() => setAbierto(true)} className="relative grid size-9 place-items-center rounded-xl text-zinc-700 hover:bg-zinc-100" aria-label="Avisos y resumen">
          <Icono className="size-5" />
          {estado === "apagado" && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-brand ring-2 ring-white" />}
        </button>
      ) : (
        <button
          onClick={() => setAbierto(true)}
          className="flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-zinc-400 hover:bg-white/5 hover:text-white"
        >
          <Icono className="size-[18px]" /> Avisos y resumen
          {estado === "apagado" && <span className="ml-auto size-2 rounded-full bg-brand" />}
        </button>
      )}

      <Modal abierto={abierto} onCerrar={() => setAbierto(false)} titulo="Avisos y resumen del día">
        <div className="space-y-6">
          <section>
            <h3 className="flex items-center gap-2 font-semibold">
              <Bell className="size-4 text-brand" /> Notificaciones en este dispositivo
            </h3>
            <p className="mt-1 text-sm text-muted">Te avisamos al momento cuando un cliente agenda en línea, y a las 7 p. m. te recordamos enviar el resumen.</p>
            <div className="mt-3">
              {estado === "cargando" ? null : estado === "ios_instalar" ? (
                <Aviso tono="info">
                  <p className="font-medium">En iPhone primero agrega la app a tu pantalla de inicio:</p>
                  <ol className="mt-1.5 list-decimal space-y-1 pl-5">
                    <li>
                      En Safari toca <Share className="inline size-4 align-[-2px]" /> <b>Compartir</b>.
                    </li>
                    <li>
                      Elige <SquarePlus className="inline size-4 align-[-2px]" /> <b>Agregar a inicio</b>.
                    </li>
                    <li>Abre la app desde ese ícono y vuelve aquí para activarlas.</li>
                  </ol>
                </Aviso>
              ) : estado === "no_soportado" ? (
                <Aviso tono="alerta">Este navegador no permite notificaciones. Usa Chrome, Edge o Safari actualizados.</Aviso>
              ) : estado === "bloqueado" ? (
                <Aviso tono="alerta">
                  Las bloqueaste para este sitio. Para activarlas, toca el candado junto a la dirección del sitio → Notificaciones → Permitir, y recarga.
                </Aviso>
              ) : (
                <div className={cx("flex flex-wrap items-center justify-between gap-3 rounded-xl p-3 ring-1", activo ? "bg-emerald-50 ring-emerald-200" : "bg-zinc-50 ring-line")}>
                  <span className="flex items-center gap-2 text-sm font-medium">
                    {activo ? <BellRing className="size-4 text-emerald-700" /> : <BellOff className="size-4 text-muted" />}
                    {activo ? "Activadas en este dispositivo" : "Apagadas en este dispositivo"}
                  </span>
                  <Boton onClick={cambiar} cargando={ocupado} variante={activo ? "secundario" : "primario"} tam="sm">
                    {activo ? "Desactivar" : "Activar notificaciones"}
                  </Boton>
                </div>
              )}
            </div>
          </section>

          <section>
            <h3 className="flex items-center gap-2 font-semibold">
              <MessageCircle className="size-4 text-emerald-600" /> Resumen del día por WhatsApp
            </h3>
            <p className="mt-1 text-sm text-muted">Se abre WhatsApp con el resumen escrito, dirigido al número del {T.negocio} (un chat contigo mismo). Solo toca enviar.</p>
            {resumen ? (
              <>
                <pre className="mt-3 max-h-56 overflow-auto whitespace-pre-wrap rounded-xl bg-zinc-50 p-3 font-sans text-sm ring-1 ring-line">{resumen.texto.replace(/\*/g, "")}</pre>
                {taller.telefono ? (
                  <a
                    href={enlaceWhatsApp(taller.telefono, resumen.texto)}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    <MessageCircle className="size-4" /> Enviar resumen al WhatsApp del {T.negocio}
                  </a>
                ) : (
                  <Aviso tono="alerta" className="mt-3">
                    Agrega el teléfono del {T.negocio} en Configuración para enviarlo.
                  </Aviso>
                )}
              </>
            ) : (
              <p className="mt-3 text-sm text-muted">Preparando resumen…</p>
            )}
          </section>
        </div>
      </Modal>
    </>
  );
}
