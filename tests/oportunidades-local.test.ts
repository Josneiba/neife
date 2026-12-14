import test from "node:test";
import assert from "node:assert/strict";
import { evaluarBrechaLocal, RUBROS_LOCALES, rubroLocalPorId } from "../lib/oportunidades/local";
import { PLANTILLAS } from "../lib/oportunidades/plantillas";

const info = { pocos: 3, muchos: 8, radioM: 800 };
const base = { competidores: 0, malEvaluados: 0, sinTuHorario: 0, ofrecenTuAngulo: 0, tieneAngulo: false };

test("verificador local: datos inválidos no concluyen nada", () => {
  assert.equal(evaluarBrechaLocal(info, { ...base, competidores: Number.NaN }).veredicto, "sin-datos");
  assert.equal(evaluarBrechaLocal(info, { ...base, competidores: 3, malEvaluados: 4 }).veredicto, "sin-datos");
  assert.equal(evaluarBrechaLocal(info, { ...base, competidores: -1 }).veredicto, "sin-datos");
});

test("verificador local: sin competencia no es prueba de demanda", () => {
  const r = evaluarBrechaLocal(info, base);
  assert.equal(r.veredicto, "sin-competencia");
  assert.match(r.siguientePaso, /10 vecinos/);
});

test("verificador local: poca oferta queda abierta; mucha oferta sin hueco, saturada", () => {
  assert.equal(evaluarBrechaLocal(info, { ...base, competidores: 2 }).veredicto, "abierto");
  const sat = evaluarBrechaLocal(info, { ...base, competidores: 12, malEvaluados: 2, sinTuHorario: 3, ofrecenTuAngulo: 2, tieneAngulo: true });
  assert.equal(sat.veredicto, "saturado");
  assert.equal(sat.tono, "malo");
});

test("verificador local: un ángulo libre, reclamos o falta de horario abren un hueco", () => {
  assert.equal(evaluarBrechaLocal(info, { ...base, competidores: 5, tieneAngulo: true }).veredicto, "hueco");
  assert.equal(evaluarBrechaLocal(info, { ...base, competidores: 5, malEvaluados: 2 }).veredicto, "hueco");
  assert.equal(evaluarBrechaLocal(info, { ...base, competidores: 6, sinTuHorario: 3 }).veredicto, "hueco");
  // Con mucha oferta, el hueco no basta para darlo por bueno.
  assert.equal(evaluarBrechaLocal(info, { ...base, competidores: 12, tieneAngulo: true }).veredicto, "competido");
  // Sin hueco y oferta intermedia: competido.
  assert.equal(evaluarBrechaLocal(info, { ...base, competidores: 5, malEvaluados: 1, sinTuHorario: 1, ofrecenTuAngulo: 1, tieneAngulo: true }).veredicto, "competido");
});

test("verificador local: un ángulo que ya ofrecen no cuenta como libre", () => {
  assert.notEqual(evaluarBrechaLocal(info, { ...base, competidores: 5, tieneAngulo: true, ofrecenTuAngulo: 2 }).veredicto, "hueco");
});

test("rubros locales: ids únicos, umbrales coherentes y plantillas asociadas existentes", () => {
  assert.equal(new Set(RUBROS_LOCALES.map((r) => r.id)).size, RUBROS_LOCALES.length);
  for (const r of RUBROS_LOCALES) {
    assert.ok(r.info.muchos > r.info.pocos && r.info.pocos >= 1 && r.info.radioM >= 300, r.id);
    assert.ok(r.info.huecos.length >= 3 && r.info.senalesDeHueco.length >= 2, r.id);
    if (r.plantillaId) assert.ok(PLANTILLAS.some((p) => p.id === r.plantillaId), r.id);
  }
  assert.equal(rubroLocalPorId("minimarket")?.nombre, "Minimarket o almacén");
  assert.equal(rubroLocalPorId("no-existe"), null);
});
