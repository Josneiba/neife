import { cleanCandles, closedOnly } from "@/lib/bolsa/motor/candles";
import type { Candle } from "@/lib/bolsa/motor/types";
import { parseYahoo, parseYahooMeta } from "@/lib/bolsa/fuentes";
import { TF_1D, type MetaActivo } from "@/lib/bolsa/tipos";
import { crearCacheMemoria } from "@/lib/inversion/cache-memoria";
import { traerCifras } from "@/lib/fundamentos/sec";
import { analizarActivo, type FundamentosSec } from "./analizar";
import { BENCHMARK, UNIVERSO_POR_ID } from "./universo";
import type { Crudo, FalloActivo } from "./tipos";

/**
 * Datos para el ranking, SIEMPRE desde el servidor: precios diarios de 10 años (Yahoo Finance, público) y estados
 * financieros anuales (SEC EDGAR). Cada fuente tiene su caché en memoria: muchas visitas comparten una sola consulta,
 * y si la fuente falla se sigue mostrando el último dato bueno. Nada de esto guarda datos de la persona.
 */
type Historial = { velas: Candle[]; meta: MetaActivo | null };

const cacheHistorial = crearCacheMemoria<Historial>({ ttlMs: 20 * 60_000, rancioMs: 6 * 3_600_000, falloMs: 2 * 60_000, max: 400 });
const cacheSec = crearCacheMemoria<FundamentosSec | { error: string }>({ ttlMs: 12 * 3_600_000, rancioMs: 7 * 86_400_000, falloMs: 10 * 60_000, max: 300 });
const cacheCrudo = crearCacheMemoria<Crudo>({ ttlMs: 20 * 60_000, rancioMs: 3 * 3_600_000, falloMs: 2 * 60_000, max: 400 });

async function descargarHistorial(id: string, cripto: boolean): Promise<Historial | null> {
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), 12_000);
  try {
    const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(id)}?interval=1d&range=10y`, { signal: control.signal, next: { revalidate: 900 } });
    if (!r.ok) return null;
    const cuerpo: unknown = await r.json();
    const q = cleanCandles(parseYahoo(cuerpo), TF_1D, cripto ? "continuo" : "bursatil");
    return { velas: closedOnly(q.candles, TF_1D, Date.now()), meta: parseYahooMeta(cuerpo) };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const historial = async (id: string, cripto: boolean) => (await cacheHistorial.obtener(id, () => descargarHistorial(id, cripto))).valor;

async function fundamentosSec(id: string): Promise<FundamentosSec | { error: string } | null> {
  return (await cacheSec.obtener(id, async () => {
    const r = await traerCifras(id);
    return r.ok ? { cifras: r.cifras, nombre: r.nombre, cierre: r.cierre } : { error: r.error };
  })).valor;
}

/** Hace `trabajo` sobre cada elemento con a lo más `n` a la vez. */
async function conLimite<T, R>(items: T[], n: number, trabajo: (x: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await trabajo(items[k]!); }
  }));
  return out;
}

const diaClave = (): string => new Date().toISOString().slice(0, 10);

/** Analiza una lista de símbolos del universo. Nunca lanza: los que fallan vuelven en `fallos` con el motivo. */
export async function analizarLote(ids: string[]): Promise<{ crudos: Crudo[]; fallos: FalloActivo[] }> {
  const ref = await historial(BENCHMARK.id, false);
  const crudos: Crudo[] = [], fallos: FalloActivo[] = [];
  const dia = diaClave();
  await conLimite(ids, 4, async (id) => {
    const activo = UNIVERSO_POR_ID.get(id);
    if (!activo) { fallos.push({ id, error: "Símbolo fuera del universo." }); return; }
    const c = await cacheCrudo.obtener(`${id}|${dia}`, async () => {
      const [h, sec] = await Promise.all([historial(id, activo.clase === "cripto"), activo.sec ? fundamentosSec(id) : Promise.resolve(null)]);
      if (!h) return null;
      const fund = sec && "cifras" in sec ? sec : null;
      const r = analizarActivo({ activo, velas: h.velas, referencia: ref?.velas ?? [], meta: h.meta, sec: fund, errorSec: sec && "error" in sec ? sec.error : activo.sec ? "No pude consultar la SEC." : null, diaClave: dia });
      return r.ok ? r.crudo : null;
    });
    if (c.valor) { crudos.push(c.valor); return; }
    // Para dar un motivo útil se vuelve a mirar el historial ya en caché.
    const h = await historial(id, activo.clase === "cripto");
    fallos.push({ id, error: h ? `Historial insuficiente (${h.velas.length} velas diarias).` : "Yahoo Finance no entregó datos de este símbolo." });
  });
  return { crudos, fallos };
}
