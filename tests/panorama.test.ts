import test from "node:test";
import assert from "node:assert/strict";
import { esTema, traerNoticiasPanorama, traerPanorama, vaciarCachePanorama } from "../lib/inversion/panorama";
import { GET } from "../app/api/inversion/noticias/route";

test("el panorama acepta solo los temas disponibles", () => {
  assert.equal(esTema("tratados"), true);
  assert.equal(esTema("negocios"), true);
  assert.equal(esTema("mercado"), true);
  assert.equal(esTema("resultados"), true);
  assert.equal(esTema(null), false);
});

test("las noticias de mercado y resultados usan búsquedas recientes de Google Noticias", async () => {
  const originalFetch = globalThis.fetch;
  const consultas: string[] = [];
  const modosCache: Array<RequestCache | undefined> = [];
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    consultas.push(url.searchParams.get("q") ?? "");
    modosCache.push(init?.cache);
    return new Response(`<rss><channel><item><title>Mercado de prueba</title><link>https://news.example/1</link><source>Medio</source></item></channel></rss>`, { status: 200 });
  };
  try {
    vaciarCachePanorama();
    assert.equal((await traerNoticiasPanorama("mercado")).length, 1);
    await traerNoticiasPanorama("resultados");
    await traerPanorama("mercado", true);
    assert.match(consultas[0]!, /when:3d/);
    assert.match(consultas[0]!, /Wall Street/);
    assert.match(consultas[1]!, /when:14d/);
    assert.match(consultas[1]!, /earnings/);
    assert.equal(consultas.length, 3);
    assert.equal(modosCache[2], "no-store");
  } finally {
    globalThis.fetch = originalFetch;
    vaciarCachePanorama();
  }
});

test("las noticias del panorama usan RSS fijo, deduplican y descartan enlaces no HTTPS", async () => {
  const originalFetch = globalThis.fetch;
  let llamada = "";
  const rss = `<?xml version="1.0"?><rss><channel>
    <item><title>Acuerdo comercial de Chile - Medio</title><link>https://news.example/1</link><pubDate>Wed, 02 Dec 2026 10:00:00 GMT</pubDate><source>Medio</source></item>
    <item><title>Acuerdo comercial de Chile - Medio</title><link>https://news.example/2</link><pubDate>Tue, 01 Dec 2026 10:00:00 GMT</pubDate><source>Medio</source></item>
    <item><title>Enlace inseguro</title><link>http://news.example/3</link></item>
  </channel></rss>`;
  globalThis.fetch = async (input) => {
    llamada = String(input);
    return new Response(rss, { status: 200, headers: { "content-type": "application/rss+xml" } });
  };
  try {
    const noticias = await traerNoticiasPanorama("tratados");
    const url = new URL(llamada);
    assert.equal(url.hostname, "news.google.com");
    assert.match(url.searchParams.get("q") ?? "", /Chile/);
    assert.equal(noticias.length, 1);
    assert.equal(noticias[0]!.url, "https://news.example/1");
    assert.equal(noticias[0]!.titulo, "Acuerdo comercial de Chile");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("la ruta de noticias rechaza un tema inválido sin consultar proveedores", async () => {
  const response = await GET(new Request("http://localhost/api/inversion/noticias?tema=externo"));
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { ok: false, error: "Tema no válido." });
});
