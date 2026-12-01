import type { Candle } from "./motor/types";
import type { Horizonte } from "./tipos";
import { TF_15M, TF_1D } from "./tipos";

/** Velas FICTICIAS y deterministas para ver cómo funciona la página sin conexión. Siempre se rotulan «demostración». */
export function velasDemo(horizonte: Horizonte, ahora: number): { velas: Candle[]; tfMs: number } {
  const tfMs = horizonte === "intradia" ? TF_15M : TF_1D;
  const n = horizonte === "intradia" ? 1500 : horizonte === "swing" ? 900 : 2200;
  let s = 20260101;
  const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
  const fin = Math.floor(ahora / tfMs) * tfMs;
  const out: Candle[] = [];
  let p = 100;
  for (let i = 0; i < n; i++) {
    const o = p, mov = (rnd() - 0.5) * (rnd() > 0.92 ? 6 : 1.6) + Math.sin(i / 37) * 0.15 + 0.02;
    const c = Math.max(5, o + mov);
    out.push({ t: fin - (n - i) * tfMs, o, h: Math.max(o, c) + rnd() * 0.7, l: Math.min(o, c) - rnd() * 0.7, c, v: 50 + rnd() * 100 });
    p = c;
  }
  return { velas: out, tfMs };
}
