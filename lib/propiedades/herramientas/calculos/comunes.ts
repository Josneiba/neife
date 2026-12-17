import { leerNumero } from "../formato";
import type { Entrada } from "../tipos";

export const num = (e: Entrada, id: string): number | null => leerNumero(e[id] as string | number | null | undefined);
export const txt = (e: Entrada, id: string): string => (typeof e[id] === "string" ? (e[id] as string).trim() : "");
export const bool = (e: Entrada, id: string, defecto = false): boolean => (typeof e[id] === "boolean" ? (e[id] as boolean) : defecto);
export const filas = (e: Entrada, id: string): Record<string, unknown>[] => (Array.isArray(e[id]) ? (e[id] as Record<string, unknown>[]) : []);

/** Mediana de una lista (vacía → NaN). */
export function mediana(xs: number[]): number {
  if (xs.length === 0) return Number.NaN;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export const AVISO_ORIENTACION =
  "Orientación general, no asesoría jurídica ni tributaria. Si hay montos o plazos importantes en juego, consulta a un abogado.";
