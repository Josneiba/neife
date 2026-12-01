import type { Candle } from "../bolsa/motor/types";
import type { Indicador } from "./tipos";

/** Sharpe = (Rp − Rf) ÷ σp, con retornos diarios anualizados. */
export function sharpe(velas: Candle[], tasaLibrePct: number, dias: number, periodosAnio = 252): { sharpe: number; retornoAnual: number; volAnual: number } | null {
  const c = velas.slice(-(dias + 1)).map((k) => k.c);
  if (c.length < 61) return null;
  const r: number[] = [];
  for (let i = 1; i < c.length; i++) r.push(c[i]! / c[i - 1]! - 1);
  const m = r.reduce((a, b) => a + b, 0) / r.length;
  const sd = Math.sqrt(r.reduce((a, b) => a + (b - m) ** 2, 0) / (r.length - 1));
  if (!(sd > 0)) return null;
  const retornoAnual = m * periodosAnio * 100, volAnual = sd * Math.sqrt(periodosAnio) * 100;
  return { sharpe: (retornoAnual - tasaLibrePct) / volAnual, retornoAnual, volAnual };
}

const fmt = (x: number, d = 2) => x.toLocaleString("es-CL", { maximumFractionDigits: d });

/** Indicadores de riesgo del precio a partir de las velas diarias (si existen). */
export function indicadoresPrecio(velas: Candle[] | null, tasaLibrePct: number): Indicador[] {
  const base = { grupo: "precio" as const, formula: "Sharpe = (retorno anual − tasa libre de riesgo) ÷ volatilidad anual", referencia: "Más de 1 bueno, 0,5 a 1 medio, menos de 0,5 bajo. Mide el retorno obtenido por cada unidad de riesgo, no el futuro." };
  return [{ id: "sharpe1", nombre: "Sharpe, último año", dias: 252 }, { id: "sharpe3", nombre: "Sharpe, últimos 3 años", dias: 756 }].map((p) => {
    const x = velas ? sharpe(velas, tasaLibrePct, p.dias) : null;
    if (!x) return { ...base, id: p.id, nombre: p.nombre, calculo: null, valor: null, texto: "sin dato", banda: "sin_dato" as const, lectura: "No hay suficiente historia de precios para calcularlo." };
    const banda = x.sharpe > 1 ? "bien" : x.sharpe >= 0.5 ? "medio" : "mal";
    return { ...base, id: p.id, nombre: p.nombre, calculo: `(${fmt(x.retornoAnual, 1)} % − ${fmt(tasaLibrePct, 1)} %) ÷ ${fmt(x.volAnual, 1)} %`, valor: x.sharpe, texto: fmt(x.sharpe), banda: banda as "bien" | "medio" | "mal", lectura: `Rindió ${fmt(x.retornoAnual, 1)} % anual con una volatilidad de ${fmt(x.volAnual, 1)} %: ${x.sharpe > 1 ? "buen retorno por cada unidad de riesgo" : x.sharpe >= 0.5 ? "retorno aceptable para el riesgo asumido" : "poco retorno para el riesgo asumido"} en ese período.` };
  });
}
