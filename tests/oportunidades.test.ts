import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { PLANTILLAS, plantillaPorId } from "../lib/oportunidades/plantillas";
import { evaluarSenal, normalizarLocalidad, titularCoincide } from "../lib/oportunidades/senales";
import { consultaLocal } from "../lib/oportunidades/fuentes";
import { desgloseEtapas, economiaDe, rangoInversion } from "../lib/oportunidades/economia";
import { filtrarOportunidades, mismoTemaDeNegocio } from "../lib/oportunidades/filtros";
import { clp, numero } from "../lib/motor/formato";
import { canalesCaptacion, clientesObjetivo } from "../lib/oportunidades/captacion";
import { calcularSustento, insumoPlanDe, planEmprender, textoUmbral, type InsumoPlan } from "../lib/oportunidades/plan";
import { generarPlanEmprenderPdf } from "../lib/oportunidades/plan-pdf";

const AHORA = Date.UTC(2026, 11, 11);
const DIA = 86_400_000;
const noticia = (titulo: string, dias: number, fuente = "Diario A") => ({ titulo, fuente, fecha: AHORA - dias * DIA, url: `https://ejemplo.cl/${encodeURIComponent(titulo)}` });
const insumos = plantillaPorId("insumos-criticos")!;

test("plantillas: ids únicos, regex válidas y rangos de inversión ordenados", () => {
  assert.equal(new Set(PLANTILLAS.map((p) => p.id)).size, PLANTILLAS.length);
  assert.ok(PLANTILLAS.length >= 43, "debe haber al menos 43 oportunidades");
  assert.ok(PLANTILLAS.filter((p) => p.inicioSinCapital).length >= 10, "debe haber al menos 10 opciones sin capital");
  assert.ok(PLANTILLAS.some((p) => p.id === "cultivos-cosechas" && p.nombre.includes("Cultivos")), "debe existir oportunidad adaptable de cultivos");
  for (const p of PLANTILLAS) {
    assert.doesNotThrow(() => titularCoincide(p, "prueba"), p.id);
    const r = rangoInversion(p);
    assert.ok(r.bajo > 0 && r.bajo <= r.tipico && r.tipico <= r.alto, `${p.id}: rango`);
    assert.ok(p.fuentes.length >= 1 && p.validar.length >= 1 && p.riesgos.length >= 1, `${p.id}: contenido`);
    assert.ok(p.habilidades.length >= 3, `${p.id}: habilidades`);
    assert.ok(p.captacion.length >= 20, `${p.id}: captación`);
    assert.ok(p.tipo === "producto" || p.tipo === "mixto" || p.tipo === "servicio", `${p.id}: tipo`);
    assert.equal(typeof p.inicioSinCapital, "boolean", `${p.id}: inicio sin capital`);
  }
});

function insumoDe(id: string, equilibrio: number | null = 4): InsumoPlan {
  const p = plantillaPorId(id)!;
  return { ...insumoPlanDe(p, economiaDe(p, new Date(AHORA))), equilibrio };
}

test("plan de emprender: cinco pasos, consultas antes de constituir y umbral de rentabilidad", () => {
  for (const p of PLANTILLAS) {
    const plan = planEmprender(insumoDe(p.id));
    assert.equal(plan.pasos.length, 5, p.id);
    assert.deepEqual(plan.pasos.map((x) => x.id), ["necesidad", "consultas", "numeros", "prueba", "constituir"], p.id);
    assert.ok(plan.pasos.every((x) => x.acciones.length >= 3 && x.texto.length > 40 && x.como.length >= 3 && x.meta.length > 20 && x.detener.length > 20), p.id);
    assert.ok(plan.pasos.every((x) => x.criterio.length > 20 && x.decision.length > 20), p.id);
    const ids = plan.pasos.flatMap((x) => x.acciones.map((a) => a.id));
    assert.equal(new Set(ids).size, ids.length, p.id);
    const texto = JSON.stringify(plan);
    assert.equal(texto.includes("@"), false, p.id);
    assert.ok(plan.pasos[1]?.texto.includes(clientesObjetivo(p.quienCompra)[0] ?? ""), p.id);
    assert.equal(plan.pasos[2]?.enlaces[0]?.href, `/inversion/motor/rapido?oportunidad=${p.id}`, p.id);
    assert.equal(plan.pasos[2]?.herramienta, "sustento", p.id);
    assert.equal(plan.pasos[4]?.enlaces[0]?.externo, true, p.id);
    assert.match(plan.pasos[4]?.enlaces[0]?.href ?? "", /^https:\/\/www\.sii\.cl\//, p.id);
    assert.equal(plan.pasos[1]?.guion?.preguntas.length, 7, p.id);
    assert.equal(plan.pasos.some((x) => x.acciones.some((a) => a.id === "necesidad-local")), !!p.local, p.id);
  }
  const sinMargen = planEmprender(insumoDe("gestion-redes-pymes", null));
  assert.match(textoUmbral(insumoDe("gestion-redes-pymes", null)), /no alcanza a pagar los gastos fijos/);
  assert.match(sinMargen.pasos[2]?.texto ?? "", /no alcanza a pagar los gastos fijos/);
  const redes = plantillaPorId("gestion-redes-pymes")!;
  const conUmbral = textoUmbral(insumoDe(redes.id, 6));
  assert.ok(conUmbral.includes(`${numero(6)} ${redes.modelo.unidadPlural}`));
  assert.ok(conUmbral.includes(clp(redes.modelo.precio)));
});

test("plan de emprender: el PDF contiene los cinco pasos y el progreso", async () => {
  const plan = planEmprender(insumoDe("gestion-redes-pymes"));
  const pdf = await generarPlanEmprenderPdf({
    plan,
    marcas: [plan.pasos[0].acciones[0].id],
    notas: { llamadas: "Tres conversaciones realizadas.", "calc-precio": "250000" },
    fecha: "12 de diciembre de 2026",
  });
  assert.equal(pdf.subarray(0, 4).toString(), "%PDF");
  assert.ok(pdf.length > 1500);
});

test("captación: genera clientes y canales sin inventar contactos", () => {
  const p = plantillaPorId("traduccion-subtitulado")!;
  assert.ok(clientesObjetivo(p.quienCompra).includes("Exportadores"));
  assert.ok(canalesCaptacion(p).includes("Email / formulario"));
});

test("señal: China restringe un ácido para la minería → insumos críticos; titular ajeno no coincide", () => {
  const t = "China limita exportaciones de ácido sulfúrico y presiona a la minería del cobre en Chile";
  assert.ok(titularCoincide(insumos, t));
  assert.ok(!titularCoincide(insumos, "Selección chilena gana amistoso por 2-0"));
  const s = evaluarSenal(insumos, [noticia(t, 3), noticia("Selección chilena gana amistoso", 1)], AHORA);
  assert.equal(s.noticias.length, 1);
  assert.notEqual(s.fuerza, "ninguna");
  assert.equal(evaluarSenal(insumos, [], AHORA).fuerza, "ninguna");
});

test("señal: lo antiguo pesa menos, fuera de ventana no cuenta y un medio repetido pesa menos", () => {
  const t = "China restringe exportaciones de ácido y minería chilena busca proveedores";
  const nueva = evaluarSenal(insumos, [noticia(t, 1)], AHORA);
  const vieja = evaluarSenal(insumos, [noticia(t, 30)], AHORA);
  assert.ok(nueva.puntaje > vieja.puntaje && vieja.puntaje > 0);
  assert.equal(evaluarSenal(insumos, [noticia(t, 120)], AHORA).fuerza, "ninguna");
  const t2 = "Minería del cobre en Chile enfrenta escasez de ácido por restricción de China";
  const mismoMedio = evaluarSenal(insumos, [noticia(t, 2), noticia(t2, 2)], AHORA);
  const dosMedios = evaluarSenal(insumos, [noticia(t, 2), noticia(t2, 2, "Diario B")], AHORA);
  assert.ok(dosMedios.puntaje > mismoMedio.puntaje);
  // El mismo titular repetido no suma dos veces.
  assert.equal(evaluarSenal(insumos, [noticia(t, 2), noticia(t, 2, "Diario B")], AHORA).noticias.length, 1);
});

test("señal: descarta noticias de otro país aunque tengan las palabras del tema", () => {
  const t = "Baleares recurre al Constitucional el decreto ley de vivienda";
  const s = evaluarSenal(plantillaPorId("mejoras-vivienda")!, [noticia(t, 1, "Forbes España")], AHORA);
  assert.equal(s.fuerza, "ninguna");
  assert.equal(s.noticias.length, 0);
});

test("señal: una fuente chilena basta aunque el titular no diga Chile", () => {
  const p = plantillaPorId("fondos-postulacion")!;
  const s = evaluarSenal(p, [noticia("Gobierno abre postulaciones al fondo Capital Semilla", 1, "Gobierno de Chile")], AHORA);
  assert.notEqual(s.fuerza, "ninguna");
  assert.equal(s.noticias.length, 1);
});

test("señal: un medio ambiguo no valida una noticia de Cuba como oportunidad chilena", () => {
  const p = plantillaPorId("mejoras-vivienda")!;
  const extranjera = noticia("Escasez de viviendas y arriendos suben en Santiago de Cuba", 1, "La Nación");
  const local = noticia("Escasez de viviendas y arriendos suben en Cuba", 1, "El Diario");
  const fuenteChilena = noticia("Escasez de viviendas y arriendos suben en Cuba", 1, "Emol");
  assert.equal(evaluarSenal(p, [extranjera, local, fuenteChilena], AHORA).fuerza, "ninguna");
});

test("economía: las oportunidades se calculan y nunca pasan de «requiere validación»", () => {
  for (const p of PLANTILLAS) {
    const e = economiaDe(p, new Date(AHORA));
    assert.equal(e.supuestos.senalDemanda, "supuesto", p.id);
    assert.equal(e.resultado.evidencia.estado, "requiere_validacion", p.id);
    assert.ok(e.capitalTotal >= e.inversion.tipico, p.id);
    assert.ok(e.sugerencias.capital >= e.resultado.escenarios.central.resumen.capitalRequerido, p.id);
    assert.ok(e.sugerencias.mesesRampa >= 0 && e.sugerencias.diasCobro >= 0 && e.sugerencias.diasPago >= 0, p.id);
    assert.ok(Number.isFinite(e.gananciaMensual), p.id);
  }
});

test("filtros: presupuesto, sin capital y habilidad se combinan sin inventar resultados", () => {
  const base = PLANTILLAS.map((p) => ({
    id: p.id,
    categoria: p.categoria,
    nombre: p.nombre,
    resumen: p.resumen,
    fuerza: "ninguna" as const,
    puntaje: 0,
    nNoticias: 0,
    nMedios: 0,
    ultima: null,
    evidencia: [],
    inversionBajo: 0,
    inversionTipica: rangoInversion(p).tipico,
    inversionAlto: 0,
    capitalTotal: 0,
    gananciaMensual: 0,
    mesesRecuperacion: null,
    habilidades: p.habilidades,
    inicioSinCapital: p.inicioSinCapital,
    local: !!p.local,
  }));
  const r = filtrarOportunidades(base, { categoria: "", presupuestoMax: 5_000_000, sinCapital: true, habilidad: "Organización", fuerza: "" });
  assert.ok(r.length >= 1);
  assert.ok(r.every((o) => o.inversionTipica <= 5_000_000 && o.inicioSinCapital && o.habilidades.includes("Organización")));
  const fuerte = filtrarOportunidades(base.map((o) => ({ ...o, fuerza: "alta" as const })), { categoria: "", presupuestoMax: null, sinCapital: false, habilidad: "", fuerza: "alta" });
  assert.equal(fuerte.length, base.length);
  assert.equal(filtrarOportunidades(base.map((o) => ({ ...o, fuerza: "alta" as const })), { categoria: "", presupuestoMax: null, sinCapital: false, habilidad: "", fuerza: "media" }).length, 0);
});

test("deduplicación: elimina variantes del mismo tema, sin fusionar oportunidades distintas", () => {
  assert.equal(mismoTemaDeNegocio("incendios forestales", "incendios"), true);
  assert.equal(mismoTemaDeNegocio("gestión de cultivos", "cultivos"), true);
  assert.equal(mismoTemaDeNegocio("heladas", "riego"), false);
  assert.equal(mismoTemaDeNegocio("apicultura", "incendios forestales"), false);
});

test("fuentes: sin red no se inventan noticias", async () => {
  process.env.NEIFE_NOTICIAS_RSS = "http://127.0.0.1:9/rss";
  const F = await import("../lib/oportunidades/fuentes");
  F.vaciarCacheOportunidades();
  const r = await F.senalDe(insumos, AHORA);
  assert.equal(r.fuenteDisponible, false);
  assert.equal(r.senal.noticias.length, 0);
  assert.equal(r.senal.fuerza, "ninguna");
});

test("fuentes: si la consulta principal no encuentra señal, usa la consulta alternativa", async () => {
  const p = plantillaPorId("mejoras-vivienda")!;
  const titulo = "Comienzan las postulaciones para el nuevo subsidio habitacional";
  const servidor = createServer((req, res) => {
    const q = new URL(req.url ?? "/", "http://127.0.0.1").searchParams.get("q") ?? "";
    const relevante = q === p.consultaAlternativa;
    const xml = `<?xml version="1.0"?><rss><channel><item><title>${relevante ? titulo : "Titular ajeno"}</title><link>https://ejemplo.cl/${relevante ? "relevante" : "ajeno"}</link><source>Gobierno de Chile</source><pubDate>${new Date(AHORA).toUTCString()}</pubDate></item></channel></rss>`;
    res.writeHead(200, { "content-type": "application/rss+xml" });
    res.end(xml);
  });
  await new Promise<void>((resolve, reject) => {
    servidor.once("error", reject);
    servidor.listen(0, "127.0.0.1", () => resolve());
  });
  try {
    const address = servidor.address();
    assert.ok(address && typeof address !== "string");
    process.env.NEIFE_NOTICIAS_RSS = `http://127.0.0.1:${address.port}/rss`;
    const F = await import("../lib/oportunidades/fuentes");
    F.vaciarCacheOportunidades();
    const r = await F.senalDe(p, AHORA);
    assert.notEqual(r.senal.fuerza, "ninguna");
    assert.equal(r.senal.noticias[0]?.titulo, titulo);
  } finally {
    await new Promise<void>((resolve, reject) => servidor.close((e) => e ? reject(e) : resolve()));
  }
});

test("visitante: la cookie firmada se valida y una alterada se rechaza", async () => {
  process.env.SESSION_SECRET ||= "s".repeat(40);
  const { firmarVisitante, leerVisitante } = await import("../lib/motor/dueno");
  const id = "123e4567-e89b-12d3-a456-426614174000";
  const c = firmarVisitante(id);
  assert.equal(leerVisitante(c), id);
  assert.equal(leerVisitante(c.replace(id, "123e4567-e89b-12d3-a456-426614174001")), null);
  assert.equal(leerVisitante(c.slice(0, -2) + "xx"), null);
  assert.equal(leerVisitante(id), null);
  assert.equal(leerVisitante(undefined), null);
});

test("negocios locales: cubren reparación, enseñanza y traducción, con competencia y datos de zona", () => {
  const cats = new Set(PLANTILLAS.map((p) => p.categoria));
  for (const c of ["Negocio local y reparación", "Enseñanza e idiomas", "Traducción e interpretación"]) assert.ok(cats.has(c as never), c);
  const locales = PLANTILLAS.filter((p) => p.local);
  assert.ok(locales.length >= 7);
  for (const p of locales) {
    assert.ok(p.local!.huecos.length >= 3 && p.local!.senalesDeHueco.length >= 2, p.id);
    assert.ok(p.local!.pocos >= 1 && p.local!.muchos > p.local!.pocos, p.id);
    assert.ok((p.competencia?.length ?? 0) >= 3, p.id);
  }
  assert.ok(PLANTILLAS.filter((p) => p.competencia).length >= 13);
  assert.equal(plantillaPorId("traduccion-subtitulado")!.categoria, "Traducción e interpretación");
});

test("filtros: el tipo deja solo los negocios locales", () => {
  const base = PLANTILLAS.map((p) => ({
    id: p.id, categoria: p.categoria, nombre: p.nombre, resumen: p.resumen, fuerza: "ninguna" as const, puntaje: 0, nNoticias: 0, nMedios: 0, ultima: null, evidencia: [],
    inversionBajo: 0, inversionTipica: 0, inversionAlto: 0, capitalTotal: 0, gananciaMensual: 0, mesesRecuperacion: null, habilidades: p.habilidades,
    inicioSinCapital: p.inicioSinCapital, local: !!p.local,
  }));
  const f = { categoria: "", presupuestoMax: null, sinCapital: false, habilidad: "", fuerza: "" as const };
  assert.ok(filtrarOportunidades(base, { ...f, tipo: "local" }).every((o) => o.local));
  assert.equal(filtrarOportunidades(base, f).length, base.length);
});

test("señal local: solo cuenta titulares que nombran la comuna y cumplen el tema", () => {
  const p = plantillaPorId("reparacion-celulares-notebooks")!;
  const ok = noticia("Nuevo taller de reparación de celulares abre en Temuco", 2, "Diario Local");
  const otra = noticia("Nuevo taller de reparación de celulares abre en Osorno", 2, "Diario Local");
  const ajena = noticia("Temuco celebra su aniversario con un desfile", 2, "Diario Local");
  const s = evaluarSenal(p, [ok, otra, ajena], AHORA, { localidad: "Temuco" });
  assert.equal(s.noticias.length, 1);
  assert.equal(s.noticias[0]?.titulo, ok.titulo);
  assert.equal(normalizarLocalidad("  Viña   del Mar "), "Viña del Mar");
  assert.equal(normalizarLocalidad("a"), null);
  assert.equal(normalizarLocalidad("Temuco<script>"), null);
  assert.equal(normalizarLocalidad("x".repeat(41)), null);
  assert.equal(normalizarLocalidad(42), null);
  assert.ok(consultaLocal(p, "Temuco").includes('"Temuco"'));
  assert.ok(!/Chile/.test(consultaLocal(p, "Temuco")));
});

test("etapas de inversión: la suma coincide con la inversión típica", () => {
  for (const p of PLANTILLAS) {
    const d = desgloseEtapas(p);
    assert.equal(d.prueba + d.formalizar + d.operar, rangoInversion(p).tipico, p.id);
  }
});

test("sustento: calcula margen, ganancia y unidades necesarias", () => {
  const r = calcularSustento({ costoVariablePct: 20, costosFijos: 300_000 }, 100_000, 10, 400_000)!;
  assert.equal(r.margenUnidad, 80_000);
  assert.equal(r.gananciaMes, 500_000);
  assert.equal(r.cubreSueldo, true);
  assert.equal(r.unidadesNecesarias, 9);
  assert.equal(r.gananciaConMenos, 80_000 * 7 - 300_000);
  assert.equal(calcularSustento({ costoVariablePct: 20, costosFijos: 0 }, 0, 1, 1), null);
  assert.equal(calcularSustento({ costoVariablePct: 120, costosFijos: 0 }, 100, 1, 1)!.unidadesNecesarias, null);
});
