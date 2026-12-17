import test from "node:test";
import assert from "node:assert/strict";
import { COMUNAS, DIVISION, INDICADORES_RESPALDO, PARAMETROS, CITAS, indicadoresDeRespaldo, valor, textoVerificacion } from "../lib/propiedades/herramientas/datos";
import { GRUPOS, HERRAMIENTAS, RECORRIDOS, buscarHerramientas, herramientasDeGrupo } from "../lib/propiedades/herramientas/catalogo";
import { DEFS } from "../lib/propiedades/herramientas/defs";
import { CALCULOS } from "../lib/propiedades/herramientas/calculos";
import type { Campo, DefHerramienta } from "../lib/propiedades/herramientas/tipos";

test("la división político-administrativa tiene 16 regiones, 56 provincias y 346 comunas", () => {
  assert.equal(DIVISION.regiones.length, 16);
  assert.equal(DIVISION.regiones.reduce((a, r) => a + r.provincias.length, 0), 56);
  assert.equal(COMUNAS.length, DIVISION.total_esperado);
  assert.equal(COMUNAS.length, 346);
});

test("las comunas por región suman lo esperado y no se repiten", () => {
  const esperado: Record<string, number> = { "arica-parinacota": 4, tarapaca: 7, antofagasta: 9, atacama: 9, coquimbo: 15, valparaiso: 38, metropolitana: 52, ohiggins: 33, maule: 30, nuble: 21, biobio: 33, araucania: 32, "los-rios": 12, "los-lagos": 30, aysen: 10, magallanes: 11 };
  for (const [id, n] of Object.entries(esperado)) assert.equal(COMUNAS.filter((c) => c.regionId === id).length, n, id);
  assert.equal(new Set(COMUNAS.map((c) => c.id)).size, 346);
  assert.equal(new Set(COMUNAS.map((c) => c.nombre)).size, 346);
});

test("todo parámetro legal trae fuente, vigente_desde y verificado_en", () => {
  const fecha = /^(\d{4}-\d{2}-\d{2}|pendiente)$/;
  assert.ok(Object.keys(PARAMETROS).length >= 20);
  for (const [k, p] of Object.entries(PARAMETROS)) {
    assert.ok(p.fuente && p.fuente.length > 5, `${k}: falta fuente`);
    assert.match(p.vigente_desde, fecha, `${k}: vigente_desde`);
    assert.match(p.verificado_en, fecha, `${k}: verificado_en`);
    assert.ok(["alta", "media", "baja"].includes(p.confianza), `${k}: confianza`);
  }
});

test("las cifras clave verificadas tienen los valores esperados", () => {
  assert.equal(valor("timbres_tasa_mensual"), 0.00066);
  assert.equal(valor("timbres_tope"), 0.008);
  assert.equal(valor("exencion_mayor_valor_uf"), 8000);
  assert.equal(valor("monitorio_dias_pago"), 10);
  assert.equal(PARAMETROS.garantia_tope_legal_meses.valor, null, "no se afirma un tope legal de garantía que no se encontró");
  assert.match(textoVerificacion("iva"), /por confirmar/);
  assert.match(textoVerificacion("timbres_tope"), /verificado el 2026-12-14/);
});

test("los indicadores de respaldo son válidos y llevan fecha", () => {
  const i = indicadoresDeRespaldo();
  assert.ok(i.uf.valor > 30_000 && i.uf.valor < 60_000);
  assert.match(i.uf.fecha, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(i.origen, "respaldo");
  assert.match(INDICADORES_RESPALDO.api, /^https:\/\//);
});

test("el catálogo tiene 27 herramientas únicas, con grupo válido y definición", () => {
  assert.equal(HERRAMIENTAS.length, 27);
  assert.deepEqual(HERRAMIENTAS.map((h) => h.id), Array.from({ length: 27 }, (_, i) => `P${String(i + 1).padStart(2, "0")}`));
  assert.equal(new Set(HERRAMIENTAS.map((h) => h.slug)).size, 27);
  for (const h of HERRAMIENTAS) {
    assert.ok(GRUPOS.some((g) => g.id === h.grupo), h.id);
    assert.ok(DEFS[h.id], `${h.id} sin definición`);
    assert.ok(h.ayuda.length > 10 && h.entrega.length > 10, h.id);
  }
  assert.equal(GRUPOS.length, 6);
});

test("los recorridos usan herramientas existentes y los atajos aparecen en el grupo que corresponde", () => {
  assert.equal(RECORRIDOS.length, 4);
  for (const r of RECORRIDOS) for (const id of r.pasos) assert.ok(HERRAMIENTAS.some((h) => h.id === id), `${r.nombre}:${id}`);
  assert.ok(herramientasDeGrupo("corredores").some((h) => h.id === "P07"), "el revisor de contrato es atajo de corredores");
  assert.ok(herramientasDeGrupo("propietario").some((h) => h.id === "P23" && h.tituloEnGrupo === "Renta sugerida"));
});

test("la búsqueda encuentra herramientas sin importar tildes", () => {
  assert.ok(buscarHerramientas("garantia").some((h) => h.id === "P09"));
  assert.ok(buscarHerramientas("dividendo").some((h) => h.id === "P13"));
  assert.equal(buscarHerramientas("zzzzzz").length, 0);
  assert.ok(buscarHerramientas("contrato", "corredores").length >= 1);
});

function todosLosCampos(def: DefHerramienta): Campo[] {
  if (def.motor === "calculadora") return def.campos;
  if (def.motor === "compuesta") return def.partes.flatMap((p) => todosLosCampos(p.def));
  return [];
}
function todasLasCalculadoras(def: DefHerramienta): string[] {
  if (def.motor === "calculadora") return [def.calculo];
  if (def.motor === "compuesta") return def.partes.flatMap((p) => todasLasCalculadoras(p.def));
  return [];
}

test("cada formulario nombra un cálculo que existe y tiene ids de campo únicos", () => {
  for (const [id, def] of Object.entries(DEFS)) {
    for (const c of todasLasCalculadoras(def)) assert.equal(typeof CALCULOS[c], "function", `${id}: cálculo ${c}`);
    if (def.motor === "calculadora") {
      const ids = def.campos.map((c) => c.id);
      assert.equal(new Set(ids).size, ids.length, `${id}: ids duplicados`);
      for (const c of def.campos) if (c.visibleSi) assert.ok(ids.includes(c.visibleSi.campo), `${id}: visibleSi ${c.visibleSi.campo}`);
    }
  }
  assert.ok(todosLosCampos(DEFS.P23).some((c) => c.tipo === "filas"));
});

test("las listas de verificación tienen ids únicos y las citas existen", () => {
  for (const id of ["P01", "P06", "P11", "P15", "P21"] as const) {
    const def = DEFS[id];
    const lista = def.motor === "compuesta" ? def.partes.map((p) => p.def).find((d) => d.motor === "checklist") : def;
    assert.equal(lista?.motor, "checklist", id);
    if (lista?.motor !== "checklist") continue;
    const ids = lista.grupos.flatMap((g) => g.items.map((i) => i.id));
    assert.equal(new Set(ids).size, ids.length, `${id}: ids de items repetidos`);
    for (const g of lista.grupos) for (const it of g.items) if (it.cita) assert.ok(CITAS[it.cita], `${id}/${it.id}: cita ${it.cita}`);
  }
});

import { DONDE_PEDIR, coberturaDondePedir, dondePedirEn } from "../lib/propiedades/herramientas/donde-pedir";
import { comunaPorId } from "../lib/propiedades/herramientas/datos";

test("«dónde pedir»: toda comuna con dato existe y verifica fecha; sin dato se dice y no se supone", () => {
  for (const id of Object.keys(DONDE_PEDIR.porComuna)) assert.ok(comunaPorId(id), `comuna desconocida ${id}`);
  const cob = coberturaDondePedir();
  assert.equal(cob.total, 346);
  assert.ok(cob.conDato <= cob.total);
  const r = dondePedirEn("nunoa");
  assert.equal(r.comuna, "Ñuñoa");
  if (cob.conDato === 0) assert.equal(r.conservador, null, "sin dato verificado no se inventa el Conservador");
  assert.ok(r.generales.some((g) => g.id === "sii") && r.generales.every((g) => g.url.startsWith("https://")));
  assert.equal(dondePedirEn("no-existe").comuna, "");
});
