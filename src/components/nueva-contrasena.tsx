"use client";

import Link from "next/link";
import { MIN_CONTRASENA, RequisitosContrasena, errorContrasena } from "@/components/requisitos-contrasena";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { KeyRound } from "lucide-react";
import { Aviso, Boton, Campo, Cargando, Entrada, Logo } from "@/components/ui";
import { mensajeError, supabase } from "@/lib/supabase";
import { marcarActividad } from "@/lib/sesion";

/**
 * Pantalla a la que lleva el correo de "Olvidé mi contraseña".
 * Acepta los formatos de enlace de Supabase:
 *  - #access_token=…&type=recovery → el que usa la app; funciona en cualquier dispositivo.
 *  - ?token_hash=…&type=recovery  → para plantillas de correo propias (con SMTP propio).
 *  - ?code=…                      → solo en el mismo navegador donde se pidió el cambio.
 */
// Se lee al cargar el módulo, antes de crear el cliente de Supabase: el cliente principal
// (flujo PKCE) intenta procesar y limpia el #… de la dirección al iniciarse.
const HASH_INICIAL = typeof window !== "undefined" ? window.location.hash.slice(1) : "";

export function NuevaContrasena() {
  const router = useRouter();
  const params = useSearchParams();
  const [estado, setEstado] = useState<"verificando" | "listo" | "invalido">("verificando");
  const [clave, setClave] = useState("");
  const [repetir, setRepetir] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const hash = new URLSearchParams(HASH_INICIAL || window.location.hash.slice(1));
    const sb = supabase();
    let vivo = true;
    (async () => {
      const tokenHash = params.get("token_hash");
      const code = params.get("code");
      // Formato de enlace directo (sirve en cualquier dispositivo): #access_token=…&refresh_token=…&type=recovery
      const enlaceError = hash.get("error_description") || params.get("error_description");
      if (enlaceError) return setEstado("invalido");
      if (hash.get("access_token") && hash.get("refresh_token")) {
        const { error } = await sb.auth.setSession({
          access_token: hash.get("access_token")!,
          refresh_token: hash.get("refresh_token")!,
        });
        // Quita los tokens de la barra de direcciones.
        window.history.replaceState(null, "", window.location.pathname);
        if (!vivo) return;
        if (error) return setEstado("invalido");
      } else if (tokenHash) {
        const { error } = await sb.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" });
        if (!vivo) return;
        if (error) return setEstado("invalido");
      } else if (code) {
        // El cliente puede haber hecho el intercambio solo; si no, lo intentamos.
        const { data } = await sb.auth.getSession();
        if (!data.session) {
          const { error } = await sb.auth.exchangeCodeForSession(code);
          if (!vivo) return;
          if (error) return setEstado("invalido");
        }
      }
      const { data } = await sb.auth.getSession();
      if (!vivo) return;
      setEstado(data.session ? "listo" : "invalido");
    })();
    return () => {
      vivo = false;
    };
  }, [params]);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const debil = errorContrasena(clave);
    if (debil) return setError(debil);
    if (clave !== repetir) return setError("Las contraseñas no coinciden.");
    setGuardando(true);
    const { error } = await supabase().auth.updateUser({ password: clave });
    setGuardando(false);
    if (error) {
      const t = error.message ?? "";
      return setError(t.includes("different from the old") ? "Elige una contraseña distinta a la anterior." : mensajeError(error));
    }
    marcarActividad();
    router.replace("/panel");
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-zinc-50 px-6 py-10">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 inline-block">
          <Logo />
        </Link>
        {estado === "verificando" && <Cargando className="py-16" />}
        {estado === "invalido" && (
          <div className="space-y-4">
            <h1 className="text-[26px] font-semibold tracking-tight">El enlace ya no sirve</h1>
            <Aviso tono="alerta">
              Caducó, ya se usó o se abrió en un navegador distinto al que lo pidió. Pide uno nuevo y ábrelo en cuanto te
              llegue.
            </Aviso>
            <Link href="/entrar" className="inline-flex rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white">
              Pedir otro enlace
            </Link>
          </div>
        )}
        {estado === "listo" && (
          <form onSubmit={guardar} className="space-y-4">
            <div className="mb-2 grid size-11 place-items-center rounded-xl bg-zinc-900 text-white">
              <KeyRound className="size-5" />
            </div>
            <h1 className="text-[26px] font-semibold tracking-tight">Elige tu nueva contraseña</h1>
            <p className="text-[15px] text-muted">Que sea segura y que no la uses en otro lado.</p>
            <Campo etiqueta="Nueva contraseña">
              <Entrada type="password" value={clave} onChange={(e) => setClave(e.target.value)} minLength={MIN_CONTRASENA} required autoComplete="new-password" autoFocus />
              <RequisitosContrasena clave={clave} />
            </Campo>
            <Campo etiqueta="Escríbela otra vez">
              <Entrada type="password" value={repetir} onChange={(e) => setRepetir(e.target.value)} minLength={MIN_CONTRASENA} required autoComplete="new-password" />
            </Campo>
            {error && <Aviso tono="error">{error}</Aviso>}
            <Boton type="submit" variante="oscuro" tam="lg" className="w-full" cargando={guardando}>
              Guardar y entrar
            </Boton>
          </form>
        )}
      </div>
    </div>
  );
}
