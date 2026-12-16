import { CAMPOS, cifrasVacias, type Campo, type Cifras, type Origen } from "./tipos";

/**
 * Cifras oficiales desde SEC EDGAR (gratis, sin clave; la SEC pide un User-Agent con contacto: SEC_USER_AGENT).
 * Cubre empresas que reportan a la SEC (EE. UU. y algunas extranjeras con 10-K). Nunca lanza: devuelve {ok:false,error}.
 */
type Hecho = { end: string; val: number; form?: string; fy?: number; fp?: string; start?: string; filed?: string };
type Facts = { entityName?: string; facts?: Record<string, Record<string, { units?: Record<string, Hecho[]> }>> };

/** Etiquetas XBRL por campo, en orden de preferencia. */
const TAGS: Record<Exclude<Campo, "precio" | "dividendoAccion">, { ns: "us-gaap" | "dei"; tags: string[]; unidad: "USD" | "shares"; tipo: "flujo" | "saldo" }> = {
  acciones: { ns: "dei", tags: ["EntityCommonStockSharesOutstanding"], unidad: "shares", tipo: "saldo" },
  ingresos: { ns: "us-gaap", tags: ["Revenues", "RevenueFromContractWithCustomerExcludingAssessedTax", "SalesRevenueNet", "RevenueFromContractWithCustomerIncludingAssessedTax"], unidad: "USD", tipo: "flujo" },
  ingresosPrev: { ns: "us-gaap", tags: [], unidad: "USD", tipo: "flujo" },
  utilBruta: { ns: "us-gaap", tags: ["GrossProfit"], unidad: "USD", tipo: "flujo" },
  utilOperativa: { ns: "us-gaap", tags: ["OperatingIncomeLoss"], unidad: "USD", tipo: "flujo" },
  utilNeta: { ns: "us-gaap", tags: ["NetIncomeLoss", "ProfitLoss"], unidad: "USD", tipo: "flujo" },
  depreciacion: { ns: "us-gaap", tags: ["DepreciationDepletionAndAmortization", "DepreciationAndAmortization", "DepreciationAmortizationAndAccretionNet"], unidad: "USD", tipo: "flujo" },
  cfo: { ns: "us-gaap", tags: ["NetCashProvidedByUsedInOperatingActivities"], unidad: "USD", tipo: "flujo" },
  capex: { ns: "us-gaap", tags: ["PaymentsToAcquirePropertyPlantAndEquipment", "PaymentsToAcquireProductiveAssets"], unidad: "USD", tipo: "flujo" },
  id: { ns: "us-gaap", tags: ["ResearchAndDevelopmentExpense", "ResearchAndDevelopmentExpenseExcludingAcquiredInProcessCost"], unidad: "USD", tipo: "flujo" },
  caja: { ns: "us-gaap", tags: ["CashAndCashEquivalentsAtCarryingValue", "CashCashEquivalentsAndShortTermInvestments", "CashAndCashEquivalentsAtCarryingValueIncludingRestrictedCash"], unidad: "USD", tipo: "saldo" },
  deuda: { ns: "us-gaap", tags: ["LongTermDebt", "LongTermDebtNoncurrent", "DebtAndCapitalLeaseObligations", "LongTermDebtAndCapitalLeaseObligations"], unidad: "USD", tipo: "saldo" },
  patrimonio: { ns: "us-gaap", tags: ["StockholdersEquity", "StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest"], unidad: "USD", tipo: "saldo" },
  intereses: { ns: "us-gaap", tags: ["InterestExpense", "InterestExpenseDebt", "InterestPaidNet"], unidad: "USD", tipo: "flujo" },
};

const dias = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000;

/** Valores anuales (10-K) ordenados del más reciente al más antiguo, sin duplicar el cierre. */
function anuales(h: Hecho[], tipo: "flujo" | "saldo"): Hecho[] {
  const ok = h.filter((x) => (x.form ? /^10-K|^20-F|^40-F/.test(x.form) : true) && Number.isFinite(x.val) && (tipo === "saldo" || !x.start || (dias(x.start, x.end) > 330 && dias(x.start, x.end) < 400)));
  const porCierre = new Map<string, Hecho>();
  for (const x of ok) {
    const p = porCierre.get(x.end);
    if (!p || (x.filed ?? "") > (p.filed ?? "")) porCierre.set(x.end, x);
  }
  return [...porCierre.values()].sort((a, b) => (a.end < b.end ? 1 : -1));
}

type DefEtiqueta = { ns: "us-gaap" | "dei"; tags: string[]; unidad: "USD" | "shares"; tipo: "flujo" | "saldo" };
/** Acciones diluidas promedio del año: una sola cifra consolidada, sirve para empresas con varias clases de acciones. */
const ACCIONES_DILUIDAS: DefEtiqueta = { ns: "us-gaap", tags: ["WeightedAverageNumberOfDilutedSharesOutstanding"], unidad: "shares", tipo: "flujo" };

function mejor(f: Facts, campo: keyof typeof TAGS): { val: number; prev: number | null; tag: string; end: string } | null {
  return mejorDef(f, TAGS[campo]);
}

function mejorDef(f: Facts, def: DefEtiqueta): { val: number; prev: number | null; tag: string; end: string } | null {
  const base = f.facts?.[def.ns] ?? {};
  let ganador: { val: number; prev: number | null; tag: string; end: string } | null = null;
  for (const tag of def.tags) {
    const u = base[tag]?.units?.[def.unidad];
    if (!u?.length) continue;
    const a = anuales(u, def.tipo);
    if (!a.length) continue;
    const cand = { val: a[0]!.val, prev: a[1] ? a[1].val : null, tag, end: a[0]!.end };
    // Entre etiquetas equivalentes, gana la que reportó más recientemente.
    if (!ganador || cand.end > ganador.end) ganador = cand;
  }
  return ganador;
}

export type ResultadoSec = { ok: true; nombre: string; cierre: string | null; cifras: Cifras; origen: Origen; faltan: Campo[] } | { ok: false; error: string };

/** Convierte el JSON `companyfacts` de la SEC en cifras (millones de US$). Pura, para poder probarla sin red. */
export function cifrasDesdeSec(f: Facts): ResultadoSec {
  if (!f || typeof f !== "object" || !f.facts) return { ok: false, error: "La SEC no entregó cifras para esa empresa." };
  const cifras = cifrasVacias();
  const origen: Origen = {};
  let cierre: string | null = null;
  const M = 1_000_000;
  for (const campo of Object.keys(TAGS) as (keyof typeof TAGS)[]) {
    if (campo === "ingresosPrev") continue;
    const m = mejor(f, campo);
    if (!m) continue;
    let v = m.val;
    if (campo === "capex" || campo === "intereses") v = Math.abs(v);
    cifras[campo] = campo === "acciones" ? v / M : v / M;
    origen[campo] = `SEC · ${m.tag} · cierre ${m.end}`;
    if (campo === "ingresos") {
      cierre = m.end;
      if (m.prev !== null) { cifras.ingresosPrev = m.prev / M; origen.ingresosPrev = `SEC · ${m.tag} · año anterior`; }
    }
  }
  // Empresas con varias clases de acciones (Alphabet, Meta, Visa…) declaran en «dei» solo UNA clase: el valor de mercado
  // saldría a la mitad. Si las acciones diluidas del año son bastante más que esa cifra, se usan estas.
  const dil = mejorDef(f, ACCIONES_DILUIDAS);
  if (dil && cifras.acciones !== null && dil.val / M > cifras.acciones * 1.3) {
    cifras.acciones = dil.val / M;
    origen.acciones = `SEC · ${dil.tag} · cierre ${dil.end} (varias clases de acciones)`;
  }
  if (cifras.utilOperativa === null && cifras.utilNeta === null && cifras.ingresos === null) return { ok: false, error: "No se encontraron estados financieros anuales de esa empresa en la SEC." };
  const faltan = CAMPOS.filter((c) => cifras[c] === null && c !== "precio" && c !== "dividendoAccion");
  return { ok: true, nombre: f.entityName ?? "", cierre, cifras, origen, faltan };
}

const TICKER_VALIDO = /^[A-Za-z]{1,5}([.-][A-Za-z])?$/;
const SEC_CONTACTO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function userAgentSec(): string | null {
  const configurado = process.env.SEC_USER_AGENT?.trim();
  if (configurado) {
    const email = /[^\s()<>"']+@[^\s()<>"']+\.[^\s()<>"']+/.exec(configurado);
    return configurado.length <= 256 && email ? configurado : null;
  }

  const contacto = process.env.CONTACT_EMAIL?.trim();
  return contacto && SEC_CONTACTO_VALIDO.test(contacto) ? `Neife (contacto: ${contacto})` : null;
}

async function getJson(url: string, ms = 12000): Promise<unknown> {
  const userAgent = userAgentSec();
  if (!userAgent) throw new Error("Falta configurar SEC_USER_AGENT con un nombre de aplicación y un correo de contacto válido.");
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { headers: { "User-Agent": userAgent, Accept: "application/json" }, signal: ctrl.signal, next: { revalidate: 3600 } } as RequestInit);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); }
}

type TickerRow = { cik_str: number; ticker: string; title: string };
function esTickerRow(x: unknown): x is TickerRow {
  if (typeof x !== "object" || x === null) return false;
  const fila = x as Record<string, unknown>;
  return typeof fila.cik_str === "number" && Number.isSafeInteger(fila.cik_str) && fila.cik_str > 0 &&
    typeof fila.ticker === "string" && typeof fila.title === "string";
}

/** Busca el CIK por ticker. */
export async function buscarCik(ticker: string): Promise<{ cik: string; nombre: string } | null> {
  if (!TICKER_VALIDO.test(ticker)) return null;
  const respuesta = await getJson("https://www.sec.gov/files/company_tickers.json");
  if (typeof respuesta !== "object" || respuesta === null || Array.isArray(respuesta)) return null;
  const filas = Object.values(respuesta).filter(esTickerRow);
  const t = ticker.toUpperCase().replace(".", "-");
  const fila = filas.find((x) => x.ticker.toUpperCase() === t);
  return fila ? { cik: String(fila.cik_str).padStart(10, "0"), nombre: fila.title } : null;
}

/** Trae las cifras más recientes de una empresa por ticker. Nunca lanza. */
export async function traerCifras(ticker: string): Promise<ResultadoSec> {
  if (!userAgentSec()) {
    return { ok: false, error: "Para consultar la SEC configura SEC_USER_AGENT con el nombre de la aplicación y un correo de contacto válido; también puedes ingresar las cifras manualmente." };
  }
  try {
    const t = ticker.trim();
    if (!TICKER_VALIDO.test(t)) return { ok: false, error: "Escribe el símbolo de la acción, por ejemplo AAPL o NVDA." };
    const c = await buscarCik(t);
    if (!c) return { ok: false, error: `No encontré «${t.toUpperCase()}» en la SEC (solo empresas que reportan en EE. UU.). Puedes escribir las cifras a mano.` };
    const r = cifrasDesdeSec((await getJson(`https://data.sec.gov/api/xbrl/companyfacts/CIK${c.cik}.json`, 20000)) as Facts);
    return r.ok ? { ...r, nombre: r.nombre || c.nombre } : r;
  } catch {
    return { ok: false, error: "No pude consultar la SEC ahora. Puedes escribir las cifras a mano." };
  }
}
