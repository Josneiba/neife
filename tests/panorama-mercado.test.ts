import test from "node:test";
import assert from "node:assert/strict";
import { rangoHistoricoMercado, resumirReferenciaMercado } from "../lib/bolsa/panorama-mercado";

function respuestaYahoo() {
  const base = Date.UTC(2026, 0, 1);
  const cierres = Array.from({ length: 100 }, (_, i) => 100 + i);
  const ultimoTiempo = base + (cierres.length - 1) * 86_400_000;
  return {
    chart: {
      result: [{
        timestamp: cierres.map((_, i) => Math.floor((base + i * 86_400_000) / 1000)),
        meta: { currency: "USD", regularMarketPrice: 200, regularMarketTime: Math.floor((ultimoTiempo + 60_000) / 1000) },
        indicators: {
          quote: [{
            open: cierres.map((x) => x - 0.5),
            high: cierres.map((x) => x + 1),
            low: cierres.map((x) => x - 1),
            close: cierres,
            volume: cierres.map(() => 1),
          }],
        },
      }],
    },
  };
}

test("el panorama mide apertura, variación diaria y retornos de cinco y veintiuna ruedas", () => {
  const r = resumirReferenciaMercado({ y: "^GSPC", s: "S&P 500", n: "S&P 500" }, respuestaYahoo());
  assert.ok(r);
  assert.equal(r.precio, 200);
  assert.equal(r.apertura, 198.5);
  assert.equal(r.cierreAnterior, 198);
  assert.equal(r.variacionDia, (200 / 198 - 1) * 100);
  assert.equal(r.desdeApertura, (200 / 198.5 - 1) * 100);
  assert.equal(r.semana, (200 / 194 - 1) * 100);
  assert.equal(r.mes, (200 / 178 - 1) * 100);
  assert.ok(r.rangoSemana);
  assert.ok(r.rangoMes);
  assert.ok(r.rangoSemana!.bajo <= r.rangoSemana!.medio && r.rangoSemana!.medio <= r.rangoSemana!.alto);
});

test("los rangos históricos requieren suficientes ruedas y solo usan precios válidos", () => {
  assert.equal(rangoHistoricoMercado([1, 2, 3], 1), null);
  assert.equal(rangoHistoricoMercado(Array.from({ length: 80 }, (_, i) => (i % 7 ? 100 + i : 0)), 5)?.muestras, 63);
  assert.equal(resumirReferenciaMercado({ y: "^GSPC", s: "S&P 500", n: "S&P 500" }, null), null);
});
