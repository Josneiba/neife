/** Períodos mensuales como texto «AAAA-MM». Funciones puras, sin zona horaria (todo en UTC). */

export const esPeriodo = (s: unknown): s is string =>
  typeof s === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(s) && Number(s.slice(0, 4)) >= 2000 && Number(s.slice(0, 4)) <= 2100;

const armar = (anio: number, mes: number): string => `${String(anio).padStart(4, "0")}-${String(mes).padStart(2, "0")}`;

export function sumarMeses(periodo: string, n: number): string {
  const [a, m] = periodo.split("-").map(Number) as [number, number];
  const total = a * 12 + (m - 1) + n;
  return armar(Math.floor(total / 12), (total % 12) + 1);
}

/** Meses desde `a` hasta `b` (positivo si b es posterior). */
export function diferenciaMeses(a: string, b: string): number {
  const [aa, am] = a.split("-").map(Number) as [number, number];
  const [ba, bm] = b.split("-").map(Number) as [number, number];
  return (ba - aa) * 12 + (bm - am);
}

export const periodoDe = (fecha: Date): string => armar(fecha.getUTCFullYear(), fecha.getUTCMonth() + 1);

/** Primer instante del período (UTC), en milisegundos. */
export function inicioPeriodoMs(periodo: string): number {
  const [a, m] = periodo.split("-").map(Number) as [number, number];
  return Date.UTC(a, m - 1, 1);
}

export const rangoPeriodos = (desde: string, cantidad: number): string[] => Array.from({ length: Math.max(0, cantidad) }, (_, i) => sumarMeses(desde, i));

/**
 * Lee un período escrito de varias formas: 2026-03, 2026/3, 03-2026, 3/2026, 2026-03-15 o 15-03-2026 (día-mes-año,
 * como se escribe en Chile). Devuelve null si no se entiende o es imposible.
 */
export function leerPeriodo(crudo: unknown): string | null {
  if (typeof crudo !== "string") return null;
  const t = crudo.trim();
  let a: number, m: number;
  let r: RegExpExecArray | null;
  if ((r = /^(\d{4})[-/](\d{1,2})(?:[-/](\d{1,2}))?$/.exec(t))) {
    a = Number(r[1]);
    m = Number(r[2]);
  } else if ((r = /^(\d{1,2})[-/](\d{4})$/.exec(t))) {
    m = Number(r[1]);
    a = Number(r[2]);
  } else if ((r = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(t))) {
    m = Number(r[2]);
    a = Number(r[3]);
  } else return null;
  if (m < 1 || m > 12 || a < 2000 || a > 2100) return null;
  return armar(a, m);
}
