"use client";

import { useEffect } from "react";
import { supabase } from "@/lib/supabase";

/**
 * Cierre de sesión por inactividad y por antigüedad.
 *
 * Supabase solo ofrece estos límites en el plan Pro, así que la app los aplica:
 * - Si nadie toca la app durante `minutos`, la sesión se cierra (en todas las pestañas).
 * - Aunque haya actividad, cada 7 días hay que volver a escribir la contraseña.
 * Al cerrar se revoca el token de esa sesión en el servidor (signOut local), así que
 * aunque alguien copie la sesión del navegador, deja de servir.
 */
export const LIMITE_PANEL_MIN = 4 * 60;
export const LIMITE_ADMIN_MIN = 30;
export const MAX_DIAS_SESION = 7;

const CLAVE = "myrac:ultima_actividad";

function leerActividad() {
  try {
    return Number(localStorage.getItem(CLAVE)) || 0;
  } catch {
    return 0;
  }
}

export function marcarActividad() {
  try {
    localStorage.setItem(CLAVE, String(Date.now()));
  } catch {
    /* almacenamiento no disponible */
  }
}

/** Momento (ms) en que la persona escribió su contraseña, leído del token (claim `amr`). */
export function inicioDeSesion(accessToken: string): number | null {
  try {
    const carga = JSON.parse(atob(accessToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    const marcas = ((carga.amr ?? []) as { timestamp?: number }[]).map((a) => a.timestamp ?? 0);
    const t = Math.max(0, ...marcas);
    return t ? t * 1000 : null;
  } catch {
    return null;
  }
}

export function useCierrePorInactividad(minutos: number) {
  useEffect(() => {
    let cerrando = false;

    async function revisar() {
      if (cerrando) return;
      const sb = supabase();
      const { data } = await sb.auth.getSession();
      if (!data.session) return;
      const ahora = Date.now();
      const login = inicioDeSesion(data.session.access_token);
      // La actividad cuenta desde el inicio de sesión: entrar con contraseña ya es actividad.
      const ultima = Math.max(leerActividad(), login ?? 0);
      const inactiva = ultima > 0 && ahora - ultima > minutos * 60e3;
      const caducada = login !== null && ahora - login > MAX_DIAS_SESION * 86400e3;
      if (!inactiva && !caducada) return;
      cerrando = true;
      await sb.auth.signOut({ scope: "local" });
      const motivo = caducada ? "caducada" : "inactividad";
      window.location.replace(`/entrar?motivo=${motivo}&siguiente=${encodeURIComponent(window.location.pathname)}`);
    }

    // Primero revisa (por si la pestaña se quedó abierta toda la noche) y luego marca actividad.
    revisar().then(() => {
      if (!cerrando) marcarActividad();
    });

    let ultimaMarca = 0;
    const alActuar = () => {
      const ahora = Date.now();
      if (ahora - ultimaMarca > 15_000) {
        ultimaMarca = ahora;
        marcarActividad();
      }
    };
    const eventos = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    eventos.forEach((e) => window.addEventListener(e, alActuar, { passive: true }));
    const alVolver = () => {
      if (document.visibilityState === "visible") revisar();
    };
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("focus", alVolver);
    const reloj = window.setInterval(revisar, 60_000);

    return () => {
      eventos.forEach((e) => window.removeEventListener(e, alActuar));
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("focus", alVolver);
      window.clearInterval(reloj);
    };
  }, [minutos]);
}
