import { GIRO } from "@/giros";

/**
 * Llave pública VAPID de las notificaciones del navegador (pública por diseño).
 * Cada giro tiene su propio par: la privada va en VAPID_PRIVATE_KEY del proyecto de Vercel de ese giro.
 */
const VAPID_POR_GIRO = {
  auto: "BIsv3vaJT6R8v0294bfitL95GzUPGETBAtzGnGgVEkIwesVyeRda9VlbAyflLErVFQU_QB5ChPSe-RFZudrW3XY",
  dental: "BAd-4mnpzIs1qIjDJI4lvuL3pwjM-5jnbFkcXCe4_xLGbUC_ElqwWp0Q1IUp4JrtLrsAdIX_7kdNfq9ZWCYicMw",
} as const;

export const VAPID_PUBLICA = VAPID_POR_GIRO[GIRO.id];
