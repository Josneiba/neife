import test from "node:test";
import assert from "node:assert/strict";
import { comision, estadoVisible, periodosAGenerar, porVencer, sumarMes, venceDe } from "../lib/propiedades/calculo";
import { cuentaPuedeUsarPropiedades } from "../lib/propiedades/acceso";

test("solo cuentas activas y con correo verificado pueden usar Propiedades", () => {
  assert.equal(cuentaPuedeUsarPropiedades("activo", true), true);
  assert.equal(cuentaPuedeUsarPropiedades("activo", false), false);
  assert.equal(cuentaPuedeUsarPropiedades("pendiente", true), false);
  assert.equal(cuentaPuedeUsarPropiedades("rechazado", true), false);
});

test("sumarMes cruza el año", () => {
  assert.equal(sumarMes("2026-11"), "2026-12");
  assert.equal(sumarMes("2026-12"), "2027-01");
  assert.equal(sumarMes("2026-01", -1), "2025-12");
});

test("periodosAGenerar parte del mes de registro, no del inicio antiguo", () => {
  assert.deepEqual(periodosAGenerar("2024-03-01", "2026-09-10", "2027-03-01", "2026-11-29"), ["2026-09", "2026-10", "2026-11"]);
});

test("periodosAGenerar respeta inicio futuro y fin de contrato", () => {
  assert.deepEqual(periodosAGenerar("2027-01-01", "2026-11-01", "2027-12-31", "2026-11-29"), []);
  assert.deepEqual(periodosAGenerar("2026-01-01", "2026-01-05", "2026-03-31", "2026-11-29"), ["2026-01", "2026-02", "2026-03"]);
});

test("estadoVisible deduce el atraso", () => {
  assert.equal(estadoVisible("pendiente", "2026-11-05", "2026-11-29"), "atrasado");
  assert.equal(estadoVisible("informado", "2026-11-05", "2026-11-29"), "atrasado");
  assert.equal(estadoVisible("pendiente", "2026-12-05", "2026-11-29"), "pendiente");
  assert.equal(estadoVisible("pagado", "2026-10-05", "2026-11-29"), "pagado");
});

test("venceDe, comisión y contratos por vencer", () => {
  assert.equal(venceDe("2026-11", 5), "2026-11-05");
  assert.equal(comision(500000, 8), 40000);
  assert.equal(porVencer("2027-01-15", "2026-11-29"), true);
  assert.equal(porVencer("2027-03-15", "2026-11-29"), false);
  assert.equal(porVencer("2026-11-01", "2026-11-29"), false);
});
