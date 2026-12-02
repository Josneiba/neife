import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cleanCandles } from "../lib/bolsa/motor/candles";
import type { Candle } from "../lib/bolsa/motor/types";
import { leerCorto, leerLargo } from "../lib/bolsa/lectura";
import { alternativaCripto, parseBinance, parseCoinbase, parseStooq, parseYahoo, traerVelas, traerVelasConRespaldo, SIMBOLO_VALIDO } from "../lib/bolsa/fuentes";
import { mesaBolsa, type ContextoBolsa } from "../lib/mesa/mesas/bolsa";
import { sugerencias } from "../lib/bolsa/busqueda";

/** Datos de PRUEBA con generador fijo. Nunca se usan en la aplicación. */
function serie(n: number, tf: number, seed = 7, deriva = 0): Candle[] {
  let s = seed;
  const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
  const t0 = Date.UTC(2022, 0, 3);
  const out: Candle[] = [];
  let p = 100;
  for (let i = 0; i < n; i++) {
    const o = p, mov = (rnd() - 0.5) * (rnd() > 0.92 ? 6 : 1.6) + Math.sin(i / 37) * 0.15 + deriva;
    const c = Math.max(5, o + mov);
    out.push({ t: t0 + i * tf, o, h: Math.max(o, c) + rnd() * 0.7, l: Math.min(o, c) - rnd() * 0.7, c, v: 50 + rnd() * 100 });
    p = c;
  }
  return out;
}
const H15 = 9e5, D = 864e5;
const ctx = (p: Partial<ContextoBolsa>): ContextoBolsa => ({ activo: "TEST", mercado: "cripto", fuente: "prueba", horizonte: "intradia", calidad: { invalidas: 0, duplicadas: 0, huecos: 0, velasFaltantes: 0 }, edadHoras: 1, tfMs: H15, ...p });

test("analizadores de proveedores", () => {
  assert.deepEqual(parseBinance([[1000, "1", "2", "0.5", "1.5", "10"]]), [{ t: 1000, o: 1, h: 2, l: 0.5, c: 1.5, v: 10 }]);
  assert.deepEqual(parseCoinbase([[2, 1, 3, 2, 2.5, 5], [1, 1, 2, 1.5, 1.8, 4]]).map((k) => k.t), [1000, 2000]);
  assert.equal(parseCoinbase([[1, 1, 3, 2, 2.5, 5]])[0]!.o, 2);
  const csv = "Date,Open,High,Low,Close,Volume\n2024-01-02,10,11,9,10.5,1000\n2024-01-03,10.5,12,10,11,900";
  assert.equal(parseStooq(csv).length, 2);
  assert.throws(() => parseStooq("No data"));
  const yahoo = {
    chart: { result: [{
      timestamp: [1704153600, 1704240000],
      indicators: { quote: [{ open: [10, null], high: [11, 12], low: [9, 10], close: [10.5, 11], volume: [100, 200] }] },
    }] },
  };
  assert.deepEqual(parseYahoo(yahoo), [{ t: 1704153600000, o: 10, h: 11, l: 9, c: 10.5, v: 100 }]);
  assert.throws(() => parseYahoo({ chart: { result: [] } }));
});

test("traerVelas valida antes de pedir y nunca lanza", async () => {
  assert.equal((await traerVelas("binance", "BTC/USDT; rm", "swing", "cripto")).ok, false);
  const a = await traerVelas("stooq", "AAPL", "intradia", "accion");
  assert.equal(a.ok, false);
  const b = await traerVelas("binance", "AAPL", "swing", "accion");
  assert.equal(b.ok, false);
  assert.ok(SIMBOLO_VALIDO.test("BRK.B") && !SIMBOLO_VALIDO.test("a b"));
});

test("la búsqueda descarta sugerencias de Yahoo que no coinciden con la consulta", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.startsWith("https://query1.finance.yahoo.com/")) {
      return new Response(JSON.stringify({ quotes: [
        { symbol: "JNJ", longname: "Johnson & Johnson", quoteType: "EQUITY" },
        { symbol: "SONY", longname: "Sony Group Corporation", quoteType: "EQUITY" },
      ] }), { status: 200 });
    }
    if (url.startsWith("https://symbol-search.tradingview.com/")) {
      return new Response(JSON.stringify([{ symbol: "SONY", description: "Sony Group Corporation", type: "stock", exchange: "NYSE" }]), { status: 200 });
    }
    throw new Error("Proveedor inesperado en prueba");
  };
  try {
    const resultados = await sugerencias("sony");
    assert.ok(resultados.some((x) => x.simbolo === "SONY"));
    assert.ok(!resultados.some((x) => x.simbolo === "JNJ"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("el respaldo cripto usa el otro proveedor y deja claro el par realmente consultado", async () => {
  const originalFetch = globalThis.fetch;
  const ahora = Date.now();
  const intervalo = 15 * 60 * 1000;
  const ultimoCerrado = Math.floor(ahora / intervalo) * intervalo - intervalo;
  const velas = Array.from({ length: 100 }, (_, i) => {
    const t = ultimoCerrado - (99 - i) * intervalo;
    return [t / 1000, 9.9, 10.3, 10, 10.2, 50];
  });
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.startsWith("https://data-api.binance.vision/")) return new Response("denied", { status: 403 });
    if (url.startsWith("https://api.exchange.coinbase.com/")) return new Response(JSON.stringify(velas), { status: 200 });
    throw new Error("Proveedor inesperado en prueba");
  };
  try {
    const r = await traerVelasConRespaldo("binance", "BTCUSDT", "intradia", "cripto", ahora);
    assert.ok(r.ok);
    if (r.ok) {
      assert.equal(r.fuente.id, "coinbase");
      assert.equal(r.solicitud.fuente.id, "binance");
      assert.equal(r.solicitud.simboloUsado, "BTC-USD");
      assert.equal(r.solicitud.alternativa, true);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("el respaldo de acciones cambia de Stooq a Yahoo sin exponer códigos HTTP", async () => {
  const originalFetch = globalThis.fetch;
  const ahora = Date.UTC(2025, 2, 1);
  const daily = Array.from({ length: 100 }, (_, i) => ({
    timestamp: (ahora - (100 - i) * D) / 1000,
    open: 10 + i,
    high: 11 + i,
    low: 9 + i,
    close: 10.5 + i,
    volume: 1000,
  }));
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.startsWith("https://stooq.com/")) return new Response("<html>blocked</html>", { status: 200 });
    if (url.startsWith("https://query1.finance.yahoo.com/")) {
      return new Response(JSON.stringify({ chart: { result: [{
        timestamp: daily.map((x) => x.timestamp),
        indicators: { quote: [{ open: daily.map((x) => x.open), high: daily.map((x) => x.high), low: daily.map((x) => x.low), close: daily.map((x) => x.close), volume: daily.map((x) => x.volume) }] },
      }] } }), { status: 200 });
    }
    throw new Error("Proveedor inesperado en prueba");
  };
  try {
    const r = await traerVelasConRespaldo("stooq", "AAPL", "largo", "accion", ahora);
    assert.ok(r.ok);
    if (r.ok) {
      assert.equal(r.fuente.id, "yahoo");
      assert.equal(r.solicitud.fuente.id, "stooq");
      assert.equal(r.solicitud.alternativa, true);
      assert.equal(r.velas.length, 100);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("si fallan Stooq y Yahoo, la respuesta menciona las fuentes sin códigos HTTP", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("denied", { status: 403 });
  try {
    const r = await traerVelasConRespaldo("stooq", "AAPL", "largo", "accion");
    assert.equal(r.ok, false);
    if (!r.ok) {
      assert.deepEqual(r.fuentesIntentadas.map((f) => f.id), ["stooq", "yahoo"]);
      assert.doesNotMatch(JSON.stringify(r), /HTTP|403/);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("si fallan ambos proveedores cripto, el resultado enumera fuentes sin exponer códigos", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("denied", { status: 403 });
  try {
    const r = await traerVelasConRespaldo("binance", "BTCUSDT", "swing", "cripto");
    assert.equal(r.ok, false);
    if (!r.ok) {
      assert.deepEqual(r.fuentesIntentadas.map((f) => f.id), ["binance", "coinbase"]);
      assert.doesNotMatch(JSON.stringify(r), /HTTP|403/);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("los símbolos alternativos están acotados a pares USD y stablecoin", () => {
  assert.deepEqual(alternativaCripto("binance", "BTCUSDT"), { fuente: "coinbase", simbolo: "BTC-USD" });
  assert.deepEqual(alternativaCripto("coinbase", "ETH-USD"), { fuente: "binance", simbolo: "ETHUSDT" });
  assert.equal(alternativaCripto("coinbase", "ETH-EUR"), null);
});

test("la limpieza descarta velas inválidas y reporta huecos", () => {
  const v = serie(100, D);
  const sucio = [...v, { ...v[5]! }, { t: 1, o: 5, h: 1, l: 9, c: 5, v: 1 }];
  const q = cleanCandles(sucio, D);
  assert.equal(q.invalid, 1);
  assert.equal(q.duplicates, 1);
  const hueco = cleanCandles(v.filter((_, i) => i !== 50), D);
  assert.equal(hueco.gaps, 1);
});

test("lectura corta: determinista, no mira el futuro y trae respaldo", () => {
  const v = serie(1500, H15);
  const a = leerCorto(v, H15, "intradia", "cripto");
  const b = leerCorto(v, H15, "intradia", "cripto");
  assert.deepEqual(a, b);
  assert.ok(a.respaldo.casos >= 0 && a.atr > 0);
  // Quitar la última vela no puede cambiar lo que ya se había visto antes de ella.
  const antes = leerCorto(v.slice(0, -1), H15, "intradia", "cripto");
  assert.equal(antes.n, a.n - 1);
  if (a.escenario.estado === "confirmado") {
    assert.ok(a.escenario.invalidacion !== null && a.escenario.referencias.length > 0);
  }
});

test("lectura larga: medias, caídas y ventanas coherentes", () => {
  const v = serie(1500, D, 11, 0.03);
  const l = leerLargo(v, "accion", 2);
  assert.ok(l.sma200 !== null && l.vsSma200Pct !== null);
  assert.ok(l.caidaMaxPct >= l.caidaActualPct);
  assert.ok(l.ventanas12m && l.ventanas12m.positivasFrac >= 0 && l.ventanas12m.positivasFrac <= 1);
  assert.ok(l.ventanas12m!.peorPct <= l.ventanas12m!.mejorPct);
  assert.equal(l.dividendo?.rendimientoPct, Math.round((2 / l.ultimo) * 1e4) / 1e2);
  assert.equal(leerLargo(v, "accion", -3).dividendo, null);
  assert.equal(leerLargo(v.slice(0, 120), "accion").sma200, null);
});

const PROHIBIDO = /(te conviene|recomend|deber[ií]as|comprar|vender|compra ahora|vende ahora|garantizad|sin riesgo|stop loss|take profit|\blong\b|\bshort\b)/i;
const texto = (m: ReturnType<typeof mesaBolsa>) => JSON.stringify([{ ...m.sintesis, aviso: "" }, m.riesgo, m.informes, m.debate]);

test("mesa corta: completa, con evidencia y sin lenguaje de recomendación", () => {
  const v = serie(1500, H15);
  const m = mesaBolsa(ctx({ corto: leerCorto(v, H15, "intradia", "cripto") }));
  assert.equal(m.riesgo.length, 3);
  assert.ok(m.informes.length >= 4);
  for (const i of m.informes) for (const h of i.hallazgos) assert.ok(h.evidencia.length > 0, h.id);
  assert.equal(m.auditoria.length, 0, m.auditoria.join("; "));
  assert.doesNotMatch(texto(m), PROHIBIDO);
  assert.match(m.sintesis.aviso, /no es una recomendación/i);
});

test("mesa larga: completa, determinista y sin lenguaje de recomendación", () => {
  const v = serie(2000, D, 3, 0.02);
  const c = ctx({ largo: leerLargo(v, "etf", 1.5), mercado: "etf", horizonte: "largo", tfMs: D });
  const m = mesaBolsa(c);
  assert.deepEqual(m, mesaBolsa(c));
  assert.equal(m.auditoria.length, 0, m.auditoria.join("; "));
  assert.doesNotMatch(texto(m), PROHIBIDO);
  assert.ok(m.sintesis.cambiaria.length > 0);
  assert.ok(m.informes.some((i) => i.agente === "Analista de dividendos" && i.hallazgos.length === 1));
});

test("mesa: pocos años de historia y datos viejos bajan la claridad", () => {
  const v = serie(400, D, 5);
  const m = mesaBolsa(ctx({ largo: leerLargo(v, "accion"), mercado: "accion", horizonte: "largo", tfMs: D, edadHoras: 500, calidad: { invalidas: 0, duplicadas: 0, huecos: 3, velasFaltantes: 9 } }));
  assert.equal(m.sintesis.claridad, "baja");
});

test("respaldo: con pocos casos se advierte muestra pequeña", () => {
  const m = mesaBolsa(ctx({ corto: leerCorto(serie(700, H15, 9), H15, "intradia", "cripto") }));
  const r = m.informes.find((i) => i.agente === "Analista de respaldo histórico")!;
  assert.ok(r.limites.length > 0 || r.hallazgos.length > 0);
});

test("el código de bolsa no usa IA de pago ni claves en el navegador", () => {
  for (const f of ["lib/bolsa/fuentes.ts", "lib/bolsa/lectura.ts", "lib/mesa/mesas/bolsa.ts"]) {
    const s = readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
    assert.doesNotMatch(s, /openai|anthropic|gemini|langchain|localStorage|process\.env/i, f);
  }
});

test("los textos del motor salen en español y sin decimales largos", () => {
  for (const seed of [7, 9, 21]) {
    const l = leerCorto(serie(1500, H15, seed), H15, "intradia", "cripto");
    const txt = JSON.stringify([l.escenario.disparador, l.escenario.condiciones, l.barridos.map((b) => b.origen), l.escenario.referencias.map((r) => r.origen)]);
    assert.doesNotMatch(txt, /Trigger|Bias or|Displacement|Higher-timeframe|Sweep of|through|Swing|Equal|Previous|\d\.\d{6,}/);
  }
});

test("con datos de demostración la claridad siempre es baja", () => {
  const m = mesaBolsa(ctx({ largo: leerLargo(serie(2000, D, 3, 0.02), "etf"), mercado: "etf", horizonte: "largo", tfMs: D, datosDemo: true }));
  assert.equal(m.sintesis.claridad, "baja");
});
