import assert from "node:assert/strict";
import test from "node:test";
import { interpretarFecha, interpretarMonto, interpretarNumero, interpretarOpcion, interpretarSiNo, interpretarMulti, palabrasANumero } from "../lib/libros/parser";
import { PREGUNTAS, siguientePregunta, preguntasActivas } from "../lib/libros/preguntas";
import { analizar, limpiarRespuestas } from "../lib/libros/motor";
import { calcularLaboral } from "../lib/libros/motor/laboral";
import { PLANTILLAS, generarTexto } from "../lib/libros/documentos";
import { sumarDiasHabiles, sumarMeses } from "../lib/libros/fechas";
import { URGENCIAS } from "../lib/libros/urgencia";
import { VIAS } from "../lib/libros/instituciones";
import { NORMAS } from "../lib/libros/normas";
import type { LibroAsistente } from "../lib/libros/tipos";

const HOY = "2026-12-15";
const fecha = (t: string, futuro = false) => interpretarFecha(t, { hoy: HOY, futuro });

test("sí / no / no sé", () => {
  assert.deepEqual(interpretarSiNo("Sí, claro"), { ok: true, valor: true, eco: "Sí" });
  assert.equal((interpretarSiNo("no") as { valor: unknown }).valor, false);
  assert.equal((interpretarSiNo("no sé") as { valor: unknown }).valor, null);
  assert.equal((interpretarSiNo("no tengo idea") as { valor: unknown }).valor, null);
  assert.equal((interpretarSiNo("sí, pero no me pagaron") as { valor: unknown }).valor, true);
  assert.equal(interpretarSiNo("quizás mañana veo").ok, true);
  assert.equal(interpretarSiNo("blablá").ok, false);
});

test("fechas en lenguaje natural", () => {
  assert.equal((fecha("hoy") as { valor: string }).valor, "2026-12-15");
  assert.equal((fecha("ayer") as { valor: string }).valor, "2026-12-14");
  assert.equal((fecha("hace 2 semanas") as { valor: string }).valor, "2026-12-01");
  assert.equal((fecha("hace tres días") as { valor: string }).valor, "2026-12-12");
  assert.equal((fecha("hace 2 meses") as { valor: string }).valor, "2026-10-15");
  assert.equal((fecha("15-11-2026") as { valor: string }).valor, "2026-11-15");
  assert.equal((fecha("15/11/26") as { valor: string }).valor, "2026-11-15");
  assert.equal((fecha("15 de noviembre") as { valor: string }).valor, "2026-11-15");
  assert.equal((fecha("3 de marzo del 2025") as { valor: string }).valor, "2025-03-03");
  assert.equal((fecha("2026-11-15") as { valor: string }).valor, "2026-11-15");
  const mes = fecha("noviembre") as { valor: string; aprox: boolean };
  assert.equal(mes.valor, "2026-11-15");
  assert.equal(mes.aprox, true);
  assert.equal((fecha("20 de diciembre") as { valor: string }).valor, "2025-12-20"); // no futuro: año anterior
  assert.equal((fecha("20 de diciembre", true) as { valor: string }).valor, "2026-12-20");
  assert.equal(fecha("31-02-2026").ok, false);
  assert.equal(fecha("mañana").ok, false); // futuro no permitido
  assert.equal(fecha("cuando llueva").ok, false);
  assert.equal((fecha("no sé") as { valor: unknown }).valor, null);
});

test("montos", () => {
  const m = (t: string) => (interpretarMonto(t) as { valor: number | null }).valor;
  assert.equal(m("650.000"), 650000);
  assert.equal(m("$650.000"), 650000);
  assert.equal(m("650000"), 650000);
  assert.equal(m("650 mil"), 650000);
  assert.equal(m("650k"), 650000);
  assert.equal(m("650 lucas"), 650000);
  assert.equal(m("1,2 millones"), 1200000);
  assert.equal(m("un millón"), 1000000);
  assert.equal(m("un millón y medio"), 1500000);
  assert.equal(m("seiscientos cincuenta mil"), 650000);
  assert.equal(m("más o menos 450 mil pesos"), 450000);
  assert.equal(m("no sé"), null);
  assert.equal(interpretarMonto("500").ok, false);
  assert.equal(interpretarMonto("abc").ok, false);
});

test("números y palabras", () => {
  assert.equal(palabrasANumero("dos mil quinientos"), 2500);
  assert.equal((interpretarNumero("12 días") as { valor: number }).valor, 12);
  assert.equal((interpretarNumero("quince") as { valor: number }).valor, 15);
  assert.equal((interpretarNumero("ninguno") as { valor: number }).valor, 0);
  assert.equal(interpretarNumero("muchos").ok, false);
});

test("opciones por palabras clave", () => {
  const sit = PREGUNTAS.laboral[0].opciones as never as { id: string; texto: string; claves: string[] }[];
  const v = (t: string) => { const r = interpretarOpcion(sit, t); return r.ok ? r.valor : "ERR"; };
  assert.equal(v("me despidieron ayer"), "despido");
  assert.equal(v("1"), "despido");
  assert.equal(v("me ofrecen un finiquito"), "finiquito");
  assert.equal(v("trabajo a honorarios"), "honorarios");
  assert.equal(v("me hacen acoso"), "acoso");
  assert.equal(v("zzz qqq"), "ERR");
  const contrato = PREGUNTAS.laboral.find((p) => p.id === "contrato")!.opciones as never as { id: string; texto: string; claves: string[] }[];
  assert.equal((interpretarOpcion(contrato, "no") as { valor: string }).valor, "verbal");
  assert.equal((interpretarOpcion(contrato, "sí") as { valor: string }).valor, "escrito");
  assert.equal((interpretarOpcion(contrato, "sin contrato") as { valor: string }).valor, "verbal");
});

test("varias opciones", () => {
  const ops = PREGUNTAS.laboral.find((p) => p.id === "pruebas")!.opciones as never as { id: string; texto: string; claves: string[] }[];
  assert.deepEqual((interpretarMulti(ops, "contrato y whatsapp") as { valor: string[] }).valor, ["contrato", "mensajes"]);
  assert.deepEqual((interpretarMulti(ops, "ninguno") as { valor: string[] }).valor, []);
  assert.deepEqual((interpretarMulti(ops, "1, 2") as { valor: string[] }).valor, ["contrato", "liquidaciones"]);
  assert.equal(interpretarMulti(ops, "xyz").ok, false);
});

test("flujo de preguntas: avanza y salta lo que no corresponde", () => {
  assert.equal(siguientePregunta("laboral", {})?.id, "situacion");
  const act = preguntasActivas("laboral", { situacion: "acoso" }).map((p) => p.id);
  assert.ok(act.includes("fecha_ultimo") && !act.includes("causal") && !act.includes("sueldo"));
  const desp = preguntasActivas("laboral", { situacion: "despido", causal: "necesidades", carta: true }).map((p) => p.id);
  assert.ok(desp.includes("aviso30") && !desp.includes("hechos"));
  const fam = preguntasActivas("familia", { situacion: "violencia" }).map((p) => p.id);
  assert.deepEqual(fam, ["situacion"]);
  for (const libro of Object.keys(PREGUNTAS) as LibroAsistente[]) {
    const ids = new Set<string>();
    for (const p of PREGUNTAS[libro]) { assert.ok(!ids.has(p.id), `${libro}/${p.id} repetido`); ids.add(p.id); }
  }
});

test("fechas auxiliares", () => {
  assert.equal(sumarDiasHabiles("2026-12-14", 5), "2026-12-21");
  assert.equal(sumarMeses("2026-08-31", 6), "2027-02-28");
  assert.equal(sumarMeses("2026-12-15", -2), "2026-10-15");
});

const despido = {
  situacion: "despido", fecha_termino: "2026-12-01", inicio: "2020-03-01", sueldo: 1000000, contrato: "escrito", causal: "necesidades",
  carta: true, aviso30: false, fuero: false, cotiza: false, finiquito_estado: "ofrecido", oferta: 3000000, vacaciones: 10, pruebas: ["contrato", "carta"],
};

test("laboral: despido por necesidades de la empresa", () => {
  const res = analizar("laboral", despido, HOY);
  assert.equal(res.libro, "laboral");
  const plazo = res.plazos.find((p) => p.id === "despido")!;
  assert.equal(plazo.tipo, "limite");
  assert.equal(plazo.tono, "ok");
  assert.ok(res.favor.some((h) => /sustitutiva/.test(h.texto)));
  assert.ok(res.favor.some((h) => /cotizaciones/.test(h.texto)));
  assert.ok(res.calculo && res.calculo.total > 0);
  // 6 años (mar 2020 → dic 2026 = 6 años 9 meses → 7) × 1.000.000 + aviso 1.000.000 + 10 días vacaciones
  assert.equal(res.calculo!.lineas.find((l) => l.concepto.includes("años de servicio"))!.monto, 7000000);
  assert.ok(res.calculo!.alternativo && res.calculo!.alternativo.total > res.calculo!.total);
  assert.ok(res.documentos.includes("reserva_derechos"));
  assert.ok(res.vias.includes("inspeccion_trabajo"));
  assert.ok(res.fuentes.some((f) => f.clave === "ct"));
  assert.ok(res.alertas.some((a) => /liquidaciones/i.test(a.texto)));
  assert.ok(res.escenarios.length >= 2);
  assert.ok(res.favor.some((h) => /oferta/i.test(h.texto)));
});

test("laboral: plazo vencido y urgente", () => {
  const vencido = analizar("laboral", { ...despido, fecha_termino: "2026-08-01" }, HOY);
  assert.equal(vencido.plazos.find((p) => p.id === "despido")!.tono, "vencido");
  assert.equal(vencido.urgente, true);
  assert.ok(vencido.alertas.some((a) => /vencido/.test(a.texto)));
  const cerca = analizar("laboral", { ...despido, fecha_termino: "2026-10-05" }, HOY);
  assert.ok(["urgente", "pronto"].includes(cerca.plazos.find((p) => p.id === "despido")!.tono));
});

test("laboral: fecha aproximada corre el plazo hacia atrás", () => {
  const exacta = analizar("laboral", { ...despido, fecha_termino: "2026-11-15" }, HOY).plazos.find((p) => p.id === "despido")!;
  const aprox = analizar("laboral", { ...despido, fecha_termino: "2026-11-15", fecha_termino_aprox: true }, HOY).plazos.find((p) => p.id === "despido")!;
  assert.ok(aprox.restantes < exacta.restantes);
  assert.ok(aprox.aprox);
});

test("laboral: otras situaciones", () => {
  const acoso = analizar("laboral", { situacion: "acoso", sigue: true, fecha_ultimo: "2026-12-01" }, HOY);
  assert.ok(acoso.plazos.some((p) => p.id === "tutela"));
  assert.ok(acoso.fuentes.some((f) => f.clave === "karin"));
  const hon = analizar("laboral", { situacion: "honorarios", sigue: false, fecha_termino: "2026-11-01", inicio: "2024-01-01" }, HOY);
  assert.ok(hon.plazos.some((p) => p.id === "reconocimiento"));
  const nop = analizar("laboral", { situacion: "no_pago", sigue: true, cotiza: false, sueldo: 700000, inicio: "2025-01-01" }, HOY);
  assert.ok(nop.favor.some((h) => /prescriben|prescripci|exigibles/.test(h.texto)));
  const fuero = analizar("laboral", { ...despido, fuero: true }, HOY);
  assert.ok(fuero.favor.some((h) => /fuero/.test(h.texto)));
  const sinData = analizar("laboral", { situacion: "despido" }, HOY);
  assert.ok(sinData.alertas.length > 0);
});

test("calculo laboral: casos de borde", () => {
  assert.equal(calcularLaboral({ situacion: "despido" }), null);
  const sinAnios = calcularLaboral({ ...despido, inicio: "2026-06-01" })!;
  assert.ok(sinAnios.avisos.some((a) => /menos de un año/.test(a)));
  const falta = calcularLaboral({ ...despido, causal: "falta_grave" })!;
  assert.ok(falta.total < calcularLaboral(despido)!.total);
  assert.ok(falta.alternativo);
});

test("arriendo, consumidor, familia y deudas", () => {
  const arr = analizar("arriendo", { rol: "arrendatario", situacion: "desalojo", contrato: "verbal", notificacion: "demanda", fecha_limite: "2026-12-20", ocupa: true, pruebas: [] }, HOY);
  assert.ok(arr.plazos.some((p) => p.id === "audiencia" && p.tono === "urgente"));
  assert.ok(arr.alertas.some((a) => /demanda/i.test(a.texto)));
  assert.ok(arr.escenarios.some((e) => e.id === "demanda"));
  const gar = analizar("arriendo", { rol: "arrendatario", situacion: "garantia", garantia_monto: 1500000, renta: 450000 }, HOY);
  assert.ok(gar.documentos.includes("devolucion_garantia"));
  assert.ok(gar.alertas.some((a) => /garantía/.test(a.texto)));

  const ret = analizar("consumidor", { situacion: "arrepentimiento", fecha_hecho: "2026-12-10", monto: 80000, reclamo: "no" }, HOY);
  assert.equal(ret.plazos.find((p) => p.id === "retracto")!.tono, "urgente");
  assert.ok(ret.documentos.includes("retracto"));
  const ven = analizar("consumidor", { situacion: "defectuoso", fecha_hecho: "2026-01-10", modalidad: "tienda", estado_producto: "nuevo", reclamo: "rechazado", sernac: false }, HOY);
  assert.equal(ven.plazos.find((p) => p.id === "garantia")!.tono, "vencido");

  const vio = analizar("familia", { situacion: "violencia" }, HOY);
  assert.equal(vio.emergencia, true);
  assert.equal(vio.urgente, true);
  assert.ok(vio.vias.includes("carabineros"));
  const div = analizar("familia", { situacion: "divorcio", hijos: 1, cese: "2025-06-01", forma_div: "mutuo" }, HOY);
  assert.equal(div.plazos.find((p) => p.id === "cese")!.tipo, "hito");
  const pen = analizar("familia", { situacion: "alimentos_pedir", hijos: 2, acuerdo: "ninguno", mediacion: false }, HOY);
  assert.ok(pen.contra.some((h) => /mediación/.test(h.texto)));

  const antigua = analizar("deudas", { situacion: "antigua", tipo_deuda: "retail", monto: 300000, fecha_venc: "2020-01-15", notificado: false }, HOY);
  const pr = antigua.plazos.find((p) => p.id === "prescr_ejec")!;
  assert.equal(pr.tipo, "prescripcion");
  assert.ok(pr.restantes < 0);
  assert.ok(antigua.contra.some((h) => /alegarse/.test(h.texto)));
  const cob = analizar("deudas", { situacion: "cobranza", cobranza_ab: ["horario", "terceros"], fecha_venc: "2025-01-01" }, HOY);
  assert.ok(cob.favor.length >= 3);
  assert.ok(cob.documentos.includes("respuesta_cobranza"));
  const dem = analizar("deudas", { situacion: "demanda", fecha_limite: "2026-12-18" }, HOY);
  assert.equal(dem.urgente, true);
});

test("validación: el servidor descarta datos inválidos", () => {
  const r = limpiarRespuestas("laboral", { situacion: "despido", sueldo: "mucho", fecha_termino: "no-es-fecha", causal: "inventada", carta: "sí", extra: "x".repeat(5000), pruebas: ["contrato", "otra"] });
  assert.deepEqual(r, { situacion: "despido", pruebas: ["contrato"] });
  assert.deepEqual(limpiarRespuestas("laboral", null), {});
  assert.deepEqual(limpiarRespuestas("laboral", [1, 2]), {});
  // una respuesta de una pregunta que no corresponde se ignora
  assert.equal("fecha_ultimo" in limpiarRespuestas("laboral", { situacion: "despido", fecha_ultimo: "2026-01-01" }), false);
  assert.equal("fecha_termino" in limpiarRespuestas("laboral", { situacion: "despido", fecha_termino: "2026-02-31" }), false);
  const res = analizar("laboral", { situacion: "despido", fecha_termino: "2026-13-45" }, HOY);
  assert.ok(res.alertas.length > 0);
});

test("documentos: se generan completos y sin campos vacíos", () => {
  for (const p of PLANTILLAS) {
    const v: Record<string, string> = {};
    for (const c of p.campos) v[c.nombre] = `valor-${c.nombre}`;
    const t = generarTexto(p, v, HOY);
    assert.match(t, /Fecha: 15-12-2026/);
    assert.match(t, /Atentamente,/);
    assert.ok(!/\[.*\]/.test(t), `${p.id} dejó campos sin completar`);
    const vacio = generarTexto(p, {}, HOY);
    assert.ok(vacio.includes("["), `${p.id} debería marcar campos faltantes`);
  }
});

test("contenido: referencias cruzadas consistentes", () => {
  for (const u of URGENCIAS) {
    for (const v of u.vias) assert.ok(VIAS[v], `vía inexistente ${v}`);
    for (const n of u.normas) assert.ok(NORMAS[n], `norma inexistente ${n}`);
  }
  for (const libro of Object.keys(PREGUNTAS) as LibroAsistente[]) {
    const casos: Record<string, unknown>[] = [{ situacion: "otra" }];
    for (const p of PREGUNTAS[libro]) if (p.id === "situacion" && Array.isArray(p.opciones)) for (const o of p.opciones) casos.push({ situacion: o.id, rol: "arrendatario" });
    if (libro === "arriendo") for (const s of ["no_paga", "no_devuelve", "danos", "termino_a"]) casos.push({ rol: "arrendador", situacion: s });
    if (libro === "arriendo") for (const s of ["desalojo", "garantia", "alza", "reparaciones", "cortes", "termino", "mora"]) casos.push({ rol: "arrendatario", situacion: s });
    for (const c of casos) {
      const res = analizar(libro, c, HOY);
      for (const d of res.documentos) assert.ok(PLANTILLAS.some((p) => p.id === d), `plantilla inexistente ${d}`);
      for (const v of res.vias) assert.ok(VIAS[v], `vía inexistente ${v}`);
      for (const f of res.fuentes) assert.match(f.url, /^https:\/\/www\.bcn\.cl\/leychile\//);
      const todo = JSON.stringify(res);
      assert.doesNotMatch(todo, /garantizad|100% seguro|sin riesgo|te conviene/i);
    }
  }
});
