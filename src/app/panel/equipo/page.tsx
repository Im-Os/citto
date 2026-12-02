"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy, KeyRound, MessageCircle, UserPlus, X } from "lucide-react";
import { usePanel } from "@/components/panel-contexto";
import { Aviso, Boton, Campo, Cargando, EncabezadoPagina, Entrada, Selector, Tarjeta, useAvisos } from "@/components/ui";
import { ROLES } from "@/lib/estados";
import { mensajeError, supabase } from "@/lib/supabase";
import type { Rol } from "@/lib/tipos";
import { GIRO, T } from "@/giros";

type Miembro = { auth_user_id: string; nombre: string; email: string; rol: Rol };

export default function Equipo() {
  const { taller, esDueno, usuario } = usePanel();
  const avisar = useAvisos();
  const [lista, setLista] = useState<Miembro[] | null>(null);
  const [email, setEmail] = useState("");
  const [rol, setRol] = useState<Rol>("recepcion");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const { data, error } = await supabase().rpc("equipo_taller", { p_taller_id: taller.id });
    if (error) avisar(mensajeError(error), "error");
    setLista((data ?? []) as Miembro[]);
  }, [taller.id, avisar]);
  useEffect(() => {
    cargar();
  }, [cargar]);

  async function agregar(correo: string, r: Rol, silencioso = false) {
    setError(null);
    setGuardando(true);
    const { error } = await supabase().rpc("agregar_miembro", { p_taller_id: taller.id, p_email: correo, p_rol: r });
    setGuardando(false);
    if (error) {
      if (silencioso) return avisar(mensajeError(error), "error");
      return setError(mensajeError(error));
    }
    if (!silencioso) {
      setEmail("");
      avisar("Persona agregada al equipo");
    }
    cargar();
  }

  async function quitar(m: Miembro) {
    if (!confirm(`¿Quitar a ${m.nombre} del equipo?`)) return;
    const { error } = await supabase().rpc("quitar_miembro", { p_taller_id: taller.id, p_user: m.auth_user_id });
    if (error) return avisar(mensajeError(error), "error");
    cargar();
  }

  const registro = typeof window !== "undefined" ? `${window.location.origin}/registro` : "/registro";

  return (
    <div className="max-w-3xl">
      <EncabezadoPagina titulo="Equipo" descripcion={`Quién puede ver la agenda y operar el ${T.negocio}.`} />

      {esDueno && <InvitarConCodigo tallerId={taller.id} tallerNombre={taller.nombre} />}

      {esDueno && (
        <Tarjeta className="mb-6 space-y-4 p-5">
          <h2 className="font-semibold">O agrega a alguien que ya tiene cuenta</h2>
          <p className="text-sm text-muted">
            Si la persona ya creó su cuenta, escribe su correo. Para crearla puede usar este enlace:{" "}
            <button
              onClick={() => {
                navigator.clipboard.writeText(registro);
                avisar("Enlace copiado");
              }}
              className="inline-flex items-center gap-1 font-medium text-zinc-900 hover:underline"
            >
              {registro.replace(/^https?:\/\//, "")} <Copy className="size-3.5" />
            </button>
          </p>
          <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end">
            <Campo etiqueta="Correo de su cuenta">
              <Entrada type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="persona@correo.com" />
            </Campo>
            <Campo etiqueta="Rol">
              <Selector value={rol} onChange={(e) => setRol(e.target.value as Rol)}>
                {(Object.keys(ROLES) as Rol[]).map((r) => (
                  <option key={r} value={r}>
                    {ROLES[r].etiqueta}
                  </option>
                ))}
              </Selector>
            </Campo>
            <Boton onClick={() => agregar(email, rol)} cargando={guardando} disabled={!email.includes("@")} variante="oscuro" icono={<UserPlus className="size-4" />}>
              Agregar
            </Boton>
          </div>
          {error && <Aviso tono="error">{error}</Aviso>}
        </Tarjeta>
      )}

      {!lista ? (
        <Cargando />
      ) : (
        <Tarjeta className="divide-y divide-line">
          {lista.map((m) => (
            <div key={m.auth_user_id} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
              <span className="grid size-10 place-items-center rounded-full bg-zinc-100 text-sm font-semibold text-zinc-700">{m.nombre.slice(0, 1).toUpperCase()}</span>
              <div className="min-w-0 flex-1 basis-48">
                <p className="break-words font-medium leading-snug">
                  {m.nombre} {m.auth_user_id === usuario.id && <span className="text-sm font-normal text-muted">(tú)</span>}
                </p>
                <p className="break-all text-sm text-muted">{m.email}</p>
              </div>
              {esDueno && m.auth_user_id !== usuario.id ? (
                <>
                  <Selector value={m.rol} onChange={(e) => agregar(m.email, e.target.value as Rol, true)} className="h-10 w-40 text-sm">
                    {(Object.keys(ROLES) as Rol[]).map((r) => (
                      <option key={r} value={r}>
                        {ROLES[r].etiqueta}
                      </option>
                    ))}
                  </Selector>
                  <button onClick={() => quitar(m)} className="grid size-8 place-items-center rounded-lg text-zinc-400 hover:bg-rose-50 hover:text-rose-600" aria-label="Quitar">
                    <X className="size-4" />
                  </button>
                </>
              ) : (
                <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-700">{ROLES[m.rol].etiqueta}</span>
              )}
            </div>
          ))}
        </Tarjeta>
      )}

      <div className="mt-6 grid gap-2 text-sm text-muted sm:grid-cols-3">
        {(Object.keys(ROLES) as Rol[]).map((r) => (
          <p key={r}>
            <span className="font-medium text-zinc-800">{ROLES[r].etiqueta}:</span> {ROLES[r].descripcion}.
          </p>
        ))}
      </div>
    </div>
  );
}

type Codigo = { codigo: string; rol: Rol; creado_en: string; expira_en: string };

/** El dueño crea un código de un solo uso (7 días) y lo manda por WhatsApp. */
function InvitarConCodigo({ tallerId, tallerNombre }: { tallerId: string; tallerNombre: string }) {
  const avisar = useAvisos();
  const [rol, setRol] = useState<Rol>("recepcion");
  const [creando, setCreando] = useState(false);
  const [nuevo, setNuevo] = useState<Codigo | null>(null);
  const [codigos, setCodigos] = useState<Codigo[]>([]);

  const cargar = useCallback(async () => {
    const { data } = await supabase().rpc("codigos_equipo", { p_taller_id: tallerId });
    setCodigos((data ?? []) as Codigo[]);
  }, [tallerId]);
  useEffect(() => {
    cargar();
  }, [cargar]);

  async function crear() {
    setCreando(true);
    const { data, error } = await supabase().rpc("crear_codigo_equipo", { p_taller_id: tallerId, p_rol: rol });
    setCreando(false);
    if (error) return avisar(mensajeError(error), "error");
    setNuevo({ codigo: String(data), rol, creado_en: new Date().toISOString(), expira_en: "" });
    cargar();
  }

  async function cancelar(c: Codigo) {
    if (!confirm(`¿Cancelar el código ${c.codigo}? Ya no se podrá usar.`)) return;
    const { error } = await supabase().rpc("cancelar_codigo_equipo", { p_taller_id: tallerId, p_codigo: c.codigo });
    if (error) return avisar(mensajeError(error), "error");
    if (nuevo?.codigo === c.codigo) setNuevo(null);
    cargar();
  }

  const origen = typeof window !== "undefined" ? window.location.origin : "";
  const mensaje = (c: Codigo) =>
    `Hola, te invito al equipo de ${tallerNombre} en ${GIRO.producto} como ${ROLES[c.rol].etiqueta.toLowerCase()}.\n\n` +
    `1. Crea tu cuenta aquí: ${origen}/registro\n` +
    `2. Elige "Tengo un código de acceso" y escribe:\n\n${c.codigo}\n\n` +
    `El código sirve una sola vez durante 7 días.`;
  const fecha = (iso: string) => new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short" }).format(new Date(iso));

  return (
    <Tarjeta className="mb-6 space-y-4 p-5">
      <div>
        <h2 className="flex items-center gap-2 font-semibold">
          <KeyRound className="size-4 text-brand" /> Invitar con código
        </h2>
        <p className="mt-1 text-sm text-muted">
          Crea un código y mándalo por WhatsApp. La persona crea su cuenta, elige <strong>“Tengo un código de acceso”</strong> y lo
          escribe. Sirve una sola vez durante 7 días.
        </p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <Campo etiqueta="Rol" className="w-full sm:w-48">
          <Selector value={rol} onChange={(e) => setRol(e.target.value as Rol)}>
            {(Object.keys(ROLES) as Rol[]).map((r) => (
              <option key={r} value={r}>
                {ROLES[r].etiqueta}
              </option>
            ))}
          </Selector>
        </Campo>
        <Boton onClick={crear} cargando={creando} variante="oscuro" icono={<KeyRound className="size-4" />}>
          Crear código
        </Boton>
      </div>

      {nuevo && (
        <div className="space-y-3 rounded-2xl bg-zinc-950 p-4 text-white">
          <p className="text-sm text-zinc-400">Código para {ROLES[nuevo.rol].etiqueta.toLowerCase()}:</p>
          <p className="break-all font-mono text-2xl font-semibold tracking-wider">{nuevo.codigo}</p>
          <div className="flex flex-wrap gap-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(mensaje(nuevo))}`}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="size-4" /> Enviar por WhatsApp
            </a>
            <button
              onClick={() => {
                navigator.clipboard.writeText(nuevo.codigo);
                avisar("Código copiado");
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-medium hover:bg-white/20"
            >
              <Copy className="size-4" /> Copiar código
            </button>
          </div>
        </div>
      )}

      {codigos.length > 0 && (
        <div className="divide-y divide-line rounded-xl ring-1 ring-line">
          {codigos.map((c) => (
            <div key={c.codigo} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 text-sm">
              <code className="break-all font-mono font-semibold">{c.codigo}</code>
              <span className="text-muted">
                {ROLES[c.rol].etiqueta} · vence {fecha(c.expira_en)}
              </span>
              <button onClick={() => cancelar(c)} className="ml-auto text-sm font-medium text-rose-600 hover:underline">
                Cancelar
              </button>
            </div>
          ))}
        </div>
      )}
    </Tarjeta>
  );
}
