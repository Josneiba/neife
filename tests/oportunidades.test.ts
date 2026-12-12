import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { PLANTILLAS, plantillaPorId } from "../lib/oportunidades/plantillas";
import { evaluarSenal, titularCoincide } from "../lib/oportunidades/senales";
import { economiaDe, rangoInversion } from "../lib/oportunidades/economia";
import { filtrarOportunidades } from "../lib/oportunidades/filtros";
import { canalesCaptacion, clientesObjetivo } from "../lib/oportunidades/captacion";

const AHORA = Date.UTC(2026, 11, 11);
const DIA = 86_400_000;
const noticia = (titulo: string, dias: number, fuente = "Diario A") => ({ titulo, fuente, fecha: AHORA - dias * DIA, url: `https://ejemplo.cl/${encodeURIComponent(titulo)}` });
const insumos = plantillaPorId("insumos-criticos")!;

test("plantillas: ids únicos, regex válidas y rangos de inversión ordenados", () => {
  assert.equal(new Set(PLANTILLAS.map((p) => p.id)).size, PLANTILLAS.length);
  assert.ok(PLANTILLAS.length >= 20, "debe haber al menos 20 oportunidades");
  assert.ok(PLANTILLAS.filter((p) => p.inicioSinCapital).length >= 10, "debe haber al menos 10 opciones sin capital");
  for (const p of PLANTILLAS) {
    assert.doesNotThrow(() => titularCoincide(p, "prueba"), p.id);
    const r = rangoInversion(p);
    assert.ok(r.bajo > 0 && r.bajo <= r.tipico && r.tipico <= r.alto, `${p.id}: rango`);
    assert.ok(p.fuentes.length >= 1 && p.validar.length >= 1 && p.riesgos.length >= 1, `${p.id}: contenido`);
    assert.ok(p.habilidades.length >= 3, `${p.id}: habilidades`);
    assert.ok(p.captacion.length >= 20, `${p.id}: captación`);
    assert.equal(typeof p.inicioSinCapital, "boolean", `${p.id}: inicio sin capital`);
  }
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
  }));
  const r = filtrarOportunidades(base, { categoria: "", presupuestoMax: 5_000_000, sinCapital: true, habilidad: "Organización" });
  assert.ok(r.length >= 1);
  assert.ok(r.every((o) => o.inversionTipica <= 5_000_000 && o.inicioSinCapital && o.habilidades.includes("Organización")));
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
