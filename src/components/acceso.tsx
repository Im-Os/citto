"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { Aviso, Boton, Campo, Entrada, Logo } from "@/components/ui";
import { clienteRecuperacion, mensajeError, supabase } from "@/lib/supabase";
import { LIMITE_PANEL_MIN, MAX_DIAS_SESION, marcarActividad } from "@/lib/sesion";
import { DIAS_PRUEBA, GIRO, T } from "@/giros";
import { TERMINOS, TERMINOS_URL } from "@/lib/legal";
import { MIN_CONTRASENA, RequisitosContrasena, errorContrasena } from "@/components/requisitos-contrasena";

export function FormularioAcceso({ modo }: { modo: "entrar" | "registro" }) {
  const router = useRouter();
  const params = useSearchParams();
  const siguiente = params.get("siguiente");
  // Solo rutas internas: evita redirigir a otro sitio con un enlace manipulado.
  const destino = siguiente && siguiente.startsWith("/") && !siguiente.startsWith("//") ? siguiente : "/panel";
  const motivo = params.get("motivo");
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setCargando(true);
    try {
      const sb = supabase();
      if (modo === "registro") {
        const debil = errorContrasena(clave);
        if (debil) {
          setError(debil);
          return;
        }
        const { data, error } = await sb.auth.signUp({
          email: email.trim(),
          password: clave,
          options: { data: { nombre: nombre.trim(), terminos_version: TERMINOS.version, terminos_aceptados_en: new Date().toISOString() }, emailRedirectTo: `${window.location.origin}/alta` },
        });
        if (error) throw error;
        if (!data.session) {
          setAviso("Te enviamos un correo para confirmar tu cuenta. Ábrelo y sigue el enlace.");
          return;
        }
        marcarActividad();
        router.replace("/alta");
      } else {
        const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: clave });
        if (error) throw error;
        marcarActividad();
        router.replace(destino);
      }
    } catch (err) {
      setError(mensajeError(err));
    } finally {
      setCargando(false);
    }
  }

  async function recuperar() {
    setError(null);
    if (!email.trim()) {
      setError("Escribe tu correo y vuelve a intentarlo.");
      return;
    }
    // Sin PKCE a propósito: así el enlace del correo funciona aunque se abra en otro celular o navegador.
    const { error } = await clienteRecuperacion().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/nueva-contrasena`,
    });
    if (error) setError(mensajeError(error));
    else setAviso("Si el correo está registrado, te llegará un enlace para cambiar tu contraseña.");
  }

  const registro = modo === "registro";
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col px-6 py-6 sm:px-10">
        <Link href="/">
          <Logo />
        </Link>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="text-[28px] font-semibold tracking-tight">{registro ? "Crea tu cuenta" : "Bienvenido de vuelta"}</h1>
          <p className="mt-1.5 text-[15px] text-muted">
            {registro ? `${DIAS_PRUEBA} días gratis. Sin tarjeta.` : `Entra para ver la agenda de tu ${T.negocio}.`}
          </p>

          {!registro && motivo === "inactividad" && (
            <Aviso tono="alerta" className="mt-6">
              Por seguridad cerramos tu sesión tras {LIMITE_PANEL_MIN / 60} horas sin actividad. Vuelve a entrar.
            </Aviso>
          )}
          {!registro && motivo === "caducada" && (
            <Aviso tono="alerta" className="mt-6">
              Por seguridad, cada {MAX_DIAS_SESION} días te pedimos tu contraseña de nuevo.
            </Aviso>
          )}
          <form onSubmit={enviar} className="mt-8 space-y-4">
            {registro && (
              <Campo etiqueta="Tu nombre">
                <Entrada value={nombre} onChange={(e) => setNombre(e.target.value)} required autoComplete="name" placeholder="Nombre y apellido" />
              </Campo>
            )}
            <Campo etiqueta="Correo">
              <Entrada
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                placeholder="tu@correo.com"
              />
            </Campo>
            <Campo etiqueta="Contraseña">
              <Entrada
                type="password"
                value={clave}
                onChange={(e) => setClave(e.target.value)}
                required
                minLength={registro ? MIN_CONTRASENA : 6}
                autoComplete={registro ? "new-password" : "current-password"}
              />
              {registro && <RequisitosContrasena clave={clave} />}
            </Campo>
            {error && <Aviso tono="error">{error}</Aviso>}
            {aviso && <Aviso tono="exito">{aviso}</Aviso>}
            <Boton type="submit" variante="oscuro" tam="lg" className="w-full" cargando={cargando}>
              {registro ? "Crear cuenta" : "Entrar"}
            </Boton>
          </form>

          {registro && (
            <p className="mt-3 text-xs leading-relaxed text-muted">
              Al crear tu cuenta aceptas los{" "}
              <a href={TERMINOS_URL} target="_blank" rel="noopener" className="font-medium text-zinc-700 underline underline-offset-2">
                términos y condiciones
              </a>{" "}
              y el{" "}
              <Link href="/privacidad" target="_blank" className="font-medium text-zinc-700 underline underline-offset-2">
                aviso de privacidad
              </Link>
              .
            </p>
          )}
          <div className="mt-6 space-y-2 text-sm text-muted">
            {registro ? (
              <p>
                ¿Ya tienes cuenta?{" "}
                <Link href="/entrar" className="font-medium text-zinc-900 underline-offset-4 hover:underline">
                  Entrar
                </Link>
              </p>
            ) : (
              <>
                <p>
                  ¿Aún no tienes cuenta?{" "}
                  <Link href="/registro" className="font-medium text-zinc-900 underline-offset-4 hover:underline">
                    Crear cuenta
                  </Link>
                </p>
                <button type="button" onClick={recuperar} className="font-medium text-zinc-700 underline-offset-4 hover:underline">
                  Olvidé mi contraseña
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="relative hidden overflow-hidden bg-zinc-950 lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(70%_60%_at_70%_20%,color-mix(in_srgb,var(--giro)_55%,transparent),transparent_70%)]" />
        <div className="relative flex h-full flex-col justify-end p-12 text-white">
          <p className="max-w-md text-3xl font-semibold leading-tight tracking-tight">
            {GIRO.funciones.bahias ? "La agenda llena, sin saturar el taller." : "La agenda llena, sin empalmar a nadie."}
          </p>
          <p className="mt-4 text-sm text-zinc-400">{GIRO.funciones.bahias ? "Cada cita respeta los cupos de recepción y las bahías que de verdad tienes." : "Cada cita aparta al profesional y el sillón durante lo que dura el tratamiento."}</p>
          <div className="mt-10 grid grid-cols-7 gap-1.5">
            {[1, 1, 0, 1, 1, 0, 1].map((o, i) => (
              <div key={i} className={`h-10 rounded-xl ${o ? "bg-[var(--giro)]" : "bg-white/10"}`} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
