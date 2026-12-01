import test from "node:test";
import assert from "node:assert/strict";
import { desdeSimbolo, reconocer } from "../lib/bolsa/enlace";

const ok = (x: string) => {
  const r = reconocer(x);
  assert.ok(r.ok, `${x}: ${r.ok ? "" : r.error}`);
  return r.ok ? r.activo : (undefined as never);
};

test("símbolos sueltos", () => {
  const a = ok("aapl");
  assert.deepEqual([a.simbolo, a.mercado, a.tv, a.datos], ["AAPL", "accion", "AAPL", { fuente: "yahoo", simbolo: "AAPL" }]);
  assert.equal(ok("SPY").mercado, "etf");
  const b = ok("BTC-USD");
  assert.deepEqual([b.mercado, b.tv, b.datos], ["cripto", "COINBASE:BTCUSD", { fuente: "coinbase", simbolo: "BTC-USD" }]);
  const c = ok("BTCUSDT");
  assert.deepEqual([c.tv, c.datos], ["BINANCE:BTCUSDT", { fuente: "binance", simbolo: "BTCUSDT" }]);
  assert.equal(ok("eth").simbolo, "ETH/USD");
  assert.equal(ok("BTC/USD").datos?.simbolo, "BTC-USD");
  assert.equal(ok("BRK.B").datos?.simbolo, "BRK-B");
});

test("TradingView", () => {
  assert.equal(ok("https://www.tradingview.com/symbols/NASDAQ-AAPL/").tv, "NASDAQ:AAPL");
  assert.equal(ok("https://es.tradingview.com/symbols/BINANCE-ETHUSDT/").datos?.fuente, "binance");
  assert.equal(ok("tradingview.com/symbols/BTCUSD/").mercado, "cripto");
  assert.equal(ok("https://www.tradingview.com/chart/?symbol=NYSE%3AKO").datos?.simbolo, "KO");
  const guardado = reconocer("https://www.tradingview.com/chart/AbCdEfGh/");
  assert.ok(!guardado.ok && guardado.urlOriginal);
});

test("Yahoo, Google, Binance, Coinbase y Stooq", () => {
  assert.equal(ok("https://finance.yahoo.com/quote/MSFT/").datos?.simbolo, "MSFT");
  assert.equal(ok("https://finance.yahoo.com/quote/BTC-USD/").mercado, "cripto");
  assert.equal(ok("https://www.google.com/finance/quote/NVDA:NASDAQ").tv, "NASDAQ:NVDA");
  assert.equal(ok("https://www.binance.com/es/trade/BTC_USDT?type=spot").datos?.simbolo, "BTCUSDT");
  assert.equal(ok("https://www.coinbase.com/advanced-trade/spot/ETH-USD").datos?.simbolo, "ETH-USD");
  assert.equal(ok("https://exchange.coinbase.com/trade/ETH-USD").tv, "COINBASE:ETHUSD");
  assert.equal(ok("https://stooq.com/q/?s=aapl.us").datos?.simbolo, "AAPL");
});

test("pares de divisas", () => {
  for (const q of ["EURUSD=X", "EUR/USD", "EUR-USD", "EURUSD"]) {
    const activo = ok(q);
    assert.deepEqual([activo.mercado, activo.simbolo, activo.tv, activo.datos], [
      "divisa", "EUR/USD", "FX:EURUSD", { fuente: "yahoo", simbolo: "EURUSD=X" },
    ]);
  }
  assert.equal(ok("https://finance.yahoo.com/quote/EURUSD=X/").mercado, "divisa");
});

test("bolsas sin datos gratuitos siguen mostrando el gráfico", () => {
  const a = ok("https://finance.yahoo.com/quote/SQM-B.SN");
  assert.equal(a.datos, null);
  assert.equal(a.tv, "BCS:SQM.B");
  assert.ok(a.sinDatos);
  assert.equal(ok("^GSPC").datos, null);
});

test("entradas inválidas o desconocidas dan un error claro", () => {
  assert.ok(!reconocer("").ok);
  assert.ok(!reconocer("x".repeat(600)).ok);
  assert.ok(!reconocer("hola mundo").ok);
  const otro = reconocer("https://www.investing.com/equities/apple-computer-inc");
  assert.ok(!otro.ok && otro.urlOriginal?.startsWith("https://"));
  assert.ok(!reconocer("javascript:alert(1)").ok);
  const http = reconocer("http://www.investing.com/x");
  assert.ok(!http.ok && http.urlOriginal?.startsWith("https://"));
  assert.equal(desdeSimbolo("<script>"), null);
});

test("los enlaces no conservan credenciales, puertos alternativos ni fragmentos", () => {
  assert.ok(!reconocer("https://user:secret@finance.yahoo.com/quote/AAPL").ok);
  assert.ok(!reconocer("https://finance.yahoo.com:8443/quote/AAPL").ok);
  const limpio = ok("https://finance.yahoo.com/quote/AAPL#token");
  assert.equal(limpio.urlOriginal?.includes("#"), false);
});

test("el símbolo de TradingView solo lleva caracteres seguros", () => {
  for (const e of ["AAPL", "BTC-USD", "https://www.tradingview.com/symbols/NASDAQ-AAPL/", "BRK.B", "SQM-B.SN"]) assert.match(ok(e).tv, /^[A-Z0-9.:_^\-]+$/);
});
