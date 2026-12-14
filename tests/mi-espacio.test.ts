import test from "node:test";
import assert from "node:assert/strict";
import { calcularExportacion, calcularImportacion, leerExportacion, leerImportacion } from "../lib/comercio/costos";
import { buscarFondos, leerPerfil, type Perfil } from "../lib/fondos/buscar";
import { FONDOS } from "../lib/fondos/catalogo";
import { armarRuta, ETAPAS, progreso, TAREAS_BASE } from "../lib/ruta/etapas";
import { PLANTILLAS } from "../lib/oportunidades/plantillas";
import { registroAbierto } from "../lib/cuenta/registro";

const importacion = { unidades: 100, fobUsd: 1000, fleteUsd: 200, seguroUsd: 0, tipoCambio: 1000, arancelPct: 6, otrosImpuestosPct: 0, recuperaIva: true, agenteAduana: 50000, puertoAlmacenaje: 30000, transporteInterno: 20000, otrosGastos: 0, precioVentaUnidad: 20000 };

test("importación: las cuentas se pueden rehacer a mano", () => {
  const r = calcularImportacion(importacion);
  assert.equal(r.cif, 1_200_000);
  assert.equal(r.arancel, 72_000); // 6 % del CIF
  assert.equal(r.iva, 241_680); // 19 % de (CIF + arancel)
  assert.equal(r.costoNeto, 1_372_000);
  assert.equal(r.cajaNecesaria, 1_613_680); // el IVA hay que tenerlo en aduana
  assert.equal(r.costoUnidad, 13_720);
  assert.equal(r.margenUnidad, 6_280);
  assert.ok(Math.abs((r.margenPct ?? 0) - 0.314) < 1e-9);
  const sin = calcularImportacion({ ...importacion, recuperaIva: false });
  assert.equal(sin.costoUnidad, 16_137); // sin recuperar IVA, el IVA es costo
  assert.ok(r.sensibilidad.find((s) => s.etiqueta.includes("10 % más caro"))!.costoUnidad > r.costoUnidad);
  assert.equal(calcularImportacion({ ...importacion, precioVentaUnidad: null }).margenUnidad, null);
});

test("exportación: margen, comisión y flete CIF", () => {
  const base = { unidades: 100, precioUsdUnidad: 50, incoterm: "FOB" as const, fleteUsd: 0, seguroUsd: 0, tipoCambio: 900, costoProduccionUnidad: 20000, transporteInterno: 100000, agenteExportador: 50000, documentos: 30000, embalaje: 20000, otrosGastos: 0, comisionPct: 5, diasCobro: 45 };
  const r = calcularExportacion(base);
  assert.equal(r.ingresos, 4_500_000);
  assert.equal(r.costoTotal, 2_425_000);
  assert.equal(r.margen, 2_075_000);
  const cif = calcularExportacion({ ...base, incoterm: "CIF", fleteUsd: 300, seguroUsd: 20 });
  assert.equal(cif.fleteAsumido, 288_000);
  assert.equal(cif.margen, 2_075_000 - 288_000);
  assert.ok(r.sensibilidad.find((s) => s.etiqueta.includes("10 % más barato"))!.margen < r.margen);
});

test("lectura de formularios: pide lo que falta y no inventa valores", () => {
  const vacio = leerImportacion({});
  assert.ok(!vacio.ok && vacio.errores.some((e) => /unidades/.test(e)) && vacio.errores.some((e) => /IVA/.test(e)));
  const ok = leerImportacion({ unidades: "100", fobUsd: "1.000", fleteUsd: "200", seguroUsd: "0", tipoCambio: "1000", arancelPct: "6", agenteAduana: "50.000", puertoAlmacenaje: "30000", transporteInterno: "20000", recuperaIva: "si" });
  assert.ok(ok.ok && ok.entrada.fobUsd === 1000 && ok.entrada.precioVentaUnidad === null);
  assert.ok(!leerImportacion({ ...({} as Record<string, string>), unidades: "-3", fobUsd: "x" }).ok);
  const sinIncoterm = leerExportacion({ unidades: "10", precioUsdUnidad: "5", tipoCambio: "900" });
  assert.ok(!sinIncoterm.ok && sinIncoterm.errores.some((e) => /FOB/.test(e)));
});

const perfil = (p: Partial<Perfil>): Perfil => ({ etapa: "idea", formalizado: false, cesante: false, mujer: false, tipo: "tradicional", ...p });
const ids = (p: Perfil) => buscarFondos(p, new Date("2026-12-12")).map((e) => e.fondo.id);

test("fondos: el catálogo es consistente", () => {
  assert.equal(new Set(FONDOS.map((f) => f.id)).size, FONDOS.length);
  for (const f of FONDOS) {
    assert.ok(f.url.startsWith("https://") && f.etapas.length && f.ojo && f.verificado, f.id);
    if (f.proximoCierre) assert.match(f.proximoCierre, /^\d{4}-\d{2}-\d{2}$/);
  }
});

test("fondos: calza según etapa, formalización, condición y tipo", () => {
  const a = ids(perfil({ cesante: true }));
  assert.ok(a.includes("capital-semilla-modo-empleo") && a.includes("capital-semilla-emprende"));
  assert.ok(!ids(perfil({ cesante: false })).includes("capital-semilla-modo-empleo"));
  assert.ok(!ids(perfil({ cesante: true, formalizado: true })).includes("capital-semilla-modo-empleo"));
  assert.ok(!ids(perfil({})).includes("capital-abeja-emprende") && ids(perfil({ mujer: true })).includes("capital-abeja-emprende"));
  const crece = buscarFondos(perfil({ etapa: "operando" })).find((e) => e.fondo.id === "crece")!;
  assert.equal(crece.nivel, "casi"); // le falta formalizarse
  assert.equal(buscarFondos(perfil({ etapa: "operando", formalizado: true })).find((e) => e.fondo.id === "crece")!.nivel, "calza");
  assert.ok(ids(perfil({ etapa: "escalando", formalizado: true, tipo: "innovador" })).includes("expande"));
  assert.ok(!ids(perfil({ etapa: "escalando", formalizado: true, tipo: "tradicional" })).includes("expande"));
  assert.equal(ids(perfil({})).at(-1), "chile-emprende"); // el buscador oficial siempre queda como respaldo
});

test("fondos: no muestra cierres vencidos ni se supone un perfil", () => {
  assert.equal(leerPerfil({}), null);
  assert.equal(leerPerfil({ etapa: "idea" }), null);
  assert.deepEqual(leerPerfil({ etapa: "idea", tipo: "agro", cesante: "si" }), { etapa: "idea", tipo: "agro", formalizado: false, cesante: true, mujer: false });
  const f = FONDOS.find((x) => x.id === "crece")!;
  const viejo = { ...f, proximoCierre: "2020-01-01" };
  FONDOS.splice(FONDOS.indexOf(f), 1, viejo);
  try {
    assert.equal(buscarFondos(perfil({ etapa: "operando", formalizado: true }), new Date("2026-12-12")).find((e) => e.fondo.id === "crece")!.cierre, null);
  } finally {
    FONDOS.splice(FONDOS.indexOf(viejo), 1, f);
  }
});

test("ruta: tareas por tipo, oportunidad suma pasos y la etapa actual avanza con lo marcado", () => {
  for (const t of ["negocio", "importacion", "exportacion"] as const) {
    const ts = armarRuta(t, null, []);
    for (const e of ETAPAS) assert.ok(ts.some((x) => x.etapa === e), `${t}: etapa ${e} vacía`);
    assert.equal(new Set(ts.map((x) => x.clave)).size, ts.length);
  }
  assert.ok(armarRuta("importacion", null, []).some((t) => t.clave === "for.agente"));
  assert.ok(!armarRuta("negocio", null, []).some((t) => t.clave === "for.agente"));
  assert.equal(new Set(TAREAS_BASE.map((t) => t.clave)).size, TAREAS_BASE.length);
  for (const t of TAREAS_BASE) assert.ok(!t.enlace || t.enlace.url.startsWith("/") || t.enlace.url.startsWith("https://"), t.clave);

  const op = PLANTILLAS[0]!;
  const conOp = armarRuta("negocio", op.id, []);
  assert.equal(conOp.filter((t) => t.origen === "oportunidad").length, op.validar.length + op.permisos.length + op.riesgos.length);

  const ini = progreso(armarRuta("negocio", null, []));
  assert.equal(ini.actual, "idea");
  const todasIdea = armarRuta("negocio", null, []).filter((t) => t.etapa === "idea").map((t) => ({ clave: t.clave, etapa: t.etapa, titulo: null, hechaEn: "2026-12-12", nota: "mi nota" }));
  const p2 = progreso(armarRuta("negocio", null, todasIdea));
  assert.equal(p2.actual, "validacion");
  assert.ok(armarRuta("negocio", null, todasIdea).find((t) => t.clave === todasIdea[0]!.clave)!.nota === "mi nota");
  const propia = armarRuta("negocio", null, [{ clave: "x:1", etapa: "crecimiento", titulo: "Hablar con el contador", hechaEn: null, nota: null }]);
  assert.ok(propia.some((t) => t.clave === "x:1" && t.origen === "propia"));
});

test("registro: cerrado salvo que se abra explícitamente", () => {
  const antes = process.env.NEIFE_REGISTRO_ABIERTO;
  try {
    delete process.env.NEIFE_REGISTRO_ABIERTO;
    assert.equal(registroAbierto(), false);
    process.env.NEIFE_REGISTRO_ABIERTO = "0";
    assert.equal(registroAbierto(), false);
    process.env.NEIFE_REGISTRO_ABIERTO = "1";
    assert.equal(registroAbierto(), true);
  } finally {
    if (antes === undefined) delete process.env.NEIFE_REGISTRO_ABIERTO;
    else process.env.NEIFE_REGISTRO_ABIERTO = antes;
  }
});
