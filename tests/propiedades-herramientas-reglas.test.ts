import test from "node:test";
import assert from "node:assert/strict";
import { DEFS } from "../lib/propiedades/herramientas/defs";
import { evaluarBanderas, revisarTexto, textoRevisable } from "../lib/propiedades/herramientas/reglas";
import { normalizar, fragmento } from "../lib/propiedades/herramientas/texto";
import { resumirEntorno, consultaOverpass, minutosCaminando, distanciaMetros } from "../lib/propiedades/herramientas/entorno";
import { CITAS } from "../lib/propiedades/herramientas/datos";
import type { PreguntaBandera, ReglaTexto } from "../lib/propiedades/herramientas/tipos";

const contrato = DEFS.P07.motor === "reglas" && DEFS.P07.modo === "texto" ? DEFS.P07.reglas : [];
const corretaje = (() => { const p = DEFS.P19; return p.motor === "compuesta" && p.partes[0].def.motor === "reglas" && p.partes[0].def.modo === "texto" ? p.partes[0].def.reglas : []; })();
const preguntas = DEFS.P14.motor === "reglas" && DEFS.P14.modo === "preguntas" ? DEFS.P14.preguntas : [];

const MALO = `CONTRATO DE ARRENDAMIENTO. Entre Ana Pérez, RUT 12.345.678-9, y Luis Soto, RUT 9.876.543-2. El inmueble ubicado en Avenida Ejemplo 123, comuna de Ñuñoa. Plazo: 12 meses, con renovación automática. La renta mensual es de $450.000, pagadera dentro de los primeros 5 días de cada mes. La renta se reajustará a sola discreción del arrendador. Se entrega una garantía de dos meses de renta que no será devuelta si existen daños. El arrendador podrá ingresar al inmueble en cualquier momento. Todas las reparaciones serán de cargo del arrendatario. El arrendatario renunciará a todo derecho a reclamar indemnización. El contrato terminará de pleno derecho, sin necesidad de juicio. `;
const BUENO = `CONTRATO DE ARRENDAMIENTO ante notario. Entre Ana Pérez, RUT 12.345.678-9, y Luis Soto, RUT 9.876.543-2. El inmueble ubicado en Avenida Ejemplo 123, comuna de Ñuñoa, se destina a vivienda. Plazo de 12 meses. La renta mensual es de $450.000, pagadera dentro de los primeros 5 días de cada mes. La renta se reajustará cada seis meses según la variación del IPC. Garantía de un mes de renta, que se devolverá dentro de 30 días desde la restitución, con comprobantes de cualquier descuento. Gastos comunes y consumos de luz, agua y gas serán de cargo del arrendatario; las contribuciones, del arrendador. El arrendatario hará las reparaciones locativas y el arrendador las necesarias. Se prohíbe el subarriendo sin autorización. El arrendador visitará con aviso previo de dos días. Término anticipado con aviso de 30 días. Se firma acta de entrega con fotografías. Las partes fijan domicilio en Santiago y se someten a los tribunales ordinarios. `.repeat(1);

const temas = (texto: string, reglas: ReglaTexto[]) => {
  const r = revisarTexto(texto, reglas);
  const por = Object.fromEntries(r.hallazgos.map((h) => [h.id, h]));
  return { r, por };
};

test("normalizar conserva el largo del texto y quita tildes y mayúsculas", () => {
  const t = "AÑOS de Garantía: ñandú, ÁÉÍÓÚ, ü";
  const n = normalizar(t);
  assert.equal(n.length, t.length);
  assert.equal(n, "anos de garantia: nandu, aeiou, u");
  assert.equal(normalizar("Hola 😀 Mundo").length, "Hola 😀 Mundo".length);
  assert.equal(fragmento("abc", 0, 3), "abc");
});

test("el revisor de contrato marca lo riesgoso y lo cita", () => {
  const { r, por } = temas(MALO, contrato);
  assert.ok(r.alta >= 4, `esperaba al menos 4 alertas importantes, hubo ${r.alta}`);
  assert.ok(por.reajuste.mensajes.some((m) => m.nivel === "alta"), "reajuste unilateral");
  assert.ok(por.garantia.mensajes.some((m) => m.nivel === "media" && /más de un mes/.test(m.texto)), "garantía de dos meses");
  assert.ok(por.garantia.mensajes.some((m) => m.nivel === "alta"), "pérdida de garantía");
  assert.ok(por.reparaciones.mensajes.some((m) => m.nivel === "alta"));
  assert.ok(por.visitas.mensajes.some((m) => m.nivel === "alta"));
  assert.ok(por.mora.mensajes.some((m) => m.nivel === "alta"), "término sin tribunal");
  assert.ok(por.renuncia.mensajes.some((m) => m.nivel === "alta"));
  assert.ok(por.plazo.mensajes.some((m) => /renovación automática/.test(m.texto)));
  assert.ok(por.reajuste.fragmento && /discreción/.test(por.reajuste.fragmento), "muestra el texto encontrado con sus tildes originales");
  assert.equal(por.reajuste.estado, "revisar");
  assert.ok(por.acta.estado === "falta" && por.acta.mensajes.length > 0, "sin acta de entrega");
});

test("un contrato razonable no dispara alertas importantes", () => {
  const { r, por } = temas(BUENO, contrato);
  assert.equal(r.alta, 0, JSON.stringify(r.hallazgos.filter((h) => h.mensajes.some((m) => m.nivel === "alta")).map((h) => h.tema)));
  assert.equal(por.garantia.estado, "ok");
  assert.equal(por.reajuste.estado, "ok");
  assert.equal(por.acta.estado, "ok");
  assert.equal(por.partes.estado, "ok");
});

test("sin garantía en el texto se avisa, y sin plazo de devolución también", () => {
  const sinGarantia = temas(BUENO.replace(/Garantía de un mes[^.]*\./, ""), contrato);
  assert.equal(sinGarantia.por.garantia.estado, "falta");
  const sinPlazo = temas(BUENO.replace("que se devolverá dentro de 30 días desde la restitución, con comprobantes de cualquier descuento", "como respaldo"), contrato);
  assert.ok(sinPlazo.por.garantia.mensajes.some((m) => /cuándo ni cómo se devuelve/.test(m.texto)));
  const devuelta = temas("Garantía de un mes que será devuelta al término del contrato. ".repeat(3), contrato);
  assert.ok(!devuelta.por.garantia.mensajes.some((m) => /cuándo ni cómo/.test(m.texto)), "«devuelta» cuenta como plazo de devolución");
});

test("el revisor de corretaje detecta comisión aunque venda el propietario y falta de IVA", () => {
  const t = "CONTRATO DE CORRETAJE. RUT 12.345.678-9. La comisión será de 3% del precio. El encargo es con exclusividad, y la comisión se debe aun si el propietario vende por su cuenta. Plazo de 90 días, con renovación automática. Multa de dos meses por terminar el encargo. ".repeat(2);
  const { por } = temas(t, corretaje);
  assert.ok(por.exclusividad.mensajes.some((m) => m.nivel === "alta"));
  assert.ok(por.comision.mensajes.some((m) => /IVA/.test(m.texto)));
  assert.ok(por.plazo.mensajes.some((m) => /automáticamente/.test(m.texto)));
  assert.ok(por.termino.mensajes.some((m) => m.nivel === "alta"));
});

test("las reglas son expresiones válidas y todas sus citas existen", () => {
  for (const r of [...contrato, ...corretaje]) {
    for (const p of r.patrones) new RegExp(p, "i");
    for (const c of r.presente ?? []) { new RegExp(c.si, "i"); if (c.no_si) new RegExp(c.no_si, "i"); }
    for (const id of r.citas ?? []) assert.ok(CITAS[id], `${r.id}: cita ${id}`);
    assert.ok(r.explicacion.length > 15, r.id);
  }
  assert.ok(contrato.length >= 15 && corretaje.length >= 8);
});

test("las reglas no se quedan colgadas con textos largos (sin retroceso catastrófico)", () => {
  const largo = ("renta garantía reajuste arrendatario reparaciones ".repeat(2000)).slice(0, 100_000);
  const t0 = Date.now();
  revisarTexto(largo, contrato);
  revisarTexto(largo, corretaje);
  assert.ok(Date.now() - t0 < 2000, `tardó ${Date.now() - t0} ms`);
});

test("textoRevisable rechaza textos cortos", () => {
  assert.equal(textoRevisable("hola").ok, false);
  assert.equal(textoRevisable(MALO.repeat(2)).ok, true);
});

test("banderas rojas: «sí» activa, «no sé» no cuenta y el nivel sube con la gravedad", () => {
  assert.equal(preguntas.length, 20);
  assert.equal(evaluarBanderas({}, preguntas).nivel, "sin-datos");
  const bajo = evaluarBanderas({ reglamento: true, dueno: false }, preguntas);
  assert.equal(bajo.nivel, "bajo");
  const medio = evaluarBanderas({ contribuciones: true }, preguntas);
  assert.equal(medio.nivel, "medio");
  const alto = evaluarBanderas({ hipoteca: true, dueno: undefined }, preguntas);
  assert.equal(alto.nivel, "alto");
  assert.equal(alto.activadas.length, 1);
  assert.equal(alto.respondidas, 1);
  const ids = preguntas.map((p: PreguntaBandera) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const p of preguntas) { assert.ok(p.porque && p.que_hacer, p.id); if (p.cita) assert.ok(CITAS[p.cita], p.id); }
});

test("entorno: distancia, minutos a pie y conteo por tramo", () => {
  const centro = { lat: -33.4569, lon: -70.5987, nombre: "Prueba" };
  assert.ok(Math.abs(distanciaMetros(0, 0, 0, 0.001) - 111.19) < 0.5);
  assert.equal(minutosCaminando(308), 5);
  const mover = (m: number) => ({ lat: centro.lat + m / 111_190, lon: centro.lon });
  const el = (id: number, m: number, tags: Record<string, string>) => ({ type: "node", id, ...mover(m), tags });
  const r = resumirEntorno([
    el(1, 100, { highway: "bus_stop", name: "Paradero A" }),
    el(2, 300, { highway: "bus_stop" }),
    el(3, 700, { railway: "subway_entrance", name: "Metro" }),
    el(4, 900, { amenity: "pharmacy", name: "Farmacia" }),
    el(5, 200, { amenity: "school", name: "Colegio" }),
    el(6, 150, { shop: "supermarket", name: "Super" }),
    el(7, 150, { shop: "clothes" }),
    el(1, 100, { highway: "bus_stop", name: "Paradero A" }),
    { type: "way", id: 9, center: mover(400), tags: { shop: "mall", name: "Mall" } },
  ], centro);
  const t = Object.fromEntries(r.porCategoria.map((c) => [c.id, c]));
  assert.equal(t.transporte.a5, 2, "dos paraderos a 100 y 300 m; el duplicado no se cuenta dos veces");
  assert.equal(t.transporte.a10, 2);
  assert.equal(t.transporte.a15, 3);
  assert.equal(t.transporte.masCercano?.nombre, "Paradero A");
  assert.equal(t.salud.a15, 1);
  assert.equal(t.salud.a10, 0);
  assert.equal(t.educacion.a5, 1);
  assert.equal(t.comercio.a5, 1);
  assert.equal(t.comercio.a10, 2, "el mall viene como «way» con centro");
  assert.equal(r.lugares.length, 7, "la tienda de ropa no es una categoría y el duplicado no se repite");
  assert.match(consultaOverpass(-33.4, -70.6), /around:1000,-33.4,-70.6/);
});
