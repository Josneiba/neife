import test from "node:test";
import assert from "node:assert/strict";
import { crearCacheMemoria } from "../lib/inversion/cache-memoria";
import { IDEAS, LEYES, barajar, periodoActual, ventana } from "../lib/inversion/ideas";
import { haceTiempo } from "../lib/inversion/tiempo";
import { depurarNoticias, esTema, traerPanorama, vaciarCachePanorama } from "../lib/inversion/panorama";

test("haceTiempo se calcula contra el momento dado y avanza solo", () => {
  const t = Date.UTC(2026, 11, 3, 12, 0, 0);
  assert.equal(haceTiempo(null, t), "");
  assert.equal(haceTiempo(t - 20_000, t), "justo ahora");
  assert.equal(haceTiempo(t - 5 * 60_000, t), "hace 5 min");
  assert.equal(haceTiempo(t - 18 * 3_600_000, t), "hace 18 h");
  assert.equal(haceTiempo(t - 18 * 3_600_000, t + 6 * 3_600_000), "ayer");
  assert.equal(haceTiempo(t - 5 * 86_400_000, t), "hace 5 días");
  assert.equal(haceTiempo(t - 40 * 86_400_000, t), "hace más de un mes");
});

test("las ideas rotan: mismo periodo, mismo orden; otro periodo o paso, otras ideas", () => {
  assert.ok(IDEAS.length > 5 && LEYES.length > 4);
  const a = ventana(IDEAS, 5, 100, 0).map((i) => i.id);
  assert.deepEqual(a, ventana(IDEAS, 5, 100, 0).map((i) => i.id));
  assert.equal(new Set(a).size, 5);
  assert.notDeepEqual(a, ventana(IDEAS, 5, 100, 1).map((i) => i.id));
  assert.notDeepEqual(barajar(IDEAS, 1).map((i) => i.id), barajar(IDEAS, 2).map((i) => i.id));
  // Recorrer todos los pasos necesarios cubre todo el conjunto antes de repetir.
  const pasos = Math.ceil(IDEAS.length / 5);
  const vistos = new Set<string>();
  for (let p = 0; p < pasos; p++) ventana(IDEAS, 5, 7, p).forEach((i) => vistos.add(i.id));
  assert.equal(vistos.size, IDEAS.length);
  assert.deepEqual(ventana([], 5, 1, 0), []);
  assert.equal(periodoActual(6 * 3_600_000 * 10 + 1), 10);
  assert.equal(new Set(IDEAS.map((i) => i.id)).size, IDEAS.length);
});

test("depurarNoticias quita repetidas, diversifica por medio y ordena por fecha", () => {
  const n = (t: string, fuente: string, fecha: number) => ({ titulo: t, fuente, fecha, url: `https://x.example/${t}` });
  const r = depurarNoticias([n("a", "M1", 1), n("a", "M2", 9), n("b", "M1", 3), n("c", "M1", 2), n("d", "M2", 4)]);
  // "a" repetida se descarta; de M1 (b, c, a) solo entran las 2 más nuevas.
  assert.deepEqual(r.map((x) => x.titulo), ["d", "b", "c"]);
});

test("los temas nuevos son válidos", () => {
  assert.equal(esTema("historias"), true);
  assert.equal(esTema("eventos"), true);
  assert.equal(esTema("otro"), false);
});

test("la caché comparte una sola consulta, sirve rancio y conserva el último dato bueno si la fuente falla", async () => {
  const c = crearCacheMemoria<number>({ ttlMs: 30, rancioMs: 200, falloMs: 20 });
  let llamadas = 0;
  const carga = async () => { llamadas++; await new Promise((r) => setTimeout(r, 5)); return llamadas; };
  const [a, b, d] = await Promise.all([c.obtener("k", carga), c.obtener("k", carga), c.obtener("k", carga)]);
  assert.equal(llamadas, 1);
  assert.deepEqual([a.valor, b.valor, d.valor], [1, 1, 1]);
  assert.equal((await c.obtener("k", carga)).estado, "fresco");
  assert.equal(llamadas, 1);

  await new Promise((r) => setTimeout(r, 40));
  const rancio = await c.obtener("k", carga);
  assert.equal(rancio.estado, "rancio");
  assert.equal(rancio.valor, 1);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal((await c.obtener("k", carga)).valor, 2);

  await new Promise((r) => setTimeout(r, 40));
  const falla = async () => { throw new Error("fuente caída"); };
  const tras = await c.obtener("k", falla);
  assert.equal(tras.valor, 2); // sirve el rancio mientras intenta
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(c.sePuedeServir("k"), true);
  assert.equal((await c.obtener("k", falla)).valor, 2); // conserva el dato bueno

  const vacia = crearCacheMemoria<number>({ ttlMs: 30, rancioMs: 30 });
  assert.equal((await vacia.obtener("x", async () => null)).valor, null);
});

test("traerPanorama no vuelve a consultar la fuente mientras la caché está vigente", async () => {
  const original = globalThis.fetch;
  let llamadas = 0;
  const rss = `<?xml version="1.0"?><rss><channel>
    <item><title>Emprendedora que creció - Medio</title><link>https://news.example/h1</link><pubDate>Wed, 02 Dec 2026 10:00:00 GMT</pubDate><source>Medio</source></item>
  </channel></rss>`;
  globalThis.fetch = async (input) => {
    llamadas++;
    assert.match(decodeURIComponent(String(input)), /creció|éxito/);
    return new Response(rss, { status: 200 });
  };
  try {
    vaciarCachePanorama();
    const a = await traerPanorama("historias");
    const b = await traerPanorama("historias");
    assert.equal(llamadas, 1);
    assert.equal(a.noticias.length, 1);
    assert.equal(b.actualizado, a.actualizado);
  } finally {
    globalThis.fetch = original;
    vaciarCachePanorama();
  }
});
