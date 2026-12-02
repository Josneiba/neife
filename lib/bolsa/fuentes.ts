import { cleanCandles, closedOnly } from "./motor/candles";
import type { Candle } from "./motor/types";
import type { FuenteId, FuenteInfo, Horizonte, MetaActivo, Mercado, ResultadoVelas, VelasOk } from "./tipos";
import { TF_15M, TF_1D } from "./tipos";

/**
 * Datos de mercado gratuitos, pedidos SIEMPRE desde el servidor (la clave, si existe, nunca llega al navegador).
 * Nada de esto guarda datos de la persona. Los términos de cada proveedor están en BOLSA.md: revísalos antes de publicar.
 */
export const FUENTES: Record<FuenteId, FuenteInfo> = {
  binance: { id: "binance", nombre: "Binance (datos públicos de mercado)", mercados: ["cripto"], intradia: true, nota: "Pares spot, p. ej. BTCUSDT.", url: "https://developers.binance.com/docs/binance-spot-api-docs/faqs/market_data_only" },
  coinbase: { id: "coinbase", nombre: "Coinbase Exchange (datos públicos)", mercados: ["cripto"], intradia: true, nota: "Pares como BTC-USD.", url: "https://docs.cdp.coinbase.com/exchange/reference/exchangerestproxyproducts-getproductcandles" },
  stooq: { id: "stooq", nombre: "Stooq (velas diarias)", mercados: ["accion", "etf"], intradia: false, nota: "Acciones y ETF de EE. UU. con datos diarios, p. ej. AAPL, SPY.", url: "https://stooq.com" },
  yahoo: { id: "yahoo", nombre: "Yahoo Finance (datos públicos)", mercados: ["accion", "etf", "divisa", "materia", "indice"], intradia: true, nota: "Historial público: acciones y ETF de casi todas las bolsas, divisas, materias primas e índices; la cotización puede tener retraso.", url: "https://finance.yahoo.com" },
};

export const SIMBOLO_VALIDO = /^[A-Za-z0-9.=\/\-_^]{1,20}$/;
export const esFuente = (x: unknown): x is FuenteId => typeof x === "string" && Object.prototype.hasOwnProperty.call(FUENTES, x);
export const esMercado = (x: unknown): x is Mercado => x === "cripto" || x === "accion" || x === "etf" || x === "divisa" || x === "materia" || x === "indice";
export const esHorizonte = (x: unknown): x is Horizonte => x === "intradia" || x === "swing" || x === "largo";

export type ResultadoVelasConRespaldo =
  | (VelasOk & { solicitud: { fuente: FuenteInfo; simbolo: string; simboloUsado: string; alternativa: boolean } })
  | { ok: false; fuentesIntentadas: FuenteInfo[] };

export function alternativaCripto(fuente: FuenteId, simbolo: string): { fuente: FuenteId; simbolo: string } | null {
  const s = simbolo.toUpperCase();
  if (fuente === "binance") {
    const par = /^([A-Z0-9]{2,10})(?:USDT|USDC)$/.exec(s);
    return par ? { fuente: "coinbase", simbolo: `${par[1]}-USD` } : null;
  }
  if (fuente === "coinbase") {
    const par = /^([A-Z0-9]{2,10})-USD$/.exec(s);
    return par ? { fuente: "binance", simbolo: `${par[1]}USDT` } : null;
  }
  return null;
}

/** Cuántas velas se piden según el horizonte. */
export const LIMITE: Record<Horizonte, number> = { intradia: 1800, swing: 1000, largo: 2600 };

// ---------- Analizadores puros (se prueban sin red) ----------

export const parseBinance = (rows: unknown): Candle[] => {
  if (!Array.isArray(rows)) throw new Error("Respuesta inesperada de Binance");
  return rows.map((r: any[]) => ({ t: Number(r[0]), o: +r[1], h: +r[2], l: +r[3], c: +r[4], v: +r[5] }));
};

/** Coinbase devuelve [tiempo(s), mínimo, máximo, apertura, cierre, volumen], de la más nueva a la más antigua. */
export const parseCoinbase = (rows: unknown): Candle[] => {
  if (!Array.isArray(rows)) throw new Error("Respuesta inesperada de Coinbase");
  return rows.map((r: any[]) => ({ t: Number(r[0]) * 1000, o: +r[3], h: +r[2], l: +r[1], c: +r[4], v: +r[5] })).sort((a, b) => a.t - b.t);
};

export const parseStooq = (csv: string): Candle[] => {
  const lineas = csv.trim().split(/\r?\n/);
  if (lineas.length < 2 || !/^date/i.test(lineas[0]!)) throw new Error("Stooq no devolvió datos para ese símbolo");
  const out: Candle[] = [];
  for (const l of lineas.slice(1)) {
    const [d, o, h, lo, c, v] = l.split(",");
    const t = Date.parse(`${d}T00:00:00Z`);
    out.push({ t, o: +o!, h: +h!, l: +lo!, c: +c!, v: v === undefined || v === "" ? 0 : +v });
  }
  return out;
};

function esRegistro(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null;
}

/** Convierte la respuesta pública de Yahoo Finance en velas; no depende del formato HTML de su página. */
export function parseYahoo(payload: unknown): Candle[] {
  if (!esRegistro(payload) || !esRegistro(payload.chart) || !Array.isArray(payload.chart.result)) {
    throw new Error("Yahoo Finance no devolvió un historial de velas.");
  }
  const result = payload.chart.result[0];
  if (!esRegistro(result) || !Array.isArray(result.timestamp) || !esRegistro(result.indicators) || !Array.isArray(result.indicators.quote)) {
    throw new Error("Yahoo Finance no devolvió un historial de velas para ese símbolo.");
  }
  const quote = result.indicators.quote[0];
  if (!esRegistro(quote)) throw new Error("Yahoo Finance no devolvió precios para ese símbolo.");

  const series = ["open", "high", "low", "close", "volume"].map((key) => quote[key]);
  if (!series.slice(0, 4).every(Array.isArray)) throw new Error("Yahoo Finance devolvió velas incompletas.");

  const [open, high, low, close, volume] = series as [unknown[], unknown[], unknown[], unknown[], unknown];
  const velas: Candle[] = [];
  for (let i = 0; i < result.timestamp.length; i++) {
    const t = result.timestamp[i];
    const o = open[i], h = high[i], l = low[i], c = close[i];
    if (![t, o, h, l, c].every((n) => typeof n === "number" && Number.isFinite(n))) continue;
    const v = Array.isArray(volume) && typeof volume[i] === "number" && Number.isFinite(volume[i]) ? volume[i] : 0;
    velas.push({ t: (t as number) * 1000, o: o as number, h: h as number, l: l as number, c: c as number, v });
  }
  if (!velas.length) throw new Error("Yahoo Finance no entregó velas válidas para ese símbolo.");
  return velas;
}

const numeroONulo = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const textoOEn = (x: unknown): string | null => (typeof x === "string" && x.trim() ? x.trim().slice(0, 120) : null);

/** Ficha que Yahoo incluye en la misma respuesta del gráfico (sin pedir nada más). Devuelve null si no viene. */
export function parseYahooMeta(payload: unknown): MetaActivo | null {
  if (!esRegistro(payload) || !esRegistro(payload.chart) || !Array.isArray(payload.chart.result)) return null;
  const m = (payload.chart.result[0] as { meta?: unknown } | undefined)?.meta;
  if (!esRegistro(m)) return null;
  const t = numeroONulo(m.regularMarketTime);
  return {
    nombre: textoOEn(m.longName) ?? textoOEn(m.shortName),
    moneda: textoOEn(m.currency),
    bolsa: textoOEn(m.fullExchangeName) ?? textoOEn(m.exchangeName),
    tipo: textoOEn(m.instrumentType),
    precio: numeroONulo(m.regularMarketPrice),
    precioT: t === null ? null : t * 1000,
    max52: numeroONulo(m.fiftyTwoWeekHigh), min52: numeroONulo(m.fiftyTwoWeekLow),
    maxDia: numeroONulo(m.regularMarketDayHigh), minDia: numeroONulo(m.regularMarketDayLow),
    volumen: numeroONulo(m.regularMarketVolume),
  };
}

// ---------- Red ----------

async function pedir(url: string, tipo: "json" | "texto", signal: AbortSignal): Promise<any> {
  try {
    const r = await fetch(url, { signal, next: { revalidate: 300 } });
    if (!r.ok) throw new Error(`El proveedor respondió HTTP ${r.status}`);
    return tipo === "json" ? await r.json() : await r.text();
  } catch (e) {
    if (signal.aborted) throw new Error("El proveedor tardó demasiado en responder");
    throw e instanceof Error && e.message.startsWith("El proveedor") ? e : new Error("No se pudo conectar con el proveedor de datos");
  }
}

async function binance(simbolo: string, tf: "5m" | "15m" | "1d", limite: number, signal: AbortSignal): Promise<Candle[]> {
  const out: Candle[] = [];
  let fin: number | undefined;
  while (out.length < limite) {
    const n = Math.min(1000, limite - out.length);
    const page = parseBinance(await pedir(`https://data-api.binance.vision/api/v3/klines?symbol=${encodeURIComponent(simbolo.toUpperCase())}&interval=${tf}&limit=${n}${fin ? `&endTime=${fin}` : ""}`, "json", signal));
    if (!page.length) break;
    out.unshift(...page);
    if (page.length < n) break;
    fin = page[0]!.t - 1;
  }
  return out;
}

async function coinbase(simbolo: string, tf: "5m" | "15m" | "1d", limite: number, signal: AbortSignal): Promise<Candle[]> {
  const gran = tf === "5m" ? 300 : tf === "15m" ? 900 : 86400;
  const out: Candle[] = [];
  let fin = Date.now();
  for (let i = 0; i < 12 && out.length < limite; i++) {
    const ini = fin - 300 * gran * 1000;
    const page = parseCoinbase(await pedir(`https://api.exchange.coinbase.com/products/${encodeURIComponent(simbolo.toUpperCase())}/candles?granularity=${gran}&start=${new Date(ini).toISOString()}&end=${new Date(fin).toISOString()}`, "json", signal));
    if (!page.length) break;
    out.unshift(...page);
    fin = ini;
  }
  return out.slice(-limite);
}

async function stooq(simbolo: string, signal: AbortSignal): Promise<Candle[]> {
  const s = simbolo.toLowerCase();
  return parseStooq(await pedir(`https://stooq.com/q/d/l/?s=${encodeURIComponent(s.includes(".") ? s : `${s}.us`)}&i=d`, "texto", signal));
}

async function yahoo(simbolo: string, horizonte: Horizonte | "dia", signal: AbortSignal): Promise<{ velas: Candle[]; meta: MetaActivo | null }> {
  const interval = horizonte === "dia" ? "5m" : horizonte === "intradia" ? "15m" : "1d";
  const range = horizonte === "dia" ? "5d" : horizonte === "intradia" ? "60d" : horizonte === "largo" ? "10y" : "5y";
  const url = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(simbolo.toUpperCase())}`);
  url.searchParams.set("interval", interval);
  url.searchParams.set("range", range);
  const cuerpo = await pedir(url.href, "json", signal);
  return { velas: parseYahoo(cuerpo), meta: parseYahooMeta(cuerpo) };
}

/** Pide, limpia y devuelve velas CERRADAS. Nunca lanza: cualquier falla vuelve como `{ok:false, error}` en español. */
export async function traerVelas(fuente: FuenteId, simbolo: string, horizonte: Horizonte, mercado: Mercado, ahora = Date.now()): Promise<ResultadoVelas> {
  if (!esFuente(fuente)) return { ok: false, error: "La fuente seleccionada no es válida." };
  const info = FUENTES[fuente];
  if (!SIMBOLO_VALIDO.test(simbolo)) return { ok: false, error: "El símbolo solo puede tener letras, números, punto, guion o guion bajo (máximo 20)." };
  if (!info.mercados.includes(mercado)) return { ok: false, error: `${info.nombre} no cubre ese tipo de activo.` };
  if (horizonte === "intradia" && !info.intradia) return { ok: false, error: `${info.nombre} solo entrega velas diarias: elige «días a semanas» o «largo plazo».` };
  const tf = horizonte === "intradia" ? "15m" : "1d";
  const tfMs = tf === "15m" ? TF_15M : TF_1D;
  const control = new AbortController();
  const tiempo = setTimeout(() => control.abort(), 12_000);
  try {
    const limite = LIMITE[horizonte];
    let meta: MetaActivo | null = null;
    let crudas: Candle[];
    if (fuente === "binance") crudas = await binance(simbolo, tf, limite, control.signal);
    else if (fuente === "coinbase") crudas = await coinbase(simbolo, tf, limite, control.signal);
    else if (fuente === "stooq") crudas = await stooq(simbolo, control.signal);
    else ({ velas: crudas, meta } = await yahoo(simbolo, horizonte, control.signal));
    const q = cleanCandles(crudas, tfMs, mercado === "cripto" ? "continuo" : "bursatil");
    const velas = closedOnly(q.candles, tfMs, ahora).slice(-limite);
    if (velas.length < 60) return { ok: false, error: `Solo llegaron ${velas.length} velas cerradas; no alcanzan para analizar.` };
    return { ok: true, velas, tfMs, calidad: { invalidas: q.invalid, duplicadas: q.duplicates, huecos: q.gaps, velasFaltantes: q.missingBars }, fuente: info, obtenidoEn: ahora, meta };
  } catch (e) {
    return { ok: false, error: control.signal.aborted ? "El proveedor tardó demasiado en responder" : e instanceof Error ? e.message : "Falló la consulta de datos" };
  } finally {
    clearTimeout(tiempo);
  }
}

/** Reintenta con el otro proveedor público solo para pares cripto compatibles. */
export async function traerVelasConRespaldo(fuente: FuenteId, simbolo: string, horizonte: Horizonte, mercado: Mercado, ahora = Date.now()): Promise<ResultadoVelasConRespaldo> {
  const principal = await traerVelas(fuente, simbolo, horizonte, mercado, ahora);
  if (principal.ok) {
    return { ...principal, solicitud: { fuente: principal.fuente, simbolo, simboloUsado: simbolo, alternativa: false } };
  }

  const alternativa = mercado === "cripto"
    ? alternativaCripto(fuente, simbolo)
    : (mercado === "accion" || mercado === "etf") && horizonte !== "intradia" && !/\.[A-Za-z]{1,3}$/.test(simbolo)
      ? { fuente: fuente === "yahoo" ? "stooq" as const : "yahoo" as const, simbolo }
      : null;
  if (!alternativa) return { ok: false, fuentesIntentadas: [FUENTES[fuente]] };

  const respaldo = await traerVelas(alternativa.fuente, alternativa.simbolo, horizonte, mercado, ahora);
  if (!respaldo.ok) return { ok: false, fuentesIntentadas: [FUENTES[fuente], FUENTES[alternativa.fuente]] };

  return {
    ...respaldo,
    solicitud: { fuente: FUENTES[fuente], simbolo, simboloUsado: alternativa.simbolo, alternativa: true },
  };
}

/** Velas de 5 minutos de los últimos días para el motor de day trading (solo velas cerradas; la cotización viva va en `meta`). */
export async function traerVelasDia(fuente: FuenteId, simbolo: string, mercado: Mercado, ahora = Date.now()): Promise<ResultadoVelas> {
  if (!esFuente(fuente)) return { ok: false, error: "La fuente seleccionada no es válida." };
  const info = FUENTES[fuente];
  if (!SIMBOLO_VALIDO.test(simbolo)) return { ok: false, error: "El símbolo no es válido." };
  if (!info.mercados.includes(mercado) || !info.intradia) return { ok: false, error: `${info.nombre} no entrega velas de 5 minutos para este activo.` };
  const tfMs = 300_000;
  const control = new AbortController();
  const tiempo = setTimeout(() => control.abort(), 10_000);
  try {
    let meta: MetaActivo | null = null;
    let crudas: Candle[];
    if (fuente === "binance") crudas = await binance(simbolo, "5m", 600, control.signal);
    else if (fuente === "coinbase") crudas = await coinbase(simbolo, "5m", 600, control.signal);
    else if (fuente === "yahoo") ({ velas: crudas, meta } = await yahoo(simbolo, "dia", control.signal));
    else return { ok: false, error: "Esta fuente no entrega velas intradía." };
    const q = cleanCandles(crudas, tfMs, mercado === "cripto" ? "continuo" : "bursatil");
    const velas = closedOnly(q.candles, tfMs, ahora).slice(-600);
    if (velas.length < 40) return { ok: false, error: `Solo llegaron ${velas.length} velas de 5 minutos; no alcanzan para evaluar el día.` };
    return { ok: true, velas, tfMs, calidad: { invalidas: q.invalid, duplicadas: q.duplicates, huecos: q.gaps, velasFaltantes: q.missingBars }, fuente: info, obtenidoEn: ahora, meta };
  } catch (e) {
    return { ok: false, error: control.signal.aborted ? "El proveedor tardó demasiado en responder" : e instanceof Error ? e.message : "Falló la consulta de datos" };
  } finally {
    clearTimeout(tiempo);
  }
}
