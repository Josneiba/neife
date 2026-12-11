import { conSigno, porcentaje } from "../inversion/formato";

export { conSigno, porcentaje };

const MENOS = "−";

/** 1234567 -> "$1.234.567"; negativos con signo menos. */
export const clp = (n: number): string => `${n < 0 ? MENOS : ""}$${Math.abs(Math.round(n)).toLocaleString("es-CL")}`;
export const numero = (n: number, dec = 0): string => n.toLocaleString("es-CL", { maximumFractionDigits: dec });

/** "2027-03" -> "marzo 2027" */
export function periodoLargo(p: string): string {
  const [a, m] = p.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(a, m - 1, 1)).toLocaleDateString("es-CL", { month: "long", year: "numeric", timeZone: "UTC" });
}
/** "2027-03" -> "mar 27" */
export function periodoCorto(p: string): string {
  const [a, m] = p.split("-").map(Number) as [number, number];
  return `${new Date(Date.UTC(a, m - 1, 1)).toLocaleDateString("es-CL", { month: "short", timeZone: "UTC" }).replace(".", "")} ${String(a).slice(2)}`;
}
/** "2026-12-06 14:03:00" (UTC, como lo guarda la base) -> "06-12-2026" */
export const fechaCreado = (s: string): string => s.slice(0, 10).split("-").reverse().join("-");
