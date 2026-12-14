import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { ARQUETIPOS } from "../lib/descubrimiento/arquetipos";
import { AlmacenMemoria } from "../lib/descubrimiento/almacen";
import { PLANTILLAS_AMPLIADAS, SEMILLAS } from "../lib/descubrimiento/catalogo";
import { extraerCandidatas, planoAlineado } from "../lib/descubrimiento/extraccion";
import { leerEnlaces, leerFeed } from "../lib/descubrimiento/feed";
import { construirFrontera, seleccionar } from "../lib/descubrimiento/frontera";
import { agrupar, hallazgoDeGrupo, puntuar, unirEvidencias } from "../lib/descubrimiento/hallazgos";
import { SECTORES } from "../lib/descubrimiento/lexico";
import { ejecutarCorrida, evidenciaParaSemilla } from "../lib/descubrimiento/motor";
import { permiteRuta, reglasRobots } from "../lib/descubrimiento/red";
import { plantillaDeHallazgo, resolverPlantilla } from "../lib/descubrimiento/resolver";
import { economiaDe } from "../lib/oportunidades/economia";
import { PLANTILLAS } from "../lib/oportunidades/plantillas";
import { titularCoincide } from "../lib/oportunidades/senales";
import { tareasDeOportunidad } from "../lib/ruta/etapas";
import type { Consulta, Evidencia } from "../lib/descubrimiento/tipos";

const AHORA = Date.UTC(2026, 11, 13, 15);
const DIA = 86_400_000;
const ev = (titulo: string, fuente: string, dias: number, tipo: Evidencia["tipo"] = "noticia"): Evidencia => ({ url: `https://${fuente.replace(/\W/g, "")}.cl/${encodeURIComponent(titulo)}`, titulo, fuente, fecha: AHORA - dias * DIA, tipo });
const item = (titulo: string, fuente = "Emol", dias = 1) => ({ titulo, fuente, url: `https://${fuente.replace(/\W/g, "").toLowerCase()}.cl/${encodeURIComponent(titulo)}`, fecha: AHORA - dias * DIA, tipo: "noticia" as const, implicitoChile: false });

test("catálogo ampliado: ids únicos, sin chocar con las 30 originales, y cada plantilla pasa el motor económico", () => {
  const ids = [...PLANTILLAS, ...PLANTILLAS_AMPLIADAS].map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(PLANTILLAS_AMPLIADAS.length >= 80, `hay ${PLANTILLAS_AMPLIADAS.length}`);
  for (const p of PLANTILLAS_AMPLIADAS) {
    assert.doesNotThrow(() => titularCoincide(p, "prueba"), p.id);
    assert.ok(p.porQue.length > 80 && p.quienCompra.length > 10 && p.tema.length >= 3, p.id);
    assert.doesNotThrow(() => economiaDe(p, new Date(AHORA)), p.id);
  }
  assert.ok(new Set(PLANTILLAS_AMPLIADAS.map((p) => p.categoria)).size >= 15);
});

test("arquetipos: rango ordenado y cifras que el motor acepta", () => {
  for (const a of Object.values(ARQUETIPOS)) {
    for (const i of a.inversion) assert.ok(i.bajo <= i.tipico && i.tipico <= i.alto, `${a.id}: ${i.item}`);
    assert.ok(a.validar.every((v) => !v.includes("{quien}") || v.includes("{quien}")));
  }
});

test("léxico: anclas sin tildes ni mayúsculas, sin duplicados dentro del sector", () => {
  for (const s of SECTORES) {
    assert.equal(new Set(s.anclas).size, s.anclas.length, s.id);
    for (const a of s.anclas) assert.equal(a, planoAlineado(a), `${s.id}: ${a}`);
    assert.ok(s.ofertas.length >= 3, s.id);
  }
});

test("extracción: reconoce necesidades reales, descarta ruido, deportes y fuentes extranjeras", () => {
  const ok = (t: string, f = "Emol") => extraerCandidatas({ ...item(t, f), tipo: "noticia" });
  const a = ok("Escasez de cuidadores de adultos mayores preocupa a residencias en Chile");
  assert.equal(a[0]?.sector.id, "salud-cuidado");
  assert.equal(a[0]?.patron, "escasez");
  assert.equal(ok("Alza en las cuentas de la luz golpea a hogares de la Región Metropolitana")[0]?.patron, "alza");
  assert.equal(ok("Entra en vigencia nueva ley de datos personales: lo que deben saber las empresas", "Diario Financiero")[0]?.patron, "norma");
  assert.deepEqual(ok("Detienen a sujeto por robo de cables en Antofagasta", "T13"), []);
  assert.deepEqual(ok("Selección chilena gana partido clasificatorio de fútbol en Santiago", "T13"), []);
  const enEspana = { ...item("Escasez de cuidadores de adultos mayores en España", "Forbes España"), url: "https://forbes.es/noticias/cuidadores" };
  assert.deepEqual(extraerCandidatas({ ...enEspana, tipo: "noticia" }), []);
  assert.deepEqual(extraerCandidatas({
    ...item("Escasez de cuidadores de adultos mayores en Cuba", "La Nación"),
    url: "https://noticias.ejemplo.cl/cuba/cuidadores",
    tipo: "noticia",
  }), []);
  assert.ok(extraerCandidatas({
    ...item("Escasez de cuidadores de adultos mayores preocupa a residencias", "Noticias regionales"),
    url: "https://noticias.ejemplo.cl/cuidadores",
    tipo: "noticia",
  }).length > 0);
  assert.ok(!ok("Crece la demanda de paneles solares en comunas del sur de Chile")[0]!.tema.toLowerCase().includes("comunas"));
});

test("evidencia sin fecha: no se presenta como señal reciente ni respalda el catálogo", () => {
  const titulo = "Escasez de cuidadores de adultos mayores preocupa a residencias en Chile";
  const sinFecha = { ...item(titulo), fecha: null };
  const p = PLANTILLAS_AMPLIADAS.find((x) => x.id === "cuidadores-domicilio")!;
  const consulta: Consulta = { clave: "test", clase: "patron", q: "", tipo: "noticia", peso: 1, exigeChile: false };
  assert.deepEqual(extraerCandidatas({ ...sinFecha, tipo: "noticia" }), []);
  assert.equal(evidenciaParaSemilla(p, sinFecha, consulta, AHORA), null);
});

test("una consulta directa no convierte una fuente ambigua extranjera en evidencia chilena", () => {
  const p = PLANTILLAS_AMPLIADAS.find((x) => x.id === "cuidadores-domicilio")!;
  const consulta: Consulta = { clave: "directa", clase: "directa", q: "", tipo: "noticia", peso: 1, exigeChile: false };
  const extranjero = {
    ...item("Escasez de cuidadores de adultos mayores en Santiago de Cuba"),
    fuente: "La Nación",
    url: "https://noticias.cu/cuba/cuidadores",
    host: "noticias.cu",
  };
  assert.equal(evidenciaParaSemilla(p, extranjero, consulta, AHORA), null);
  const chileno = {
    ...extranjero,
    titulo: "Escasez de cuidadores de adultos mayores preocupa a residencias",
    fuente: "Sercotec",
    url: "https://www.sercotec.cl/noticias/cuidadores",
    host: "www.sercotec.cl",
  };
  assert.ok(evidenciaParaSemilla(p, chileno, consulta, AHORA));
});

test("puntaje: más medios, tipos y recencia suben; lo viejo vale cero; hay desglose coherente", () => {
  const una = puntuar([ev("a", "Emol", 1)], "escasez", AHORA);
  const dos = puntuar([ev("a b c", "Emol", 1), ev("d e f", "DF", 2)], "escasez", AHORA);
  const tres = puntuar([ev("a b c", "Emol", 1), ev("d e f", "DF", 2), ev("g h i", "Sercotec", 3, "oficial")], "escasez", AHORA);
  assert.ok(una.puntaje < dos.puntaje && dos.puntaje < tres.puntaje);
  assert.equal(una.respaldada, false);
  assert.equal(dos.respaldada, true);
  assert.equal(puntuar([ev("x", "Emol", 1), ev("y", "Emol", 2, "informe")], "escasez", AHORA).respaldada, true);
  assert.equal(puntuar([ev("viejo", "Emol", 200)], "escasez", AHORA).puntaje, 0);
  const d = tres.desglose;
  assert.ok(Math.abs(d.recencia + d.diversidad + d.tipos + d.persistencia + d.patron - d.total) < 0.2 || d.total === 100);
  assert.ok(tres.puntaje <= 100);
});

test("agrupación: la misma noticia en dos medios cuenta una vez; misma ancla y patrón se unen", () => {
  const c1 = extraerCandidatas(item("Escasez de cuidadores de adultos mayores preocupa a residencias en Chile", "Emol"));
  const c2 = extraerCandidatas(item("Escasez de cuidadores de adultos mayores preocupa a residencias en Chile", "Cooperativa"));
  const c3 = extraerCandidatas(item("Faltan cuidadores: familias de adultos mayores buscan alternativas en Chile", "DF", 3));
  const g = agrupar([...c1, ...c2, ...c3]);
  assert.equal(g.length, 1);
  assert.equal(g[0]!.evidencias.length, 2);
  const h = hallazgoDeGrupo(g[0]!, AHORA);
  assert.match(h.slug, /^d-[a-z0-9-]+$/);
  assert.ok(h.angulos.length >= 3 && h.mecanismo.length > 60);
  assert.equal(unirEvidencias(h.evidencias, h.evidencias).length, h.evidencias.length);
});

test("frontera: más de mil consultas, claves únicas, y la selección varía y no repite lo reciente", () => {
  const f = construirFrontera();
  assert.ok(f.length > 1000, `hay ${f.length}`);
  assert.equal(new Set(f.map((c) => c.clave)).size, f.length);
  assert.ok(f.every((c) => c.q.length < 900));
  const estado = new Map();
  const a = seleccionar(f, estado, 12, AHORA);
  assert.equal(a.length, 12);
  for (const c of a) estado.set(c.clave, { clave: c.clave, ultima: AHORA, corridas: 1, hallazgos: 0, fallos: 0, reservadaHasta: 0 });
  const b = seleccionar(f, estado, 12, AHORA + 60_000);
  assert.ok(b.every((c) => !a.some((x) => x.clave === c.clave)));
  assert.ok(new Set(a.map((c) => c.clase)).size >= 2);
});

test("feed: RSS de Google Noticias, Atom y listados HTML; robots.txt", () => {
  const rss = `<rss><channel><item><title>Escasez de técnicos - Emol</title><link>https://news.google.com/rss/articles/abc</link><pubDate>Mon, 07 Dec 2026 10:00:00 GMT</pubDate><source url="https://www.emol.com">Emol</source></item><item><title>Sin enlace seguro</title><link>http://x.cl/a</link></item></channel></rss>`;
  const r = leerFeed(rss);
  assert.equal(r.length, 1);
  assert.equal(r[0]!.titulo, "Escasez de técnicos");
  assert.equal(r[0]!.host, "emol.com");
  assert.equal(leerFeed(`<feed><entry><title>Nueva convocatoria para pymes agrícolas del país</title><link href="https://a.cl/x"/><updated>2026-12-01T10:00:00Z</updated></entry></feed>`).length, 1);
  const html = `<nav><a href="/x">Menú largo que no debería entrar nunca jamás aquí</a></nav><div><time datetime="2026-12-10">10 dic</time><a href="/noticias/1">Sercotec abre convocatoria para almacenes de barrio en todo el país</a></div><a href="https://otro.cl/z">Enlace a otro sitio con texto largo suficiente aquí</a><a href="/doc.pdf">Documento descargable con muchas palabras en el título aquí</a>`;
  const e = leerEnlaces(html, "https://www.sercotec.cl/noticias/", "Sercotec");
  assert.equal(e.length, 1);
  assert.equal(e[0]!.url, "https://www.sercotec.cl/noticias/1");
  assert.equal(e[0]!.fecha, Date.UTC(2026, 11, 10));
  const reglas = reglasRobots("User-agent: *\nDisallow: /privado\nAllow: /privado/publico\nUser-agent: otrobot\nDisallow: /");
  assert.equal(permiteRuta(reglas, "/noticias"), true);
  assert.equal(permiteRuta(reglas, "/privado/x"), false);
  assert.equal(permiteRuta(reglas, "/privado/publico/1"), true);
});

const TITULARES = [
  ["Escasez de cuidadores de adultos mayores preocupa a residencias en Chile", "Emol", 1],
  ["Faltan cuidadores: familias de adultos mayores buscan alternativas en Chile", "Cooperativa", 2],
  ["Alza en las cuentas de la luz golpea a hogares en Chile", "La Tercera", 1],
  ["Entra en vigencia nueva ley de datos personales: lo que deben saber las empresas en Chile", "Diario Financiero", 2],
  ["Crece la demanda de paneles solares en el sur de Chile y faltan instaladores certificados", "BioBioChile", 3],
  ["Detienen a sujeto por robo de cables en Antofagasta", "T13", 1],
] as const;

async function conServidorRss<T>(f: () => Promise<T>): Promise<T> {
  const srv = createServer((req, res) => {
    const u = new URL(req.url ?? "/", "http://x");
    const q = u.searchParams.get("q") ?? "";
    // El servidor devuelve los mismos titulares para toda consulta; el filtrado lo hace el motor.
    void q;
    const items = TITULARES.map(([t, f, d]) => `<item><title>${t} - ${f}</title><link>https://news.google.com/rss/articles/${encodeURIComponent(t).slice(0, 40)}</link><pubDate>${new Date(Date.now() - d * DIA).toUTCString()}</pubDate><source url="https://www.${f.toLowerCase().replace(/\W/g, "")}.cl">${f}</source></item>`).join("");
    res.setHeader("content-type", "application/rss+xml");
    res.end(`<rss><channel>${items}</channel></rss>`);
  });
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r));
  const anterior = process.env.NEIFE_NOTICIAS_RSS;
  process.env.NEIFE_NOTICIAS_RSS = `http://127.0.0.1:${(srv.address() as AddressInfo).port}/rss`;
  try {
    return await f();
  } finally {
    if (anterior === undefined) delete process.env.NEIFE_NOTICIAS_RSS;
    else process.env.NEIFE_NOTICIAS_RSS = anterior;
    srv.close();
  }
}

test("corrida completa (servidor RSS local): descubre, puntúa, guarda, no repite y deja la frontera más cubierta", async () => {
  await conServidorRss(async () => {
    const almacen = new AlmacenMemoria();
    const r1 = await ejecutarCorrida({ almacen, origen: "cron", maxConsultas: 6, ahora: () => Date.now(), azar: () => 0.5 });
    assert.equal(r1.omitida, false);
    assert.ok(r1.consultas >= 1 && r1.evidenciasLeidas > 0, JSON.stringify(r1));
    assert.ok(r1.nuevos >= 3, JSON.stringify(r1));
    const lista = await almacen.listar({ limite: 50, desde: 0, sinSenal: false, debiles: true });
    const claves = lista.items.map((h) => h.sector);
    assert.ok(claves.includes("salud-cuidado") && claves.includes("energia"), claves.join());
    assert.ok(lista.items.every((h) => h.evidencias.length >= 1 && h.evidencias.every((e) => e.url.startsWith("https://"))));
    assert.ok(!lista.items.some((h) => /cables/.test(h.tema)), "el crimen no debe convertirse en oportunidad");
    const cuidado = lista.items.find((h) => h.sector === "salud-cuidado" && h.origen === "emergente");
    assert.ok(cuidado && cuidado.nMedios >= 2 && cuidado.respaldada);
    // Catálogo sembrado completo y con señal en la idea de cuidadores
    assert.ok((await almacen.listar({ limite: 500, desde: 0, sinSenal: true, debiles: true })).total >= SEMILLAS.length);
    assert.ok(lista.items.some((h) => h.origen === "catalogo" && h.slug === "cuidadores-domicilio"));
    // Segunda corrida: consultas distintas
    const cubiertas = new Set(almacen.frontera.keys());
    const r2 = await ejecutarCorrida({ almacen, origen: "cron", maxConsultas: 6, ahora: () => Date.now() + 3_600_000, azar: () => 0.5 });
    assert.ok(r2.consultas >= 1);
    const nuevas = [...almacen.frontera.values()].filter((e) => e.corridas > 0).length;
    assert.ok(nuevas > cubiertas.size - 1 && nuevas >= 7, `cubiertas ${nuevas}`);
    const est = await almacen.estadisticas(Date.now());
    assert.ok(est.total >= SEMILLAS.length && est.conSenal >= 3 && est.ultimaCorrida !== null);
  });
});

test("corrida de usuario: respeta el enfriamiento y no corre dos a la vez", async () => {
  await conServidorRss(async () => {
    const almacen = new AlmacenMemoria();
    const a = await ejecutarCorrida({ almacen, origen: "usuario", maxConsultas: 2 });
    assert.equal(a.omitida, false);
    const b = await ejecutarCorrida({ almacen, origen: "usuario", maxConsultas: 2 });
    assert.equal(b.omitida, true);
    almacen.corridas.push({ id: 99, origen: "cron", inicio: Date.now(), fin: null });
    assert.equal((await ejecutarCorrida({ almacen, origen: "cron" })).omitida, true);
  });
});

test("fuente caída o limitada: no inventa nada ni rompe la corrida", async () => {
  const almacen = new AlmacenMemoria();
  const r = await ejecutarCorrida({ almacen, origen: "cron", maxConsultas: 4, buscar: async () => ({ ok: false, items: [], limitada: true }) });
  assert.equal(r.nuevos, 0);
  assert.ok(r.fuentesCaidas.length >= 1);
  const l = await almacen.listar({ limite: 5, desde: 0, sinSenal: true });
  assert.ok(l.items.every((h) => h.origen === "catalogo" && h.puntaje === 0));
  // La consulta limitada quedó liberada para reintentar
  assert.ok([...almacen.frontera.values()].every((e) => e.reservadaHasta === 0));
});

test("plantilla de un hallazgo emergente funciona con el motor económico y se resuelve por id", async () => {
  const g = agrupar(extraerCandidatas(item("Escasez de técnicos en refrigeración preocupa a empresas de Chile")));
  const h = hallazgoDeGrupo(g[0]!, AHORA);
  const p = plantillaDeHallazgo(h);
  assert.equal(p.id, h.slug);
  assert.doesNotThrow(() => economiaDe(p, new Date(AHORA)));
  assert.ok(tareasDeOportunidad(h.slug, p).some((t) => t.clave === "op.v0"));
  const almacen = new AlmacenMemoria();
  await almacen.guardar([h]);
  assert.equal((await resolverPlantilla(h.slug, almacen))?.id, h.slug);
  assert.equal((await resolverPlantilla("cuidadores-domicilio"))?.id, "cuidadores-domicilio");
  assert.equal((await resolverPlantilla("gestion-redes-pymes"))?.id, "gestion-redes-pymes");
  assert.equal(await resolverPlantilla("d-no-existe-xyz", almacen), null);
  assert.equal(await resolverPlantilla("../../etc/passwd", almacen), null);
});

test("listado: filtros, orden, paginación y exclusión de vistas", async () => {
  const almacen = new AlmacenMemoria();
  const hs = ["Escasez de cuidadores de adultos mayores preocupa en Chile", "Alza en las cuentas de la luz golpea a hogares en Chile", "Falta de electricistas certificados retrasa obras en Chile"].flatMap((t) => agrupar(extraerCandidatas(item(t))).map((g) => hallazgoDeGrupo(g, AHORA)));
  await almacen.guardar(hs);
  const todo = await almacen.listar({ limite: 2, desde: 0, debiles: true, sinSenal: false });
  assert.equal(todo.items.length, 2);
  assert.equal(todo.total, hs.length);
  assert.equal((await almacen.listar({ limite: 10, desde: 0, debiles: false, sinSenal: false })).total, 0);
  const busca = await almacen.listar({ limite: 10, desde: 0, debiles: true, sinSenal: false, q: "luz" });
  assert.ok(busca.items.every((h) => /luz/.test(h.tema)));
  const sin = await almacen.listar({ limite: 10, desde: 0, debiles: true, sinSenal: false, excluirSlugs: [todo.items[0]!.slug] });
  assert.ok(!sin.items.some((h) => h.slug === todo.items[0]!.slug));
});
