import assert from "node:assert/strict";
import test from "node:test";
import { cargarTratados } from "../lib/tratados/datos";
import { buscarPais, contarConAcuerdo, fichaPais, listarPaises, normalizarPais } from "../lib/tratados/consulta";
import { OPERACIONES, conContexto, esOperacion } from "../lib/tratados/operaciones";
import { PASOS_REVISION } from "../lib/tratados/contenido";

function datos() {
  const c = cargarTratados();
  assert.ok(c.ok, "los archivos de tratados deben cumplir el contrato");
  return c.datos;
}

test("los archivos cumplen el contrato y no hay acuerdos repetidos", () => {
  const d = datos();
  assert.equal(d.acuerdos.length, 36);
  assert.equal(new Set(d.acuerdos.map((a) => a.id)).size, d.acuerdos.length);
});

test("todo acuerdo tiene fuente oficial de SUBREI y todo enlace es https", () => {
  for (const a of datos().acuerdos) {
    assert.match(a.enlaces.pagina, /^https:\/\/www\.subrei\.gob\.cl\//, a.id);
    for (const u of Object.values(a.enlaces)) if (u) assert.ok(u.startsWith("https://"), `${a.id}: ${u}`);
    assert.ok(a.verificado_en >= "2026-01-01", a.id);
  }
});

test("los enlaces de doble tributación apuntan al SII", () => {
  for (const c of datos().convenios) if (c.pdf) assert.match(c.pdf, /^https:\/\/www\.sii\.cl\//, c.pais);
});

test("hay 66 economías con acuerdo comercial", () => {
  assert.equal(contarConAcuerdo(listarPaises(datos())), 66);
});

test("los alias de país se unifican", () => {
  assert.equal(normalizarPais("Nueva Zelandia"), "Nueva Zelanda");
  assert.equal(normalizarPais("Estados Unidos de América"), "Estados Unidos");
  const d = datos();
  assert.deepEqual(buscarPais(d, "Corea del Sur")?.acuerdos.map((a) => a.id).sort(), ["corea-del-sur", "depa"]);
});

test("un país de un bloque hereda los acuerdos del bloque", () => {
  const d = datos();
  const chile = buscarPais(d, "Perú")!;
  const ids = chile.acuerdos.map((a) => a.id);
  for (const esperado of ["peru", "cptpp", "alianza-del-pacifico"]) assert.ok(ids.includes(esperado), esperado);
  const aleman = buscarPais(d, "Alemania")!;
  assert.deepEqual(aleman.acuerdos.map((a) => a.id), ["union-europea"]);
});

test("un país con solo convenio tributario no queda sin ficha", () => {
  const d = datos();
  const rusia = buscarPais(d, "Rusia");
  assert.ok(rusia);
  const f = fichaPais(d, rusia!, "invertir_en_chile");
  assert.equal(f.sinAcuerdo, true);
  assert.ok(f.bloques.some((b) => b.clave === "doble" && b.puntos[0].estado === "si"));
});

test("cada punto de una ficha lleva su fuente", () => {
  const d = datos();
  for (const p of listarPaises(d)) {
    for (const op of OPERACIONES) {
      for (const b of fichaPais(d, p, op.clave).bloques) {
        for (const pt of b.puntos) assert.ok(pt.fuente?.url.startsWith("https://"), `${p.nombre}/${op.clave}/${b.clave}: ${pt.texto}`);
      }
    }
  }
});

test("el capítulo de inversión solo se marca «sí» si el índice oficial lo trae o SUBREI publica el documento", () => {
  const d = datos();
  for (const a of d.acuerdos) {
    const f = fichaPais(d, { nombre: a.partes[0] ?? a.nombre, acuerdos: [a], doble: null }, "invertir_afuera");
    const cap = f.bloques.find((b) => b.clave === "inversion")!.puntos[0];
    const esperado = a.capitulos.inversion === true || (a.capitulos.inversion === null && a.enlaces.capitulo_inversion) ? "si" : a.capitulos.inversion === false ? "no" : "sin_dato";
    assert.equal(cap.estado, esperado, a.id);
  }
});

test("operaciones y enlaces con contexto", () => {
  assert.ok(esOperacion("exportar"));
  assert.ok(!esOperacion("hackear"));
  assert.equal(conContexto("/x", { op: "importar", pais: "Perú" }), "/x?op=importar&pais=Per%C3%BA");
  assert.equal(conContexto("/x", {}), "/x");
  for (const o of OPERACIONES) assert.ok(PASOS_REVISION[o.clave].pasos.length >= 4);
});

test("ningún texto promete ni recomienda", () => {
  const d = datos();
  const prohibidas = /\b(te conviene|recomendamos|garantiz|aseguramos|mejor opción)\b/i;
  for (const a of d.acuerdos) assert.doesNotMatch(`${a.resumen} ${a.arancel.resumen ?? ""}`, prohibidas, a.id);
  for (const o of OPERACIONES) for (const p of PASOS_REVISION[o.clave].pasos) assert.doesNotMatch(p.texto, prohibidas);
});
