import test from "node:test";
import assert from "node:assert/strict";
import { calcularRentabilidadLocal, clasificarNegocio } from "../lib/oportunidades/competencia";

test("competencia local: reconoce rubros escritos con acentos y términos comunes", () => {
  assert.equal(clasificarNegocio("Quiero abrir una cafetería de especialidad")[0]?.id, "cafeteria");
  assert.equal(clasificarNegocio("reparacion de celulares y notebooks")[0]?.id, "reparacion-celulares");
  assert.equal(clasificarNegocio("Quiero dar servicio técnico a domicilio de lavadoras y refrigeradores")[0]?.id, "electrodomesticos");
  assert.deepEqual(clasificarNegocio("gasfitería y electricidad de urgencia").map(({ id }) => id), ["electricista", "plomeria"]);
  assert.equal(clasificarNegocio("Taller de bicicletas, scooters y motos de reparto")[0]?.id, "bicicletas");
  assert.equal(clasificarNegocio("un negocio que no identifica el mapa").length, 0);
});

test("rentabilidad local: calcula un escenario con los supuestos ingresados", () => {
  assert.deepEqual(calcularRentabilidadLocal({
    precioPromedio: 10_000,
    clientesMes: 100,
    margenBrutoPct: 60,
    costosFijos: 300_000,
  }), {
    ventasMes: 1_000_000,
    margenBrutoMes: 600_000,
    resultadoOperativoMes: 300_000,
    clientesEquilibrio: 50,
  });
});

test("rentabilidad local: no inventa resultados con entradas incompletas o margen inviable", () => {
  assert.equal(calcularRentabilidadLocal({
    precioPromedio: Number.NaN,
    clientesMes: 100,
    margenBrutoPct: 60,
    costosFijos: 300_000,
  }), null);
  assert.equal(calcularRentabilidadLocal({
    precioPromedio: 10_000,
    clientesMes: 100,
    margenBrutoPct: 0,
    costosFijos: 300_000,
  })?.clientesEquilibrio, null);
});
