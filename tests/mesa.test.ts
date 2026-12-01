import assert from "node:assert/strict";
import test from "node:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { cargarSnapshot } from "../lib/inversion/datos";
import { ENTRADA_INICIAL, evaluar } from "../lib/inversion/simulador";
import { balancear, claridadDe, correrMesa, debatir, hallazgo, validarHallazgos } from "../lib/mesa/motor";
import { mesaInversion, sensibilidad } from "../lib/mesa/mesas/inversion";
import { detectarAntecedentes, mesaLegal, type ContextoLegal } from "../lib/mesa/mesas/legal";
import { mesaPropiedades, type ResumenProp } from "../lib/mesa/mesas/propiedades";
import type { Mesa } from "../lib/mesa/tipos";

const snap = () => {
  const c = cargarSnapshot();
  assert.ok(c.ok);
  return c.snapshot;
};

function auditar(m: Mesa) {
  for (const i of m.informes) for (const h of i.hallazgos) {
    assert.ok(h.evidencia.length > 0, `${h.id} sin evidencia`);
    assert.doesNotMatch(h.texto, /te conviene|recomendamos|garantizad|sin riesgo/i, h.id);
  }
  assert.equal(m.debate.length, 4);
  assert.equal(m.riesgo.length, 3);
  assert.ok(m.sintesis.lectura.length > 20);
  assert.match(m.sintesis.aviso, /sin inteligencia artificial de pago/);
}

test("la validación descarta hallazgos sin evidencia o con lenguaje de recomendación", () => {
  const ok = hallazgo({ id: "a", tema: "t", lado: "favor", peso: 1, texto: "algo", evidencia: [{ clave: "x", valor: 1 }] });
  const sin = hallazgo({ id: "b", tema: "t", lado: "favor", peso: 1, texto: "algo" });
  const recomienda = hallazgo({ id: "c", tema: "t", lado: "favor", peso: 1, texto: "Te conviene invertir ya", evidencia: [{ clave: "x", valor: 1 }] });
  const nan = hallazgo({ id: "d", tema: "t", lado: "favor", peso: 1, texto: "algo", evidencia: [{ clave: "x", valor: Number.NaN }] });
  const dup = { ...ok };
  const r = validarHallazgos([{ agente: "A", rol: "r", resumen: "", hallazgos: [ok, sin, recomienda, nan, dup], limites: [] }]);
  assert.deepEqual(r.informes[0].hallazgos.map((h) => h.id), ["a"]);
  assert.equal(r.auditoria.length, 4);
});

test("el balance y el debate son deterministas", () => {
  const hs = [
    hallazgo({ id: "f1", tema: "a", lado: "favor", peso: 3, texto: "F1", evidencia: [{ clave: "x", valor: 1 }] }),
    hallazgo({ id: "c1", tema: "a", lado: "contra", peso: 2, texto: "C1", evidencia: [{ clave: "x", valor: 1 }] }),
    hallazgo({ id: "f2", tema: "b", lado: "favor", peso: 1, texto: "F2", evidencia: [{ clave: "x", valor: 1 }] }),
  ];
  const b = balancear(hs);
  assert.equal(b.favor, 4);
  assert.equal(b.contra, 2);
  assert.equal(b.inclinacion, "favor");
  assert.deepEqual(debatir(hs), debatir(hs));
  const d = debatir(hs);
  assert.equal(d[0].agente, "Defensor");
  assert.equal(d[1].agente, "Contrapunto");
  assert.deepEqual(d[1].hallazgoIds, ["c1"]);
  assert.match(d[3].texto, /No quedan argumentos en contra/);
});

test("la claridad baja cuando los analistas no pueden mirar cosas", () => {
  const inf = [{ agente: "A", rol: "", resumen: "", hallazgos: [], limites: ["a", "b", "c"] }];
  assert.equal(claridadDe(inf, [], { favor: 0, contra: 0, neto: 0, inclinacion: "equilibrada" }, 5).nivel, "baja");
});

test("mesa de inversión: completa, auditada y determinista", () => {
  const s = snap();
  const ev = evaluar(s, ENTRADA_INICIAL);
  const a = mesaInversion(ev, s, { diasDatos: 5 });
  auditar(a);
  assert.equal(a.informes.length, 4);
  assert.deepEqual(a, mesaInversion(ev, s, { diasDatos: 5 }));
  assert.notEqual(a.sintesis.claridad, "alta", "con datos de demostración o sin país nunca es claridad alta");
});

test("con datos de demostración la claridad siempre es baja", () => {
  const s = { ...snap(), demo: true };
  const m = mesaInversion(evaluar(s, ENTRADA_INICIAL), s, { diasDatos: 1 });
  assert.equal(m.sintesis.claridad, "baja");
});

test("la sensibilidad no propone metas absurdas", () => {
  const s = snap();
  for (const meta of [30, 60, 120]) {
    const ev = evaluar(s, { ...ENTRADA_INICIAL, metaPct: meta });
    for (const t of sensibilidad(s, ev)) {
      const m = /meta de (\d+) %/.exec(t);
      if (m) assert.ok(Number(m[1]) >= Math.ceil(meta / 4), t);
    }
  }
});

test("datos de demostración pesan en contra y bajan la claridad", () => {
  const s = { ...snap(), demo: true };
  const m = mesaInversion(evaluar(s, ENTRADA_INICIAL), s, { diasDatos: 1 });
  const demo = m.informes.flatMap((i) => i.hallazgos).find((h) => h.id === "datos-demo");
  assert.equal(demo?.lado, "contra");
  assert.equal(demo?.peso, 3);
});

test("mesa de inversión suma los tratados del país elegido, con la fuente en los hechos", () => {
  const s = snap();
  const m = mesaInversion(evaluar(s, ENTRADA_INICIAL), s, { diasDatos: 3, tratados: { pais: "Japón", convenioDoble: true, capituloInversion: true, acuerdos: ["Chile–Japón", "Chile–CPTPP"] } });
  const ctx = m.informes.find((i) => i.agente.includes("tratados"))!;
  assert.ok(ctx.hallazgos.some((h) => /convenio vigente/.test(h.texto)));
});

test("la sensibilidad es coherente con el simulador", () => {
  const s = snap();
  const ev = evaluar(s, { ...ENTRADA_INICIAL, metaPct: 120 });
  const dif = sensibilidad(s, ev);
  const m = dif.find((t) => t.startsWith("Con una meta de"));
  if (m) {
    const meta = Number(/meta de (\d+) %/.exec(m)![1]);
    assert.ok((evaluar(s, { ...ENTRADA_INICIAL, metaPct: meta }).mejor?.prud.valor ?? 0) >= 0.6);
  }
});

const legalBase: ContextoLegal = {
  materia: "laboral", nombreMateria: "Laboral", normas: [{ norma: "Código del Trabajo", numero: "161" }, { norma: "Código del Trabajo", numero: "162" }, { norma: "Código del Trabajo", numero: "163" }],
  sinBase: false, pendientes: [], relatoLargo: 400, tieneFechas: true, tieneMontos: true, materiaConPlazo: true, plazosTexto: "Plazo corto.", plazo: null, nDerechos: 3,
};

test("mesa legal: sin la norma principal no pasa la mirada de alcance", () => {
  const m = mesaLegal({ ...legalBase, sinBase: true, normas: [], pendientes: ["Código Penal"] });
  auditar(m);
  assert.equal(m.riesgo.find((x) => x.agente === "Mirada de alcance")!.veredicto, "no_pasa");
});

test("mesa legal: un plazo vencido se marca y se sugiere consultar pronto", () => {
  const m = mesaLegal({ ...legalBase, plazo: { titulo: "Demanda", restantes: -5, tono: "vencido", base: "60 días" } });
  assert.equal(m.riesgo.find((x) => x.agente === "Mirada de plazos")!.veredicto, "no_pasa");
  assert.ok(m.sintesis.siguientes.some((t) => /cuanto antes/.test(t)));
});

test("mesa legal: un relato completo con normas pasa la mirada de prueba", () => {
  const m = mesaLegal({ ...legalBase, materiaConPlazo: false });
  assert.equal(m.riesgo.find((x) => x.agente === "Mirada de prueba")!.veredicto, "pasa");
});

test("el relato se analiza sin conservarlo", () => {
  const r = detectarAntecedentes("Me despidieron el 3 de marzo de 2026 y no me pagaron el sueldo.");
  assert.deepEqual(Object.keys(r).sort(), ["relatoLargo", "tieneFechas", "tieneMontos"]);
  assert.ok(r.tieneFechas && r.tieneMontos);
});

const resumenBase: ResumenProp = {
  propiedades: 4,
  pendientes: { porConfirmar: 1, atrasados: 2, mantencionesAbiertas: 3, contratosPorVencer: 1, solicitudesCorredor: 0 },
  indicadores: [{ clave: "ocupacion", real: 3, meta: 4 }, { clave: "al_dia", real: 2, meta: 4 }, { clave: "mantenciones", real: 1, meta: 4 }, { clave: "vigentes", real: 2, meta: 3 }],
};

test("mesa de propiedades: ordena qué mirar primero por urgencia", () => {
  const m = mesaPropiedades(resumenBase, "propietario");
  auditar(m);
  assert.match(m.sintesis.siguientes[0], /atrasado/);
  assert.equal(m.sintesis.titulo, "Qué mirar primero");
});

test("mesa de propiedades: sin pendientes dice que todo está en orden", () => {
  const m = mesaPropiedades({ propiedades: 2, pendientes: { porConfirmar: 0, atrasados: 0, mantencionesAbiertas: 0, contratosPorVencer: 0, solicitudesCorredor: 0 }, indicadores: [{ clave: "ocupacion", real: 2, meta: 2 }, { clave: "al_dia", real: 2, meta: 2 }, { clave: "vigentes", real: 2, meta: 2 }, { clave: "mantenciones", real: 1, meta: 1 }] }, "propietario");
  assert.equal(m.sintesis.titulo, "Todo en orden por ahora");
  assert.ok(m.riesgo.every((x) => x.veredicto === "pasa"));
});

test("mesa de propiedades para arrendatario no mira ocupación", () => {
  const m = mesaPropiedades({ propiedades: 1, pendientes: { porConfirmar: 0, atrasados: 0, mantencionesAbiertas: 0, contratosPorVencer: 0, solicitudesCorredor: 0 }, indicadores: [{ clave: "termino", real: 20, meta: 0 }] }, "arrendatario");
  assert.ok(!m.informes.some((i) => i.agente === "Analista de ocupación"));
  assert.ok(m.informes.flatMap((i) => i.hallazgos).some((h) => h.id === "contr-termino"));
});

test("la mesa es gratuita: no usa red, claves ni servicios de IA", () => {
  const base = join(__dirname, "..", "lib", "mesa");
  const archivos = [join(base, "motor.ts"), join(base, "tipos.ts"), ...readdirSync(join(base, "mesas")).map((f) => join(base, "mesas", f))];
  for (const f of archivos) {
    const t = readFileSync(f, "utf8");
    assert.doesNotMatch(t, /\bfetch\(|process\.env|openai|anthropic|gemini|ollama|api[_-]?key|XMLHttpRequest/i, f);
  }
});

test("correrMesa no se rompe sin hallazgos", () => {
  const m = correrMesa({ contexto: "vacío", informes: [], miradas: () => [], sintetizar: () => ({ titulo: "t", lectura: "l", siguientes: [], cambiaria: [], enlaces: [] }), aviso: "a" });
  assert.equal(m.sintesis.claridad, "baja");
  assert.equal(m.debate.length, 4);
});
