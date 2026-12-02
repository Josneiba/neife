import { buscarCatalogo, clave } from "./catalogo";
import type { Mercado } from "./tipos";
import { buscarTradingView } from "./tradingview";

/**
 * Búsqueda de activos por nombre. Primero el catálogo propio (oro, dólar, cobre, S&P 500, Falabella…) y, para todo lo
 * demás, el buscador público de Yahoo Finance (sin clave). Todo falla en silencio: si Yahoo no responde, quedan las
 * sugerencias del catálogo. Solo se llama a direcciones fijas; lo que escribe la persona va como parámetro codificado.
 */
export type Sugerencia = { simbolo: string; nombre: string; mercado: Mercado; detalle: string; origen: "catalogo" | "yahoo" | "tradingview" };
export type NoticiaCruda = { titulo: string; fuente: string; fecha: number | null; url: string };
export type CotizacionYahoo = { simbolo: string; nombre: string; mercado: Mercado; bolsa: string | null; sector: string | null; industria: string | null };

export const ETIQUETA_MERCADO: Record<Mercado, string> = { accion: "Acción", etf: "ETF", cripto: "Cripto", divisa: "Divisa", materia: "Materia prima", indice: "Índice" };

const UA = "Mozilla/5.0 (compatible; NeifeBot/1.0; herramienta educativa)";
const registro = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const texto = (x: unknown, max = 160): string | null => (typeof x === "string" && x.trim() ? x.trim().slice(0, max) : null);

const TIPOS_YAHOO: Record<string, Mercado> = { EQUITY: "accion", ETF: "etf", MUTUALFUND: "etf", CRYPTOCURRENCY: "cripto", CURRENCY: "divisa", FUTURE: "materia", INDEX: "indice" };

/** Lee la respuesta de `v1/finance/search`. Ignora lo que no entiende (opciones, tipos raros). */
export function parseYahooBusqueda(payload: unknown): { cotizaciones: CotizacionYahoo[]; noticias: NoticiaCruda[] } {
  const out = { cotizaciones: [] as CotizacionYahoo[], noticias: [] as NoticiaCruda[] };
  if (!registro(payload)) return out;
  if (Array.isArray(payload.quotes)) {
    for (const q of payload.quotes) {
      if (!registro(q)) continue;
      const simbolo = texto(q.symbol, 24);
      const mercado = TIPOS_YAHOO[String(q.quoteType ?? "").toUpperCase()];
      if (!simbolo || !mercado || !/^[A-Za-z0-9.=^\-_/]{1,24}$/.test(simbolo)) continue;
      out.cotizaciones.push({
        simbolo, mercado, nombre: texto(q.longname) ?? texto(q.shortname) ?? simbolo,
        bolsa: texto(q.exchDisp, 40) ?? texto(q.exchange, 40), sector: texto(q.sectorDisp ?? q.sector, 60), industria: texto(q.industryDisp ?? q.industry, 80),
      });
    }
  }
  if (Array.isArray(payload.news)) {
    for (const n of payload.news) {
      if (!registro(n)) continue;
      const titulo = texto(n.title, 220), url = texto(n.link, 600);
      if (!titulo || !url || !/^https:\/\//i.test(url)) continue;
      const t = typeof n.providerPublishTime === "number" ? n.providerPublishTime * 1000 : null;
      out.noticias.push({ titulo, url, fuente: texto(n.publisher, 60) ?? "Yahoo Finance", fecha: t });
    }
  }
  return out;
}

export async function pedirJson(url: string, ms = 6000, revalidar = 600): Promise<unknown> {
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), ms);
  try {
    const r = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" }, signal: control.signal, next: { revalidate: revalidar } });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function buscarYahoo(q: string, opciones: { noticias?: number } = {}): Promise<{ cotizaciones: CotizacionYahoo[]; noticias: NoticiaCruda[] }> {
  const url = new URL("https://query1.finance.yahoo.com/v1/finance/search");
  url.searchParams.set("q", q.slice(0, 60));
  url.searchParams.set("quotesCount", "8");
  url.searchParams.set("newsCount", String(opciones.noticias ?? 0));
  url.searchParams.set("lang", "es-US");
  return parseYahooBusqueda(await pedirJson(url.href));
}

/** Sugerencias del catálogo, sin red. */
export function sugerenciasLocales(q: string, n = 8): Sugerencia[] {
  return buscarCatalogo(q, n).map((x) => ({ simbolo: x.simbolo, nombre: x.nombre, mercado: x.mercado, detalle: x.grupo, origen: "catalogo" as const }));
}

/** Catálogo primero, Yahoo después y TradingView como respaldo cuando quedan pocas opciones; sin repetir símbolos. */
export async function sugerencias(q: string): Promise<Sugerencia[]> {
  const locales = sugerenciasLocales(q, 6);
  const { cotizaciones } = await buscarYahoo(q);
  const consulta = clave(q);
  const terminos = q.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter((x) => x.length > 1);
  const relevantes = cotizaciones.filter((c) => {
    const texto = clave(`${c.simbolo} ${c.nombre}`);
    return texto.includes(consulta) || (terminos.length > 1 && terminos.every((x) => texto.includes(x)));
  });
  const vistos = new Set(locales.map((s) => s.simbolo.toUpperCase()));
  const remotas: Sugerencia[] = [];
  for (const c of relevantes) {
    if (vistos.has(c.simbolo.toUpperCase())) continue;
    vistos.add(c.simbolo.toUpperCase());
    remotas.push({ simbolo: c.simbolo, nombre: c.nombre, mercado: c.mercado, detalle: c.bolsa ?? ETIQUETA_MERCADO[c.mercado], origen: "yahoo" });
  }
  const todas = [...locales, ...remotas];
  if (todas.length < 5) {
    for (const t of await buscarTradingView(q, 6)) {
      const id = t.simbolo.toUpperCase();
      if (vistos.has(id)) continue;
      vistos.add(id);
      todas.push({ simbolo: t.simbolo, nombre: t.nombre, mercado: t.mercado, detalle: `${t.detalle} · TradingView`, origen: "tradingview" });
    }
  }
  return todas.slice(0, 10);
}
