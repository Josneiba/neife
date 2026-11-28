import crudo from "../../data/inversion/snapshot.json";
import { esquemaSnapshot, type Snapshot } from "./tipos";

/** Cuántos días de antigüedad se toleran antes de avisar, y antes de ocultar el "mercado de hoy". */
export const DIAS_AVISO = 10;
export const DIAS_OCULTAR_MERCADO = 30;

export type Carga = { ok: true; snapshot: Snapshot } | { ok: false; motivo: string };

let cache: Carga | null = null;

/**
 * Valida el archivo de datos una sola vez. Si no cumple el contrato, la sección queda "no disponible":
 * es preferible no mostrar nada a calcular con datos dañados.
 */
export function cargarSnapshot(): Carga {
  if (cache) return cache;
  const r = esquemaSnapshot.safeParse(crudo);
  cache = r.success ? { ok: true, snapshot: r.data } : { ok: false, motivo: "El archivo de datos de inversión no cumple el formato esperado." };
  return cache;
}
