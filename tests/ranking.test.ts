import test, { describe } from "node:test";
const it = test;
import assert from "node:assert/strict";
import type { Candle } from "../lib/bolsa/motor/types";
import {
  ajustarLogistico, auc, betaDe, brier, crearAzar, desvio, escenarios, maxDrawdown, media, monteCarlo, optimizarCartera,
  percentil, predecirLogistico, proyectarSimplexTope, rangosPercentiles, regresionLineal, resolver, semillaDe, sharpeDe, varCvar,
  covarianzas, encogerCovarianza,
} from "../lib/ranking/matematica";
import { AREAS_ACCION, UNIVERSO, UNIVERSO_POR_ID } from "../lib/ranking/universo";
import { analizarActivo } from "../lib/ranking/analizar";
import { calcularEntrada } from "../lib/ranking/entrada";
import { dcfDesdeCifras, metricasDesdeCifras } from "../lib/ranking/valoracion";
import { clasificar, carteraSugerida, entrenarModelo, puntuar } from "../lib/ranking/puntuar";
import { PESOS_INICIALES, SUPUESTOS_RANKING, type Crudo, type Dcf } from "../lib/ranking/tipos";
import { cifrasVacias, type Cifras } from "../lib/fundamentos/tipos";
import { valorDcf } from "../lib/fundamentos/indicadores";
import { num, pct, pctSigno, veces } from "../components/ranking/formato";

const cerca = (a: number, b: number, tol: number, msg = "") => assert.ok(Math.abs(a - b) <= tol, `${msg} ${a} ≉ ${b} (±${tol})`);
const S = SUPUESTOS_RANKING;

describe("ranking: zona de compra", () => {
  const velas = (): Candle[] => Array.from({ length: 270 }, (_, i) => {
    const c = 100 + i * 0.08 + Math.sin(i / 8) * 1.2;
    return { t: i * 86_400_000, o: c, h: c + 0.6, l: c - 0.6, c, v: 1_000_000 };
  });

  it("calcula una zona, stop y probabilidades de toque coherentes", () => {
    const e = calcularEntrada(velas(), { sigma: 0.3, mediana: 0.12 }, null);
    assert.ok(e);
    assert.ok(e.stop < e.ideal && e.piso < e.ideal && e.ideal < e.techo);
    assert.ok(e.techo <= e.precio);
    assert.ok(e.rrIdeal >= e.params.k);
    assert.equal(e.veredicto, "comprar");
    for (const p of [e.probTecho21, e.probIdeal21, e.probPiso21, ...e.niveles.map((n) => n.prob21)]) {
      assert.ok(p >= 0 && p <= 1);
    }
    assert.equal(e.niveles.find((n) => n.id === "stop")?.precio, e.stop);
  });

  it("aplica el margen de seguridad del DCF al tope y marca esperar si el precio lo supera", () => {
    const dcf: Dcf = {
      valorAccion: 100, upside: 0, margenSeguridad: 0, fcf: 0, g: 0, r: 0, gt: 0, acciones: 1, minimo: 90, maximo: 110,
      matriz: { tasas: [], crecimientos: [], valores: [] },
    };
    const e = calcularEntrada(velas(), { sigma: 0.3, mediana: 0.12 }, dcf);
    assert.ok(e);
    assert.equal(e.topeValor, 85);
    assert.equal(e.techo, 85);
    assert.equal(e.veredicto, "esperar");
  });

  it("omite la zona si falta simulación o el rango diario no tiene movimiento", () => {
    assert.equal(calcularEntrada(velas(), null, null), null);
    const plana = velas().map((v) => ({ ...v, o: 100, h: 100, l: 100, c: 100 }));
    assert.equal(calcularEntrada(plana, { sigma: 0.3, mediana: 0.12 }, null), null);
  });
});

test("ranking: los formateadores aceptan tres decimales para las métricas estadísticas", () => {
  assert.equal(num(0.123456, 3), "0,123");
  assert.equal(pct(0.123456, 3), "12,346 %");
  assert.equal(pctSigno(0.123456, 3), "+12,346 %");
  assert.equal(veces(1.23456, 3), "1,235x");
});

/** Velas diarias de lunes a viernes con caminata aleatoria (mulberry32 + Box-Muller): mismas semillas, mismas velas. */
function velasSinteticas(semilla: number, mu = 0.1, vol = 0.25, anios = 10.4, finT = Date.UTC(2026, 11, 14)): Candle[] {
  const az = crearAzar(semilla);
  const normal = () => Math.sqrt(-2 * Math.log(1 - az())) * Math.cos(2 * Math.PI * az());
  const dias: number[] = [];
  for (let t = finT - anios * 365 * 864e5; t <= finT; t += 864e5) { const d = new Date(t).getUTCDay(); if (d !== 0 && d !== 6) dias.push(t); }
  let p = 100;
  return dias.map((t) => {
    const o = p;
    p = p * Math.exp((mu - vol ** 2 / 2) / 252 + (vol / Math.sqrt(252)) * normal());
    return { t, o, h: Math.max(o, p) * 1.002, l: Math.min(o, p) * 0.998, c: p, v: 1e6 };
  });
}

describe("ranking: matemática", () => {
  it("rangos percentiles: orden, empates y sentido inverso", () => {
    assert.deepEqual(rangosPercentiles([10, 30, 20, null]), [0, 100, 50, null]);
    assert.deepEqual(rangosPercentiles([1, 1, 3]), [25, 25, 100]);
    assert.deepEqual(rangosPercentiles([10, 30, 20], false), [100, 0, 50]);
    assert.deepEqual(rangosPercentiles([5]), [50]);
  });
  it("resuelve sistemas lineales y detecta singulares", () => {
    const x = resolver([[2, 1], [1, 3]], [5, 10])!;
    cerca(x[0]!, 1, 1e-9); cerca(x[1]!, 3, 1e-9);
    assert.equal(resolver([[1, 2], [2, 4]], [1, 2]), null);
  });
  it("regresión lineal recupera los coeficientes verdaderos", () => {
    const az = crearAzar(7);
    const X = Array.from({ length: 500 }, () => [az() * 2 - 1, az() * 2 - 1, az() * 2 - 1]);
    const y = X.map((f) => 0.5 + 2 * f[0]! - 1 * f[1]! + 0.5 * f[2]! + (az() - 0.5) * 0.1);
    const r = regresionLineal(X, y)!;
    [0.5, 2, -1, 0.5].forEach((b, k) => cerca(r.beta[k]!, b, 0.05, `β${k}`));
    assert.ok(r.r2 > 0.98);
  });
  it("logística: aprende el signo correcto, está calibrada y separa (AUC)", () => {
    const az = crearAzar(11);
    const X: number[][] = [], y: Array<0 | 1> = [];
    for (let i = 0; i < 4000; i++) {
      const a = az() * 4 - 2, b = az() * 4 - 2;
      const p = 1 / (1 + Math.exp(-(0.2 + 1.5 * a - 0.8 * b)));
      X.push([a, b]); y.push(az() < p ? 1 : 0);
    }
    const m = ajustarLogistico(X, y, 0.1)!;
    assert.ok(m.convergio);
    assert.ok(m.beta[1]! > 0 && m.beta[2]! < 0);
    const ps = X.map((f) => predecirLogistico(m, f));
    cerca(media(ps), media(y), 0.02, "calibración global");
    assert.ok(auc(ps, y)! > 0.8);
    assert.ok(brier(ps, y) < 0.2);
  });
  it("AUC: separación perfecta = 1, invertida = 0 y azar ≈ 0,5", () => {
    assert.equal(auc([0.1, 0.2, 0.8, 0.9], [0, 0, 1, 1]), 1);
    assert.equal(auc([0.9, 0.8, 0.2, 0.1], [0, 0, 1, 1]), 0);
    const az = crearAzar(3);
    const n = 3000, p = Array.from({ length: n }, () => az()), y = Array.from({ length: n }, () => (az() < 0.5 ? 1 : 0) as 0 | 1);
    cerca(auc(p, y)!, 0.5, 0.04);
  });
  it("semilla estable y generador reproducible", () => {
    assert.equal(semillaDe("AAPL|2026-12-15"), semillaDe("AAPL|2026-12-15"));
    assert.notEqual(semillaDe("AAPL|2026-12-15"), semillaDe("MSFT|2026-12-15"));
    const a = crearAzar(5), b = crearAzar(5);
    assert.equal(a(), b());
  });
  it("drawdown, VaR/CVaR, beta y Sharpe", () => {
    cerca(maxDrawdown([100, 120, 60, 90]), 0.5, 1e-12);
    const r = Array.from({ length: 100 }, (_, i) => (i < 8 ? -0.1 : 0.01));
    const v = varCvar(r, 0.95)!;
    assert.ok(v.cvar >= v.var && v.var > 0);
    const rm = Array.from({ length: 200 }, (_, i) => Math.sin(i) * 0.01);
    cerca(betaDe(rm.map((x) => 1.5 * x), rm)!, 1.5, 1e-9);
    assert.equal(sharpeDe(rm.slice(0, 10), 0.04), null);
  });
});

describe("ranking: Monte Carlo y escenarios", () => {
  const hist = (() => { const az = crearAzar(1); const n = () => Math.sqrt(-2 * Math.log(1 - az())) * Math.cos(2 * Math.PI * az()); return Array.from({ length: 1260 }, () => 0.0005 + 0.012 * n()); })();
  it("la media simulada queda cerca de μ y es reproducible", () => {
    const a = monteCarlo({ historicos: hist, mu: 0.12, sigma: 0.2, caminos: 6000, semilla: 42 })!;
    const b = monteCarlo({ historicos: hist, mu: 0.12, sigma: 0.2, caminos: 6000, semilla: 42 })!;
    assert.equal(a.media, b.media);
    cerca(a.media, 0.12, 0.02, "media");
    cerca(a.desvio, 0.2, 0.05, "desvío");
    assert.ok(a.caidas.every((x) => x >= 0 && x < 1));
  });
  it("más volatilidad → más probabilidad de una caída grande", () => {
    const poca = monteCarlo({ historicos: hist, mu: 0.1, sigma: 0.15, caminos: 4000, semilla: 1 })!;
    const mucha = monteCarlo({ historicos: hist, mu: 0.1, sigma: 0.6, caminos: 4000, semilla: 1 })!;
    const frac = (xs: number[]) => xs.filter((x) => x >= 0.3).length / xs.length;
    assert.ok(frac(mucha.caidas) > frac(poca.caidas) + 0.2);
  });
  it("E(R) = Σ Pi·Ri coincide con el promedio simulado (escenarios 25/50/25)", () => {
    const mc = monteCarlo({ historicos: hist, mu: 0.12, sigma: 0.3, caminos: 4000, semilla: 9 })!;
    const e = escenarios(mc.retornos);
    cerca(e.reduce((s, x) => s + x.prob * x.retorno, 0), mc.media, 1e-9);
    assert.ok(e[0]!.retorno > e[1]!.retorno && e[1]!.retorno > e[2]!.retorno);
  });
  it("rechaza entradas inválidas", () => {
    assert.equal(monteCarlo({ historicos: hist.slice(0, 50), mu: 0.1, sigma: 0.2, semilla: 1 }), null);
    assert.equal(monteCarlo({ historicos: hist, mu: 0.1, sigma: 0, semilla: 1 }), null);
    cerca(percentil([1, 2, 3, 4], 0.5), 2.5, 1e-12);
  });
});

describe("ranking: optimización de cartera", () => {
  it("proyección al simplex con tope: suma 1 y respeta el tope", () => {
    const w = proyectarSimplexTope([5, 1, 0.5, -2, 0.1], 0.4);
    cerca(w.reduce((a, b) => a + b, 0), 1, 1e-9);
    assert.ok(w.every((x) => x >= -1e-12 && x <= 0.4 + 1e-9));
  });
  it("mínima varianza con retorno objetivo: cumple restricciones y mejora al equiponderado", () => {
    const mu = [0.3, 0.22, 0.18, 0.1];
    const sd = [0.45, 0.25, 0.15, 0.1];
    const rho = [[1, 0.1, 0.2, 0], [0.1, 1, 0.3, 0.1], [0.2, 0.3, 1, 0.2], [0, 0.1, 0.2, 1]];
    const cov = rho.map((f, i) => f.map((r, j) => r * sd[i]! * sd[j]!));
    const c = optimizarCartera(mu, cov, { objetivo: 0.18, tope: 0.6, rf: 0.04 });
    cerca(c.pesos.reduce((a, b) => a + b, 0), 1, 1e-6);
    assert.ok(c.pesos.every((w) => w >= -1e-9 && w <= 0.6 + 1e-6));
    assert.ok(c.retorno >= 0.18 - 2e-3, `retorno ${c.retorno}`);
    const eq = [0.25, 0.25, 0.25, 0.25];
    const volEq = Math.sqrt(eq.reduce((s, a, i) => s + a * cov[i]!.reduce((q, v, j) => q + v * eq[j]!, 0), 0));
    assert.ok(c.volatilidad < volEq, `${c.volatilidad} < ${volEq}`);
    assert.ok(c.objetivoAlcanzado);
  });
  it("un objetivo imposible con el tope se marca como no alcanzado", () => {
    const c = optimizarCartera([0.1, 0.1, 0.1], [[0.04, 0, 0], [0, 0.04, 0], [0, 0, 0.04]], { objetivo: 0.5, tope: 0.5 });
    assert.equal(c.objetivoAlcanzado, false);
    cerca(c.pesos.reduce((a, b) => a + b, 0), 1, 1e-6);
  });
  it("covarianza: simétrica y encogida hacia correlación común", () => {
    const az = crearAzar(2);
    const s = Array.from({ length: 4 }, () => Array.from({ length: 60 }, () => az() - 0.5));
    const C = covarianzas(s), E = encogerCovarianza(C, 0.5);
    cerca(C[0]![1]!, C[1]![0]!, 1e-12);
    cerca(E[2]![2]!, C[2]![2]!, 1e-12);
    assert.ok(desvio(s[0]!) > 0);
  });
});

describe("ranking: valoración", () => {
  const cifras: Cifras = { ...cifrasVacias(), precio: 50, acciones: 100, ingresos: 1200, ingresosPrev: 1000, utilBruta: 600, utilOperativa: 240, utilNeta: 200, depreciacion: 40, cfo: 300, capex: 100, caja: 150, deuda: 250, patrimonio: 800, intereses: 20 };
  it("razones: P/E, FCF yield, ROIC y crecimiento", () => {
    const m = metricasDesdeCifras(cifras, S);
    cerca(m.pe!, 25, 1e-9);
    cerca(m.fcfYield!, 200 / 5000, 1e-9);
    cerca(m.roic!, (240 * 0.79) / (800 + 250 - 150), 1e-9);
    cerca(m.crecIngresos!, 0.2, 1e-9);
    cerca(m.cobertura!, 12, 1e-9);
  });
  it("DCF: coincide con valorDcf, la sensibilidad lo encierra y el margen de seguridad es (V − P) ÷ V", () => {
    const m = metricasDesdeCifras(cifras, S);
    const d = dcfDesdeCifras(cifras, S, m.crecIngresos)!;
    cerca(d.valorAccion, valorDcf(200, d.g, 0.1, 0.025) / 100, 1e-9);
    assert.ok(d.minimo < d.valorAccion && d.valorAccion < d.maximo);
    cerca(d.margenSeguridad, (d.valorAccion - 50) / d.valorAccion, 1e-9);
    cerca(d.upside, (d.valorAccion - 50) / 50, 1e-9);
  });
  it("sin flujo libre positivo no hay DCF", () => {
    assert.equal(dcfDesdeCifras({ ...cifras, cfo: 50, capex: 100 }, S, 0.1), null);
  });
});

describe("ranking: clasificación", () => {
  it("bandas del puntaje", () => {
    assert.equal(clasificar(95, 5, 0.2, 0.05).clase, "prioridad");
    assert.equal(clasificar(85, 5, 0.2, 0.05).clase, "candidata");
    assert.equal(clasificar(75, 5, 0.2, 0.05).clase, "observacion");
    assert.equal(clasificar(60, 5, 0.2, 0.05).clase, "descartar");
  });
  it("el riesgo y la falta de datos rebajan la clasificación y explican por qué", () => {
    const poca = clasificar(95, 2, 0.2, 0.05);
    assert.equal(poca.clase, "candidata");
    assert.match(poca.nota!, /pocos factores/);
    assert.equal(clasificar(95, 5, 0.02, 0.05).clase, "observacion");
    assert.equal(clasificar(95, 5, null, 0.05).clase, "observacion");
    const riesgo = clasificar(95, 5, 0.3, 0.4);
    assert.equal(riesgo.clase, "candidata");
    assert.match(riesgo.nota!, /30 %/);
    assert.equal(clasificar(95, 5, 0.2, 0.05).nota, null);
  });
});

describe("ranking: universo", () => {
  it("sin duplicados, sin índices, con benchmark y divisas en formato Yahoo", () => {
    const ids = UNIVERSO.map((a) => a.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(UNIVERSO_POR_ID.has("SPY"));
    assert.ok(UNIVERSO.every((a) => a.mercado !== "indice" && !a.id.startsWith("^")));
    assert.ok(UNIVERSO_POR_ID.has("USDCLP=X") && UNIVERSO_POR_ID.has("GC=F") && UNIVERSO_POR_ID.has("BTC-USD") && UNIVERSO_POR_ID.has("FALABELLA.SN"));
    assert.ok(!UNIVERSO_POR_ID.has("DX-Y.NYB"));
    assert.equal(UNIVERSO_POR_ID.get("AAPL")?.grupo, "Tecnología");
    assert.equal(UNIVERSO_POR_ID.get("CRSP")?.grupo, "Biotecnología");
    assert.ok(AREAS_ACCION.includes("Tecnología") && AREAS_ACCION.includes("Biotecnología"));
    for (const clase of ["accion", "etf", "materia", "divisa", "cripto"]) assert.ok(UNIVERSO.some((a) => a.clase === clase), clase);
    assert.ok(UNIVERSO.length > 150);
    assert.ok(UNIVERSO.every((a) => !a.sec || a.clase === "accion"));
  });
});

describe("ranking: análisis de un activo y ranking completo (datos sintéticos)", () => {
  const ref = velasSinteticas(999, 0.09, 0.16);
  const A = UNIVERSO_POR_ID.get("AAPL")!;
  const analizar = (semilla: number, mu: number, vol: number, id = "AAPL") => {
    const a = UNIVERSO_POR_ID.get(id)!;
    const r = analizarActivo({ activo: { ...a, sec: false }, velas: velasSinteticas(semilla, mu, vol), referencia: ref, meta: null, sec: null, errorSec: null, diaClave: "2026-12-15", caminos: 2000 });
    assert.ok(r.ok, r.ok ? "" : r.error);
    return r.ok ? r.crudo : (null as never);
  };

  it("rechaza historiales cortos", () => {
    const r = analizarActivo({ activo: A, velas: velasSinteticas(1).slice(-100), referencia: ref, meta: null, sec: null, errorSec: null, diaClave: "x" });
    assert.equal(r.ok, false);
  });
  it("produce indicadores, simulación coherente y filas de entrenamiento", () => {
    const c = analizar(5, 0.12, 0.3);
    const t = c.tecnico;
    assert.ok(Number.isFinite(t.mom12_1!) && Number.isFinite(t.vol!) && Number.isFinite(t.beta!) && Number.isFinite(t.maxDD3!));
    assert.equal(t.xLog?.length, 5);
    const s = c.sim!;
    assert.ok(c.entrada);
    assert.ok(s.p5 < s.p25 && s.p25 < s.mediana && s.mediana < s.p75 && s.p75 < s.p95);
    for (const p of [s.probPositivo, s.probDuplicar, s.probCaida20, s.probCaida30, s.probCaida50, s.probSuperaBench]) assert.ok(p >= 0 && p <= 1);
    assert.ok(s.probCaida20 >= s.probCaida30 && s.probCaida30 >= s.probCaida50);
    cerca(s.escenarios.reduce((a, x) => a + x.prob * x.retorno, 0), s.retornoEsperado, 1e-9);
    cerca(s.histograma.cuenta.reduce((a, b) => a + b, 0), s.caminos, 0);
    assert.ok(c.filas.length > 60 && c.filas.every((f) => f.x.every(Number.isFinite)));
    assert.ok(c.mensual && c.mensual.r.length === 60);
  });
  it("sin fundamentos explica por qué y la simulación sigue funcionando", () => {
    const c = analizar(6, 0.1, 0.2);
    assert.equal(c.fundamentos, null);
    assert.match(c.sinFundamentos ?? "", /EE\. UU\.|SEC/);
    assert.ok(c.sim);
  });
  it("determinista: mismo día y símbolo, mismo resultado", () => {
    const a = analizar(8, 0.1, 0.25), b = analizar(8, 0.1, 0.25);
    assert.equal(a.sim!.retornoEsperado, b.sim!.retornoEsperado);
  });
  it("más volatilidad → peor puntaje de riesgo y más probabilidad de caída", () => {
    const ids = UNIVERSO.filter((a) => a.clase === "accion").slice(0, 30).map((a) => a.id);
    const crudos = ids.map((id, i) => analizar(100 + i, 0.1, 0.12 + (i % 15) * 0.04, id));
    const filas = puntuar(crudos, PESOS_INICIALES, null);
    assert.equal(filas.length, 30);
    const calmo = filas.filter((f) => (f.crudo.tecnico.vol ?? 1) < 0.2), brava = filas.filter((f) => (f.crudo.tecnico.vol ?? 0) > 0.55);
    assert.ok(calmo.length && brava.length);
    assert.ok(media(calmo.map((f) => f.factores.risk!)) > media(brava.map((f) => f.factores.risk!)) + 20);
    assert.ok(media(brava.map((f) => f.crudo.sim!.probCaida30)) > media(calmo.map((f) => f.crudo.sim!.probCaida30)));
    for (const f of filas) {
      assert.ok(f.puntuacion >= 0 && f.puntuacion <= 100 && f.compuesta >= 0 && f.compuesta <= 100);
      cerca(Object.values(f.pesosUsados).reduce((a, b) => a + b, 0), 100, 1e-6);
      assert.equal(f.cobertura, 2); // solo momentum y riesgo: no hay fundamentos
      assert.equal(f.factores.value, null);
    }
    // La puntuación más alta corresponde a la compuesta más alta (dentro de la misma clase).
    const orden = [...filas].sort((a, b) => b.compuesta - a.compuesta);
    assert.ok(orden[0]!.puntuacion >= orden[orden.length - 1]!.puntuacion);
    assert.ok(filas.every((f) => f.clasificacion !== "prioridad")); // cobertura < 3
  });
  it("modelo logístico, validación fuera de muestra, backtest y cartera sobre un universo sintético", () => {
    const base = UNIVERSO.filter((a) => a.clase === "accion" || a.clase === "etf").slice(0, 44).map((a) => a.id);
    const ids = [...new Set(["SPY", ...base])];
    const crudos = ids.map((id, i) => (id === "SPY" ? ((): Crudo => { const a = UNIVERSO_POR_ID.get("SPY")!; const r = analizarActivo({ activo: a, velas: ref, referencia: ref, meta: null, sec: null, errorSec: null, diaClave: "2026-12-15", caminos: 1000 }); assert.ok(r.ok); return (r as { crudo: Crudo }).crudo; })() : analizar(300 + i, 0.06 + (i % 7) * 0.02, 0.15 + (i % 9) * 0.04, id)));
    const modelo = entrenarModelo(crudos, { topN: 10 });
    assert.ok(modelo.logistico);
    assert.equal(modelo.coeficientes.length, 5);
    assert.ok(modelo.validacion && modelo.validacion.mesesFuera >= 12);
    const v = modelo.validacion!;
    assert.ok(v.auc! > 0.2 && v.auc! < 0.8); // datos sin señal: no debe «encontrar» un poder predictivo grande
    assert.ok(v.brier! >= 0 && v.brier! <= 0.5);
    assert.ok(v.calibracion.length === 5);
    assert.ok(modelo.backtest && modelo.backtest.meses >= 12 && modelo.backtest.curva.length === modelo.backtest.meses);
    assert.ok(modelo.backtest!.maxDD >= 0 && modelo.backtest!.maxDD < 1);
    const filas = puntuar(crudos, PESOS_INICIALES, modelo).sort((a, b) => b.puntuacion - a.puntuacion);
    assert.ok(filas.every((f) => f.probSupera !== null && f.probSupera >= 0 && f.probSupera <= 1));
    const cart = carteraSugerida(filas, 8, 0.25, null)!;
    assert.ok(cart);
    cerca(cart.pesos.reduce((a, b) => a + b, 0), 1, 1e-6);
    assert.ok(cart.pesos.every((w) => w <= 0.25 + 1e-6));
    assert.ok(cart.mesesComunes >= 24);
  });
  it("el modelo logístico encuentra una señal que sí existe (momentum persistente)", () => {
    // Activos cuyo retorno de los 12 meses siguientes depende de su tendencia previa: el AUC fuera de muestra debe ser > 0,55.
    const az = crearAzar(77);
    const normal = () => Math.sqrt(-2 * Math.log(1 - az())) * Math.cos(2 * Math.PI * az());
    const ids = UNIVERSO.filter((a) => a.clase === "accion").slice(0, 40).map((a) => a.id);
    const crudos = ids.map((id, k) => {
      const a = UNIVERSO_POR_ID.get(id)!;
      // Régimen persistente: la deriva cambia de signo cada ~3 años con una persistencia alta, así el pasado predice el futuro.
      const dias: number[] = [];
      const fin = Date.UTC(2026, 11, 14);
      for (let t = fin - 10.4 * 365 * 864e5; t <= fin; t += 864e5) { const d = new Date(t).getUTCDay(); if (d !== 0 && d !== 6) dias.push(t); }
      let p = 100, mu = (k % 2 ? 0.35 : -0.15);
      const velas: Candle[] = dias.map((t, i) => {
        if (i % 756 === 0) mu = az() < 0.5 ? 0.35 : -0.15;
        const o = p; p = p * Math.exp((mu - 0.045) / 252 + (0.25 / Math.sqrt(252)) * normal());
        return { t, o, h: Math.max(o, p) * 1.002, l: Math.min(o, p) * 0.998, c: p, v: 1 };
      });
      const r = analizarActivo({ activo: { ...a, sec: false }, velas, referencia: ref, meta: null, sec: null, errorSec: null, diaClave: "d", caminos: 500 });
      assert.ok(r.ok);
      return (r as { crudo: Crudo }).crudo;
    });
    const spyC = (() => { const a = UNIVERSO_POR_ID.get("SPY")!; const r = analizarActivo({ activo: a, velas: ref, referencia: ref, meta: null, sec: null, errorSec: null, diaClave: "d", caminos: 500 }); return (r as { crudo: Crudo }).crudo; })();
    const modelo = entrenarModelo([...crudos, spyC]);
    assert.ok(modelo.validacion!.auc! > 0.55, `AUC ${modelo.validacion!.auc}`);
  });
});
