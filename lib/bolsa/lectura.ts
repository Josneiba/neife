import { aggregate, TF_MS } from "./motor/candles";
import { backtest } from "./motor/backtest";
import { DEFAULT_CONFIG, type Config } from "./motor/config";
import { runEngine, type EngineInput } from "./motor/engine";
import { Structure } from "./motor/structure";
import type { Candle, Trend } from "./motor/types";
import type { Mercado } from "./tipos";

/**
 * Lecturas puras de velas cerradas. Describen qué hizo el precio y qué escenario condicional cumple las reglas;
 * no emiten órdenes ni recomendaciones. Cada número sale de las velas que se muestran, y el «respaldo» repite las
 * mismas reglas sobre el historial cargado para ver qué pasó en el pasado (con comisiones y deslizamiento).
 */

export type Sesgo = Trend;
export type Escenario = {
  estado: "confirmado" | "en_formacion" | "sin_escenario";
  direccion: "alcista" | "bajista" | null;
  disparador: string | null;
  zonaInteres: number | null;
  invalidacion: number | null;
  referencias: { precio: number; r: number; origen: string }[];
  condiciones: { nombre: string; cumplida: boolean; obligatoria: boolean; detalle: string }[];
};
export type Respaldo = {
  casos: number; ganados: number; tasaGanados: number; expectativaR: number; factorBeneficio: number | null; caidaMaxPct: number;
  muestraSuficiente: boolean; fuera: { casos: number; expectativaR: number } | null; supuestos: string;
};
export type LecturaCorto = {
  marco: "intradia" | "swing"; tfMs: number; n: number; ultima: Candle; atr: number; atrPct: number; atrRelativo: number;
  sesgoSuperior: Sesgo; sesgoMedio: Sesgo; sesgoLocal: Sesgo;
  eventos: { tipo: string; direccion: "alcista" | "bajista"; t: number; nivel: number; hace: number }[];
  barridos: { direccion: "alcista" | "bajista"; t: number; nivel: number; origen: string; hace: number }[];
  zonas: { tipo: "FVG" | "bloque"; direccion: "alcista" | "bajista"; arriba: number; abajo: number; distanciaAtr: number; desde: number }[];
  maxSwing: number | null; minSwing: number | null;
  escenario: Escenario; respaldo: Respaldo;
};
export type LecturaLargo = {
  n: number; desde: number; hasta: number; anios: number; ultimo: number;
  sma50: number | null; sma200: number | null; vsSma200Pct: number | null; sma50Sobre200: boolean | null;
  cruce: { tipo: "dorado" | "de la muerte"; hace: number } | null;
  ret: { m3: number | null; m6: number | null; m12: number | null };
  max52: number; min52: number; desdeMax52Pct: number;
  volAnualPct: number | null; caidaMaxPct: number; caidaActualPct: number;
  ventanas12m: { n: number; positivasFrac: number; peorPct: number; mejorPct: number; medianaPct: number } | null;
  semanal: { sesgo: Sesgo; ultimoEvento: { tipo: string; direccion: "alcista" | "bajista"; nivel: number } | null } | null;
  dividendo: { porAccion: number; rendimientoPct: number } | null;
};


// ---------- Textos del motor, en español ----------

const n4 = (x: number) => x.toLocaleString("es-CL", { maximumFractionDigits: x < 10 ? 4 : 2 });
const SESGO_ES: Record<string, string> = { bull: "alcista", bear: "bajista", range: "lateral" };
const SESION: Record<string, string> = { asia: "Asia", london: "Londres", "new york": "Nueva York" };

/** «Previous day high» → «máximo del día anterior»; «Equal highs» → «máximos iguales». */
export function nivelEs(etq: string): string {
  const e = etq.trim().toLowerCase();
  const prev = /^previous (day|week|(asia|london|new york) session) (high|low)$/.exec(e);
  if (prev) {
    const lado = prev[3] === "high" ? "máximo" : "mínimo";
    if (prev[1] === "day") return `${lado} del día anterior`;
    if (prev[1] === "week") return `${lado} de la semana anterior`;
    return `${lado} de la sesión de ${SESION[prev[2]!]}`;
  }
  return ({ "equal highs": "máximos iguales", "equal lows": "mínimos iguales", "swing high": "máximo de oscilación", "swing low": "mínimo de oscilación", "prior swing high": "máximo de oscilación previo", "prior swing low": "mínimo de oscilación previo" } as Record<string, string>)[e] ?? etq;
}

export function disparadorEs(t: string): string {
  const sw = /^Sweep of (.+) ([\d.]+)$/.exec(t);
  if (sw) return `barrido de ${nivelEs(sw[1]!)} (${n4(Number(sw[2]))})`;
  const br = /^(BOS|CHoCH|MSS) through ([\d.]+)$/.exec(t);
  if (br) return `ruptura ${br[1]} del nivel ${n4(Number(br[2]))}`;
  return t;
}

const NOMBRE: Record<string, string> = {
  Trigger: "Disparador", "Bias or reversal": "Sesgo del marco superior", "Structure agreement": "Acuerdo del marco medio", Displacement: "Vela de impulso",
  "Valid structural stop": "Nivel de invalidación válido", "Reward to risk": "Relación beneficio/riesgo", "HTF bias aligned": "Marco superior alineado",
  "Structure timeframe aligned": "Marco medio alineado", "Liquidity sweep": "Barrido de liquidez", "Fair value gap": "Hueco de valor (FVG)",
  "Order block nearby": "Bloque de órdenes cercano", "Volume above average": "Volumen sobre el promedio", "Minimum score": "Puntaje mínimo",
};

function detalleEs(nombre: string, d: string): string {
  const m = (re: RegExp) => re.exec(d);
  let x: RegExpExecArray | null;
  switch (nombre) {
    case "Trigger": return disparadorEs(d);
    case "Bias or reversal": return (x = m(/is (bull|bear|range)/)) ? `El marco ${d.startsWith("Higher") ? "superior" : "del gráfico"} es ${SESGO_ES[x[1]!]}${d.includes("reversal allowed") ? "; se permite reversión tras barrido" : ""}` : d;
    case "Structure agreement": return (x = m(/is (bull|bear|range)/)) ? `El marco medio es ${SESGO_ES[x[1]!]}` : d;
    case "Displacement": return (x = m(/>= ([\d.]+) ATR and >= ([\d.]+)% of range, closing (up|down)/)) ? `Cuerpo de al menos ${n4(Number(x[1]))} ATR y ${n4(Number(x[2]))} % del rango, cerrando ${x[3] === "up" ? "al alza" : "a la baja"}` : d;
    case "Valid structural stop": return (x = m(/([\d.]+) ATR \(allowed ([\d.]+)-([\d.]+)\)/)) ? `Distancia al nivel de invalidación: ${n4(Number(x[1]))} ATR (permitido de ${x[2]} a ${x[3]})` : d;
    case "Reward to risk": return (x = m(/Best target ([\d.]+)R \(minimum ([\d.]+)R\)/)) ? `Mejor nivel de referencia: ${n4(Number(x[1]))} R (mínimo ${x[2]} R)` : d.replace("No qualifying target", "Ningún nivel de referencia califica");
    case "HTF bias aligned": return SESGO_ES[d] ?? d.replace("No higher timeframe selected", "Sin marco superior");
    case "Structure timeframe aligned": return SESGO_ES[d] ?? d;
    case "Liquidity sweep": return "Se tomó liquidez contraria y el precio la rechazó";
    case "Fair value gap": return d === "None in window" ? "Ninguno en la ventana" : d.replace(/[\d.]+/g, (v) => n4(Number(v)));
    case "Order block nearby": return d === "None within 1 ATR" ? "Ninguno a menos de 1 ATR" : d.replace(/[\d.]+/g, (v) => n4(Number(v)));
    case "Volume above average": return d === "No volume data" ? "Sin datos de volumen" : (x = m(/([\d.]+)x/)) ? `${n4(Number(x[1]))} veces el promedio de 20 velas` : d;
    default: return d;
  }
}

const condicionEs = (c: { name: string; met: boolean; mandatory: boolean; detail: string }) => ({ nombre: NOMBRE[c.name] ?? c.name, cumplida: c.met, obligatoria: c.mandatory, detalle: detalleEs(c.name, c.detail) });

const dir = (d: "long" | "short"): "alcista" | "bajista" => (d === "long" ? "alcista" : "bajista");
const redondeo = (x: number, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
export const COMISION: Record<Mercado, number> = { cripto: 0.001, accion: 0.0005, etf: 0.0005, divisa: 0.0003, materia: 0.0005, indice: 0.0005 };
export const DESLIZAMIENTO_BPS = 5;
export const MUESTRA_MINIMA = 30;

/** Configuración del estudio. Niveles de referencia = máximos/mínimos y niveles de liquidez reales, no múltiplos inventados. */
export const CONFIG_BOLSA: Config = { ...DEFAULT_CONFIG, targetMode: "liquidity", minRR: 1.5, entryMode: "retrace" };

export function leerCorto(velas: Candle[], tfMs: number, marco: "intradia" | "swing", mercado: Mercado, cfg: Config = CONFIG_BOLSA): LecturaCorto {
  const ultimoT = velas[velas.length - 1]!.t + tfMs;
  const marcos = marco === "intradia" ? { mtf: 36e5, htf: 144e5 } : { mtf: 0, htf: TF_MS["1w"]! };
  const input: EngineInput = {
    tfMs, cfg,
    htf: { candles: aggregate(velas, marcos.htf, ultimoT), tfMs: marcos.htf },
    ...(marcos.mtf ? { mtf: { candles: aggregate(velas, marcos.mtf, ultimoT), tfMs: marcos.mtf } } : {}),
  };
  const eng = runEngine(velas, input);
  const n = velas.length, ultima = velas[n - 1]!;
  const atr = eng.atrs[n - 1] ?? NaN;
  const recientes = eng.atrs.slice(-100).filter(Number.isFinite).sort((a, b) => a - b);
  const mediana = recientes[Math.floor(recientes.length / 2)] ?? atr;

  const zonas = eng.zones
    .filter((z) => z.invalidatedAt === undefined && z.mitigatedAt === undefined)
    .map((z) => ({ tipo: (z.kind === "fvg" ? "FVG" : "bloque") as "FVG" | "bloque", direccion: dir(z.dir), arriba: z.top, abajo: z.bottom, distanciaAtr: Math.abs((z.top + z.bottom) / 2 - ultima.c) / atr, desde: velas[z.i]?.t ?? z.t }))
    .filter((z) => z.distanciaAtr <= 3)
    .sort((a, b) => a.distanciaAtr - b.distanciaAtr)
    .slice(0, 4);

  const a = eng.active;
  let escenario: Escenario;
  if (a) {
    const s = a.signal;
    escenario = { estado: "confirmado", direccion: dir(s.dir), disparador: disparadorEs(s.trigger), zonaInteres: s.entry, invalidacion: a.stop, referencias: s.targets.map((t) => ({ precio: t.price, r: redondeo(t.r), origen: nivelEs(t.source) })), condiciones: s.conditions.map(condicionEs) };
  } else {
    const p = eng.setups().sort((x, y) => Number(y.status === "awaiting") - Number(x.status === "awaiting"))[0];
    escenario = p
      ? { estado: "en_formacion", direccion: dir(p.dir), disparador: disparadorEs(p.trigger), zonaInteres: null, invalidacion: null, referencias: [], condiciones: p.conditions.map(condicionEs) }
      : { estado: "sin_escenario", direccion: null, disparador: null, zonaInteres: null, invalidacion: null, referencias: [], condiciones: [] };
  }

  return {
    marco, tfMs, n, ultima, atr, atrPct: (atr / ultima.c) * 100, atrRelativo: mediana > 0 ? atr / mediana : 1,
    sesgoSuperior: eng.htfBias, sesgoMedio: eng.mtf ? eng.mtf.s.direction : eng.structure.direction, sesgoLocal: eng.structure.direction,
    eventos: eng.structure.events.slice(-4).map((e) => ({ tipo: e.type, direccion: dir(e.dir), t: e.t, nivel: e.level, hace: n - 1 - e.i })),
    barridos: eng.liquidity.sweeps.slice(-3).map((s) => ({ direccion: dir(s.dir), t: s.t, nivel: s.pool.price, origen: nivelEs(s.pool.label), hace: n - 1 - s.i })),
    zonas, maxSwing: eng.structure.lastHigh?.price ?? null, minSwing: eng.structure.lastLow?.price ?? null,
    escenario, respaldo: respaldoHistorico(velas, input, mercado),
  };
}

function respaldoHistorico(velas: Candle[], input: EngineInput, mercado: Mercado): Respaldo {
  const supuestos = `Comisión ${COMISION[mercado] * 100} % por lado y deslizamiento de ${DESLIZAMIENTO_BPS} pb; sin apalancamiento; cada caso mide su resultado en múltiplos del riesgo (R).`;
  if (velas.length < 200) return { casos: 0, ganados: 0, tasaGanados: 0, expectativaR: 0, factorBeneficio: null, caidaMaxPct: 0, muestraSuficiente: false, fuera: null, supuestos };
  const ins = { valuePerPoint: 1, fxToAccount: 1, qtyStep: 1e-8, minQty: 0, feeRate: COMISION[mercado], maxLeverage: 1 };
  const o = { equity: 10000, riskPct: 1, instrument: ins, slippageBps: DESLIZAMIENTO_BPS };
  const r = backtest(velas, input, o);
  const corte = velas[Math.floor(velas.length * 0.7)]!.t;
  const fuera = backtest(velas, input, { ...o, from: corte }).all;
  return {
    casos: r.all.trades, ganados: r.all.wins, tasaGanados: redondeo(r.all.winRate, 1), expectativaR: redondeo(r.all.expectancyR), factorBeneficio: r.all.profitFactor === null ? null : redondeo(r.all.profitFactor),
    caidaMaxPct: redondeo(r.all.maxDrawdownPct, 1), muestraSuficiente: r.all.trades >= MUESTRA_MINIMA,
    fuera: fuera.trades ? { casos: fuera.trades, expectativaR: redondeo(fuera.expectancyR) } : null, supuestos,
  };
}

// ---------- Largo plazo ----------

const sma = (c: number[], p: number): number | null => (c.length >= p ? c.slice(-p).reduce((a, b) => a + b, 0) / p : null);

export function leerLargo(velas: Candle[], mercado: Mercado, dividendoAnual?: number | null): LecturaLargo {
  const c = velas.map((k) => k.c);
  const n = c.length, ult = c[n - 1]!;
  const ppa = mercado === "cripto" ? 365 : 252;
  const s50 = sma(c, 50), s200 = sma(c, 200);

  let cruce: LecturaLargo["cruce"] = null;
  if (n >= 201) {
    let prev: boolean | null = null;
    for (let i = 199; i < n; i++) {
      const a = c.slice(i - 49, i + 1).reduce((x, y) => x + y, 0) / 50, b = c.slice(i - 199, i + 1).reduce((x, y) => x + y, 0) / 200;
      const sobre = a > b;
      if (prev !== null && sobre !== prev) cruce = { tipo: sobre ? "dorado" : "de la muerte", hace: n - 1 - i };
      prev = sobre;
    }
  }
  const retorno = (d: number) => (n > d ? redondeo((ult / c[n - 1 - d]! - 1) * 100, 1) : null);
  const ventana = Math.min(ppa, n);
  const ult52 = velas.slice(-ventana);
  const max52 = Math.max(...ult52.map((k) => k.h)), min52 = Math.min(...ult52.map((k) => k.l));

  const lr: number[] = [];
  for (let i = 1; i < n; i++) lr.push(Math.log(c[i]! / c[i - 1]!));
  const media = lr.reduce((a, b) => a + b, 0) / (lr.length || 1);
  const vol = lr.length > 30 ? Math.sqrt(lr.reduce((a, b) => a + (b - media) ** 2, 0) / (lr.length - 1)) * Math.sqrt(ppa) * 100 : null;

  let pico = c[0]!, caidaMax = 0;
  for (const x of c) { pico = Math.max(pico, x); caidaMax = Math.max(caidaMax, (pico - x) / pico); }

  let ventanas12m: LecturaLargo["ventanas12m"] = null;
  if (n > ppa + 60) {
    const rs: number[] = [];
    for (let i = ppa; i < n; i++) rs.push((c[i]! / c[i - ppa]! - 1) * 100);
    const ord = [...rs].sort((a, b) => a - b);
    ventanas12m = { n: rs.length, positivasFrac: rs.filter((x) => x > 0).length / rs.length, peorPct: redondeo(ord[0]!, 1), mejorPct: redondeo(ord[ord.length - 1]!, 1), medianaPct: redondeo(ord[Math.floor(ord.length / 2)]!, 1) };
  }

  let semanal: LecturaLargo["semanal"] = null;
  const sem = aggregate(velas, TF_MS["1w"]!, velas[n - 1]!.t + 864e5);
  if (sem.length >= 20) {
    const st = new Structure(2, 2, "close");
    for (let i = 0; i < sem.length; i++) st.push(sem, i, null);
    const e = st.events[st.events.length - 1];
    semanal = { sesgo: st.direction, ultimoEvento: e ? { tipo: e.type, direccion: dir(e.dir), nivel: e.level } : null };
  }

  return {
    n, desde: velas[0]!.t, hasta: velas[n - 1]!.t, anios: redondeo((velas[n - 1]!.t - velas[0]!.t) / (365.25 * 864e5), 1), ultimo: ult,
    sma50: s50 === null ? null : redondeo(s50), sma200: s200 === null ? null : redondeo(s200),
    vsSma200Pct: s200 === null ? null : redondeo((ult / s200 - 1) * 100, 1), sma50Sobre200: s50 !== null && s200 !== null ? s50 > s200 : null, cruce,
    ret: { m3: retorno(Math.round(ppa / 4)), m6: retorno(Math.round(ppa / 2)), m12: retorno(ppa) },
    max52, min52, desdeMax52Pct: redondeo((ult / max52 - 1) * 100, 1),
    volAnualPct: vol === null ? null : redondeo(vol, 1), caidaMaxPct: redondeo(caidaMax * 100, 1), caidaActualPct: redondeo((1 - ult / pico) * 100, 1),
    ventanas12m, semanal,
    dividendo: dividendoAnual && dividendoAnual > 0 && Number.isFinite(dividendoAnual) ? { porAccion: dividendoAnual, rendimientoPct: redondeo((dividendoAnual / ult) * 100, 2) } : null,
  };
}
