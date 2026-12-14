import test from "node:test";
import assert from "node:assert/strict";
import { leerDayTrading, tamanoPosicion, sesionDe, atrSerie, swings } from "../lib/bolsa/daytrading";
import { parseTvBusqueda, tvAYahoo } from "../lib/bolsa/tradingview";
import type { Candle } from "../lib/bolsa/motor/types";

const TF = 300_000;
/** 4 días de 78 velas de 5 min desde las 14:30 UTC (miércoles a sábado evitado: se parte un lunes). */
function serie(pendiente: number, ruido: number, volumen = 1000, dias = 4): Candle[] {
  const out: Candle[] = [];
  let p = 100, s = 7;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
  const lunes = Date.UTC(2026, 10, 30, 14, 30); // lunes 30-nov-2026
  for (let d = 0; d < dias; d++) for (let i = 0; i < 78; i++) {
    const o = p, c = o + pendiente + r() * ruido, h = Math.max(o, c) + Math.abs(r()) * ruido * 0.4, l = Math.min(o, c) - Math.abs(r()) * ruido * 0.4;
    out.push({ t: lunes + d * 864e5 + i * TF, o, h, l, c, v: volumen * (1 + r()) });
    p = c;
  }
  return out;
}
const ahoraDe = (v: Candle[], min = 1) => v[v.length - 1]!.t + TF + min * 6e4;

test("tvAYahoo traduce bolsas, índices, pares y cripto", () => {
  assert.equal(tvAYahoo("BCS", "CHILE", "accion"), "CHILE.SN");
  assert.equal(tvAYahoo("NASDAQ", "AAPL", "accion"), "AAPL");
  assert.equal(tvAYahoo("NYSE", "BRK.B", "accion"), "BRK-B");
  assert.equal(tvAYahoo("TVC", "IPSA", "indice"), "^IPSA");
  assert.equal(tvAYahoo("FX", "USDCLP", "divisa"), "USDCLP=X");
  assert.equal(tvAYahoo("BINANCE", "BTCUSDT", "cripto"), "BTC-USD");
  assert.equal(tvAYahoo("COMEX", "GC1!", "materia"), "GC=F");
  assert.equal(tvAYahoo("RARA", "XYZ", "accion"), null);
  assert.equal(tvAYahoo("NYSE", "<script>", "accion"), null);
});

test("parseTvBusqueda lee ambas formas, quita marcas HTML y descarta lo desconocido", () => {
  const fila = { symbol: "<em>IPSA</em>", description: "S&P CLX IPSA Index", type: "index", exchange: "SP", country: "CL" };
  const a = parseTvBusqueda([fila, { symbol: "X", type: "raro", exchange: "Y" }, null, 5]);
  assert.equal(a.length, 1);
  assert.equal(a[0]!.yahoo, "^IPSA");
  assert.equal(a[0]!.tv, "SP:IPSA");
  assert.equal(a[0]!.mercado, "indice");
  assert.deepEqual(parseTvBusqueda({ symbols: [fila, fila] }).length, 1, "sin repetidos");
  assert.deepEqual(parseTvBusqueda("nada"), []);
  const sin = parseTvBusqueda([{ symbol: "ZZZ", description: "Algo", type: "stock", exchange: "RARA" }]);
  assert.equal(sin[0]!.yahoo, null);
  assert.equal(sin[0]!.simbolo, "ZZZ");
});

test("ATR y swings sobre una serie conocida", () => {
  const v = serie(0, 0.5);
  const a = atrSerie(v);
  assert.equal(a.slice(0, 13).every((x) => x === null), true);
  assert.ok((a[a.length - 1] as number) > 0);
  const s = swings(v);
  assert.ok(s.altos.length > 0 && s.bajos.length > 0);
});

test("sesionDe: cripto 24 h, bolsa de EE. UU. y fin de semana", () => {
  assert.equal(sesionDe(Date.UTC(2026, 11, 1, 15, 0), "accion").calidad, "alta");
  assert.equal(sesionDe(Date.UTC(2026, 11, 1, 3, 0), "accion").calidad, "baja");
  assert.equal(sesionDe(Date.UTC(2026, 11, 5, 15, 0), "accion").nombre, "Fin de semana");
  assert.equal(sesionDe(Date.UTC(2026, 11, 5, 15, 0), "cripto").calidad, "alta");
  assert.equal(sesionDe(Date.UTC(2026, 11, 2, 14, 0), "divisa").nombre, "Cruce Londres–Nueva York");
});

test("pocas velas: no hay lectura", () => {
  assert.equal(leerDayTrading(serie(0.01, 0.2).slice(0, 30), TF, "accion", Date.now()), null);
});

test("tendencia ordenada con volumen y mercado en marcha: escenario alcista y 8 revisiones", () => {
  const v = serie(0.03, 0.25);
  const l = leerDayTrading(v, TF, "accion", ahoraDe(v))!;
  assert.equal(l.revisiones.length, 8);
  assert.equal(l.vivo.enVivo, true);
  assert.ok(l.maximo >= 6);
  assert.ok(["favorables", "mixtas"].includes(l.condicion));
  assert.ok(l.escenario, "hay sesgo claro");
  assert.equal(l.escenario!.lado, "alcista");
  assert.ok(l.escenario!.invalida < l.escenario!.entrada && l.escenario!.objetivo > l.escenario!.entrada);
  assert.ok(Math.abs((l.escenario!.objetivo - l.escenario!.entrada) / (l.escenario!.entrada - l.escenario!.invalida) - 2) < 1e-9, "objetivo a 2 R");
  assert.equal(l.revisiones.find((r) => r.id === "noticias")!.estado, "no_evaluado");
});

test("tendencia bajista: escenario bajista con la invalidación arriba", () => {
  const v = serie(-0.03, 0.25);
  const l = leerDayTrading(v, TF, "accion", ahoraDe(v))!;
  if (l.escenario) { assert.equal(l.escenario.lado, "bajista"); assert.ok(l.escenario.invalida > l.escenario.entrada); }
});

test("mercado cerrado: sin velas nuevas hace horas", () => {
  const v = serie(0.03, 0.25);
  const l = leerDayTrading(v, TF, "accion", ahoraDe(v, 600))!;
  assert.equal(l.condicion, "cerrado");
  assert.equal(l.escenario, null);
  assert.equal(l.revisiones.find((r) => r.id === "sesion")!.valor, "Cerrado");
});

test("sin volumen (divisas): la revisión de volumen queda como no evaluada y no resta puntaje", () => {
  const v = serie(0.02, 0.2, 0);
  const l = leerDayTrading(v, TF, "divisa", ahoraDe(v))!;
  assert.equal(l.revisiones.find((r) => r.id === "volumen")!.estado, "no_evaluado");
  assert.ok(l.maximo <= 7);
});

test("costos: en cripto con poco movimiento los costos alertan", () => {
  const v = serie(0, 0.01);
  const l = leerDayTrading(v, TF, "cripto", ahoraDe(v))!;
  assert.notEqual(l.revisiones.find((r) => r.id === "costos")!.estado, "ok");
});

test("la cotización viva reemplaza al último cierre solo si su hora es reciente", () => {
  const v = serie(0.02, 0.2);
  const ahora = ahoraDe(v);
  assert.equal(leerDayTrading(v, TF, "accion", ahora, 123.45, ahora)!.precio, 123.45);
  assert.equal(leerDayTrading(v, TF, "accion", ahora, 123.45, ahora - 11 * 60_000)!.precio, v[v.length - 1]!.c);
  assert.equal(leerDayTrading(v, TF, "accion", ahora, 123.45, ahora + 61_000)!.precio, v[v.length - 1]!.c);
});

test("tamanoPosicion respeta la pérdida máxima y avisa del apalancamiento", () => {
  const t = tamanoPosicion(5000, 1, 2684, 2676)!;
  assert.equal(t.perdidaMax, 50);
  assert.ok(Math.abs(t.unidades - 6.25) < 1e-9);
  assert.ok(t.apalancamiento > 1, "6,25 onzas valen más que el capital: requiere apalancamiento");
  assert.equal(tamanoPosicion(0, 1, 10, 9), null);
  assert.equal(tamanoPosicion(1000, 1, 10, 10), null);
  assert.equal(tamanoPosicion(Infinity, 1, 10, 9), null);
  assert.equal(tamanoPosicion(1000, NaN, 10, 9), null);
});

import { paginaMovimientos } from "../lib/bolsa/paginacion-movimientos";
import { resumirMovimiento, type Movimiento } from "../lib/bolsa/movimientos";
test("resumirMovimiento: precio vivo, variación y serie; devuelve null con datos rotos", () => {
  const t0 = 1_700_000_000;
  const cierres = [100, 101, 102, 101, 103];
  const payload = { chart: { result: [{ meta: { currency: "USD", regularMarketPrice: 105, regularMarketTime: t0 + 5 * 86400, symbol: "X" }, timestamp: cierres.map((_, i) => t0 + i * 86400), indicators: { quote: [{ open: cierres, high: cierres.map((c) => c + 1), low: cierres.map((c) => c - 1), close: cierres, volume: cierres.map(() => 10) }] } }] } };
  const r = resumirMovimiento(payload)!;
  assert.ok(r);
  assert.equal(r.precio, 105);
  assert.ok(Math.abs(r.cambioPct - (105 / 103 - 1) * 100) < 1e-9);
  assert.equal(r.serie[r.serie.length - 1], 105);
  assert.equal(resumirMovimiento({ chart: { result: null } }), null);
  assert.equal(resumirMovimiento(null), null);
});

test("página de mercado cambia de activos y vuelve al inicio al recorrer la lista", () => {
  const items: Movimiento[] = Array.from({ length: 8 }, (_, i) => ({
    q: `ACTIVO${i}`, simbolo: `ACTIVO${i}`, nombre: `Activo ${i}`, mercado: "accion",
    precio: i + 1, cambioPct: 0, serie: [i + 1, i + 2, i + 3], moneda: "USD",
  }));
  const primera = paginaMovimientos(items, 0);
  const segunda = paginaMovimientos(items, 1);

  assert.equal(primera.length, 6);
  assert.equal(segunda.length, 2);
  assert.equal(new Set([...primera, ...segunda].map((x) => x.q)).size, items.length);
  assert.deepEqual(paginaMovimientos(items, 2), primera);
  assert.deepEqual(paginaMovimientos([], 0), []);
});
