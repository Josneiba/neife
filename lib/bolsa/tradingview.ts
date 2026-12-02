import type { Mercado } from "./tipos";

/**
 * Respaldo de búsqueda con TradingView. Su buscador público conoce muchísimos más símbolos que Yahoo (bolsas de
 * todo el mundo, índices, pares). TradingView no entrega velas gratis, así que cada resultado se traduce al símbolo de
 * Yahoo cuando se puede (Santiago → «.SN», índices → «^…», pares → «…=X»); si no se puede, el activo se muestra
 * en el gráfico de TradingView y se avisa que el análisis automático no tiene datos para él.
 * Todo falla en silencio: sin respuesta, no hay sugerencias de este origen. Solo se llama a una dirección fija.
 */
export type ResultadoTv = {
  /** Símbolo de Yahoo si se pudo traducir; si no, el símbolo de TradingView. */
  simbolo: string;
  yahoo: string | null;
  nombre: string;
  mercado: Mercado;
  /** EXCHANGE:SYMBOL, para el gráfico de TradingView. */
  tv: string;
  detalle: string;
};

const registro = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const texto = (x: unknown, max = 120): string | null => (typeof x === "string" && x.trim() ? x.replace(/<[^>]*>/g, "").trim().slice(0, max) : null);

/** Sufijo de Yahoo por bolsa de TradingView. */
const SUFIJO: Record<string, string> = {
  BCS: ".SN", BME: ".MC", LSE: ".L", XETR: ".DE", FWB: ".F", EURONEXT: ".PA", TSX: ".TO", TSXV: ".V", ASX: ".AX", TSE: ".T",
  HKEX: ".HK", BMFBOVESPA: ".SA", BVMF: ".SA", BMV: ".MX", MIL: ".MI", SIX: ".SW", NSE: ".NS", BSE: ".BO", KRX: ".KS", SSE: ".SS", SZSE: ".SZ",
  BCBA: ".BA", BVC: ".CL", BVL: ".LM", OMXSTO: ".ST", OMXCOP: ".CO", OMXHEX: ".HE", OSL: ".OL", WSE: ".WA", IDX: ".JK", TWSE: ".TW", SGX: ".SI",
};
const EEUU = new Set(["NASDAQ", "NYSE", "AMEX", "NYSEARCA", "NYSEAMERICAN", "ARCA", "BATS", "CBOE", "OTC"]);
const INDICES: Record<string, string> = {
  SPX: "^GSPC", DJI: "^DJI", IXIC: "^IXIC", NDX: "^NDX", RUT: "^RUT", VIX: "^VIX", DAX: "^GDAXI", UKX: "^FTSE", CAC40: "^FCHI", NI225: "^N225",
  HSI: "^HSI", IPSA: "^IPSA", IBOV: "^BVSP", SX5E: "^STOXX50E", NIFTY: "^NSEI", SENSEX: "^BSESN", MERVAL: "^MERV", IPC: "^MXX", TSX: "^GSPTSE",
};
const FUTUROS: Record<string, string> = { GC: "GC=F", SI: "SI=F", HG: "HG=F", CL: "CL=F", NG: "NG=F", PL: "PL=F", PA: "PA=F", ZC: "ZC=F", ZS: "ZS=F", ZW: "ZW=F", KC: "KC=F", SB: "SB=F", BZ: "BZ=F" };
const DIVISAS = /^[A-Z]{6}$/;
const BASES_CRIPTO_USD = /^([A-Z0-9]{2,10})(USD|USDT|USDC)$/;

export function tipoMercado(tipo: string): Mercado | null {
  const t = tipo.toLowerCase();
  if (t === "stock" || t === "dr" || t === "right") return "accion";
  if (t === "fund" || t === "etf") return "etf";
  if (t === "crypto" || t === "bitcoin") return "cripto";
  if (t === "forex" || t === "cfd" ) return "divisa";
  if (t === "index") return "indice";
  if (t === "futures" || t === "commodity") return "materia";
  return null;
}

/** Traduce un símbolo de TradingView al de Yahoo. Devuelve null cuando no hay equivalencia segura. */
export function tvAYahoo(exchange: string, simbolo: string, mercado: Mercado): string | null {
  const ex = exchange.toUpperCase();
  const s = simbolo.toUpperCase();
  if (!/^[A-Z0-9._!&-]{1,20}$/.test(s)) return null;
  if (mercado === "indice") return INDICES[s] ?? null;
  if (mercado === "cripto") {
    const m = BASES_CRIPTO_USD.exec(s);
    return m ? `${m[1]}-USD` : null;
  }
  if (mercado === "divisa") return DIVISAS.test(s) ? `${s}=X` : null;
  if (mercado === "materia") {
    const raiz = s.replace(/[0-9!]+$/, "").replace(/[FGHJKMNQUVXZ]\d{4}$/, "");
    return FUTUROS[raiz] ?? null;
  }
  if (EEUU.has(ex)) return s.replace(/\./g, "-");
  const suf = SUFIJO[ex];
  return suf ? `${s.replace(/\./g, "-")}${suf}` : null;
}

/** Lee las dos formas de respuesta conocidas del buscador: una lista, o {symbols:[…]}. */
export function parseTvBusqueda(payload: unknown, max = 8): ResultadoTv[] {
  const lista = Array.isArray(payload) ? payload : registro(payload) && Array.isArray(payload.symbols) ? payload.symbols : [];
  const out: ResultadoTv[] = [];
  const vistos = new Set<string>();
  for (const x of lista) {
    if (!registro(x)) continue;
    const sim = texto(x.symbol, 30), ex = texto(x.exchange, 30) ?? texto(x.prefix, 30), tipo = texto(x.type, 20);
    const mercado = tipo ? tipoMercado(tipo) : null;
    if (!sim || !ex || !mercado) continue;
    const limpio = sim.replace(/[^A-Za-z0-9._!&-]/g, "");
    if (!limpio) continue;
    const id = `${ex}:${limpio}`.toUpperCase();
    if (vistos.has(id)) continue;
    vistos.add(id);
    const yahoo = tvAYahoo(ex, limpio, mercado);
    const nombre = texto(x.description, 90) ?? limpio;
    const pais = texto(x.country, 4);
    out.push({ simbolo: yahoo ?? limpio, yahoo, nombre, mercado, tv: `${ex}:${limpio}`, detalle: `${ex}${pais ? ` · ${pais}` : ""}` });
    if (out.length >= max) break;
  }
  return out;
}

export async function buscarTradingView(q: string, max = 8): Promise<ResultadoTv[]> {
  const url = new URL("https://symbol-search.tradingview.com/symbol_search/v3/");
  url.searchParams.set("text", q.slice(0, 60));
  url.searchParams.set("hl", "0");
  url.searchParams.set("lang", "es");
  url.searchParams.set("start", "0");
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), 5000);
  try {
    const r = await fetch(url.href, {
      headers: { accept: "application/json", origin: "https://www.tradingview.com", referer: "https://www.tradingview.com/", "user-agent": "Mozilla/5.0 (compatible; NeifeBot/1.0; herramienta educativa)" },
      signal: control.signal, next: { revalidate: 600 },
    });
    if (!r.ok) return [];
    return parseTvBusqueda(await r.json(), max);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}
