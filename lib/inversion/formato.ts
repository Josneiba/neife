import type { Probabilidad } from "./simulador";

const MENOS = "\u2212";
const nf = (dec: number) => new Intl.NumberFormat("es-CL", { maximumFractionDigits: dec, minimumFractionDigits: 0 });
const usdFmt = new Intl.NumberFormat("es-CL", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** 0.256 -> "26 %" */
export function porcentaje(x: number, dec = 0): string {
  let t = nf(dec).format(x * 100);
  if (/^-0$/.test(t)) t = "0";
  return `${t.replace("-", MENOS)} %`;
}

/** 0.256 -> "+26 %"; -0.1 -> "−10 %" */
export function conSigno(x: number, dec = 0): string {
  const t = porcentaje(x, dec);
  return x > 0 && !t.startsWith(MENOS) ? `+${t}` : t;
}

export function dolares(x: number): string {
  return usdFmt.format(Math.round(x)).replace("-", MENOS);
}

export function probTexto(p: Probabilidad): string {
  if (p.cota === "mayor") return "más de 99 %";
  if (p.cota === "menor") return "menos de 1 %";
  return porcentaje(p.valor);
}

/** "2026-11-19" -> "19-11-2026" */
export function fechaDMA(iso: string): string {
  return iso.split("-").reverse().join("-");
}
