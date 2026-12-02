import test from "node:test";
import assert from "node:assert/strict";
import { leerEmpresaCsv, leerHistorialCsv, resumirEmpresa } from "../lib/bolsa/importacion-local";

test("importa CSV de historial al orden cronológico y cuenta filas inválidas y duplicadas", () => {
  const csv = [
    "Date,Open,High,Low,Close,Adj Close,Volume",
    "2024-01-03,10.5,12,10,11.5,11.5,1200",
    "2024-01-02,9,11,8.5,10,10,1000",
    "2024-01-02,9,11,8.5,10,10,1000",
    "fecha-invalida,1,2,0.5,1.5,1.5,50",
  ].join("\n");
  const r = leerHistorialCsv(csv);
  assert.deepEqual(r.velas.map((v) => v.t), [Date.UTC(2024, 0, 2), Date.UTC(2024, 0, 3)]);
  assert.equal(r.invalidas, 1);
  assert.equal(r.duplicadas, 1);
  assert.equal(r.velas[0]!.v, 1000);
});

test("acepta tabla pegada con encabezados en español y decimales con coma", () => {
  const csv = "Fecha;Apertura;Máximo;Mínimo;Cierre;Volumen\n02/01/2024;10,5;12,0;9,5;11,5;1.000";
  const r = leerHistorialCsv(csv);
  assert.equal(r.velas.length, 1);
  assert.equal(r.velas[0]!.o, 10.5);
  assert.equal(r.velas[0]!.v, 1000);
});

test("al importar, fines de semana no cuentan como huecos en activos bursátiles", () => {
  const csv = "Date,Open,High,Low,Close\n2024-01-05,10,11,9,10\n2024-01-08,10,11,9,10";
  assert.equal(leerHistorialCsv(csv, "accion").huecos, 0);
  assert.equal(leerHistorialCsv(csv, "cripto").huecos, 1);
});

test("rechaza tablas sin OHLC, fechas inválidas y archivos demasiado grandes", () => {
  assert.throws(() => leerHistorialCsv("Date,Close\n2024-01-01,10"), /Faltan columnas/);
  assert.equal(leerHistorialCsv("Date,Open,High,Low,Close\n31/02/2024,1,2,0.5,1.5").velas.length, 0);
  assert.throws(() => leerHistorialCsv(`Date,Open,High,Low,Close\n${"x".repeat(1_000_001)}`), /1 MB/);
});

test("calcula márgenes, deuda neta y variación entre períodos financieros", () => {
  const filas = leerEmpresaCsv([
    "period,revenue,operatingIncome,netIncome,totalDebt,cash,freeCashFlow,currency",
    "2023,900000,180000,90000,300000,120000,72000,USD",
    "2024,1000000,250000,130000,320000,140000,110000,USD",
  ].join("\n"));
  const r = resumirEmpresa(filas);
  assert.equal(r.actual.periodo, "2024");
  assert.ok(Math.abs((r.cambioIngresosPct ?? 0) - 100 / 9) < 1e-10);
  assert.equal(r.margenOperativoPct, 25);
  assert.equal(r.margenNetoPct, 13);
  assert.equal(r.margenFlujoCajaPct, 11);
  assert.equal(r.deudaNeta, 180000);
});

test("acepta métricas financieras en español y no inventa cambios sin período anterior", () => {
  const filas = leerEmpresaCsv("periodo;ingresos;resultado operativo;resultado neto;deuda total;efectivo;flujo de caja libre;moneda\n2025;1.000,5;200,1;100,2;300,0;150,0;80,1;EUR");
  const r = resumirEmpresa(filas);
  assert.equal(r.actual.ingresos, 1000.5);
  assert.ok(Math.abs((r.margenOperativoPct ?? 0) - 20) < 0.001);
  assert.equal(r.cambioIngresosPct, null);
});
