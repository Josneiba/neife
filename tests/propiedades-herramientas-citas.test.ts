import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";
import { CITAS } from "../lib/propiedades/herramientas/datos";
import { sinTildes } from "../lib/propiedades/herramientas/texto";

type Norma = { nombre: string; piezas: { numero: string; texto: string }[] };
function cargar(archivo: string): Norma[] {
  const ruta = join(__dirname, "..", "biblioteca", archivo);
  if (!existsSync(ruta)) return [];
  return (JSON.parse(gunzipSync(readFileSync(ruta)).toString("utf8")) as { normas: Norma[] }).normas;
}
const normas = [...cargar("base.json.gz"), ...cargar("propiedades.json.gz")];
const norm = (t: string) => sinTildes(t).toLowerCase();

test("toda cita marcada como verificada existe en la biblioteca y su texto contiene una de sus palabras clave", () => {
  const verificadas = Object.entries(CITAS).filter(([, c]) => c.estado === "verificada");
  assert.ok(verificadas.length >= 15);
  for (const [id, c] of verificadas) {
    const piezas = normas.filter((n) => n.nombre === c.norma).flatMap((n) => n.piezas);
    const p = piezas.find((x) => x.numero === c.articulo);
    assert.ok(p, `${id}: el artículo ${c.articulo} de «${c.norma}» no está en la biblioteca`);
    assert.ok(c.claves.some((k) => norm(p.texto).includes(norm(k))), `${id}: el artículo no contiene ninguna de ${JSON.stringify(c.claves)}`);
  }
});

test("las citas pendientes se resuelven si la biblioteca ya trae su norma", () => {
  const cargadas = new Set(normas.map((n) => n.nombre));
  for (const [id, c] of Object.entries(CITAS).filter(([, x]) => x.estado === "pendiente_biblioteca")) {
    const normaPresente = [...cargadas].some((n) => n === c.norma || (/18\.101/.test(c.norma) && /18\.101/.test(n)));
    if (!normaPresente) continue; // aún sin la norma: queda pendiente a la vista
    assert.fail(`${id}: la biblioteca ya trae la norma; corre «npx tsx scripts/propiedades-biblioteca.ts citas» para verificarla`);
  }
});

test("toda cita usada en definiciones, reglas, guías y cálculos existe en el catálogo", () => {
  const raiz = join(__dirname, "..");
  const archivos = [
    ...readdirSync(join(raiz, "data", "propiedades")).filter((f) => f.endsWith(".json") && f !== "citas.json").map((f) => join(raiz, "data", "propiedades", f)),
    ...readdirSync(join(raiz, "lib", "propiedades", "herramientas", "calculos")).map((f) => join(raiz, "lib", "propiedades", "herramientas", "calculos", f)),
    join(raiz, "lib", "propiedades", "herramientas", "defs.ts"),
  ];
  const patron = /["'`]((?:cc|l\d{4,5})-[a-z0-9-]+|l21461|l21719)["'`]/g;
  const usadas = new Set<string>();
  for (const a of archivos) for (const m of readFileSync(a, "utf8").matchAll(patron)) usadas.add(m[1]);
  assert.ok(usadas.size >= 15);
  for (const id of usadas) assert.ok(CITAS[id], `cita usada pero no definida: ${id}`);
});

test("las citas pendientes dicen dónde se vieron y las de artículo por confirmar no inventan número", () => {
  for (const [id, c] of Object.entries(CITAS)) {
    if (c.estado === "pendiente_biblioteca") assert.ok(c.visto_en, `${id}: falta «visto_en»`);
    assert.ok(c.claves.length > 0, id);
  }
  assert.equal(CITAS["l21719"].articulo, null);
});
