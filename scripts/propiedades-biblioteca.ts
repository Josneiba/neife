import { cargarEnv } from "./_env";
cargarEnv();
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { gzipSync, gunzipSync } from "node:zlib";
import { dirname, join } from "node:path";

/**
 * Biblioteca de leyes para las herramientas de Propiedades (Ley 18.101, Ley 21.719…), más la verificación de citas.
 *   tsx scripts/propiedades-biblioteca.ts empaquetar   descarga de LeyChile las normas de data/propiedades/leyes-propiedades.json
 *                                                      y crea biblioteca/propiedades.json.gz (necesita salida a leychile.cl)
 *   tsx scripts/propiedades-biblioteca.ts cargar        carga ese paquete en la base de datos (como hace «npm run biblioteca -- cargar»)
 *   tsx scripts/propiedades-biblioteca.ts citas         comprueba las citas pendientes contra los paquetes; muestra candidatos si falta el número
 *   tsx scripts/propiedades-biblioteca.ts citas --escribir   además marca como «verificada» las que pasan la comprobación
 *   tsx scripts/propiedades-biblioteca.ts estado        resume cuántas citas están verificadas y cuáles esperan la norma
 * Nunca escribe artículos a mano: todo viene del texto oficial descargado.
 */
const RAIZ = join(__dirname, "..");
const PAQUETE = join(RAIZ, "biblioteca", "propiedades.json.gz");
const BASE = join(RAIZ, "biblioteca", "base.json.gz");
const CITAS = join(RAIZ, "data", "propiedades", "citas.json");
const LEYES = join(RAIZ, "data", "propiedades", "leyes-propiedades.json");

type Pieza = { numero: string; texto: string };
type Norma = { nombre: string; materia: string; bcnId: string; archivo: string; version: string; fuente: string; piezas: Pieza[] };
type Cita = { norma: string; articulo: string | null; tema: string; claves: string[]; estado: string; visto_en?: string };

const sinTildes = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const leerPaquete = (ruta: string): Norma[] => (existsSync(ruta) ? (JSON.parse(gunzipSync(readFileSync(ruta)).toString("utf8")) as { normas: Norma[] }).normas : []);

async function empaquetar() {
  const { descargarNormaActual } = await import("../lib/leychile");
  const lista = (JSON.parse(readFileSync(LEYES, "utf8")) as { normas: { nombre: string; materia: string; idNorma: string | null; identificador: string | null; pendiente?: string }[] }).normas;
  const normas: Norma[] = [];
  for (const e of lista) {
    if (!e.idNorma) { console.warn(`  se omite «${e.nombre}»: ${e.pendiente ?? "falta idNorma"}`); continue; }
    try {
      const n = await descargarNormaActual(e.idNorma);
      if (e.identificador && !n.identificadores.some((i) => i.replace(/\D/g, "").includes(e.identificador!))) {
        console.warn(`  ¡ojo! «${e.nombre}»: LeyChile informa ${JSON.stringify(n.identificadores)} y se esperaba ${e.identificador}; no se incluye.`);
        continue;
      }
      if (n.piezas.length === 0) { console.warn(`  «${e.nombre}»: sin artículos vigentes; no se incluye.`); continue; }
      if (n.derogada) console.warn(`  aviso: «${e.nombre}» figura derogada en LeyChile.`);
      normas.push({ nombre: e.nombre, materia: e.materia, bcnId: e.idNorma, archivo: `leychile-${e.idNorma}.xml`, version: n.version, fuente: `https://www.leychile.cl/Navegar?idNorma=${e.idNorma}`, piezas: n.piezas });
      console.log(`  ok  ${e.nombre}: ${n.piezas.length} artículos`);
    } catch (err) {
      console.warn(`  falló «${e.nombre}»: ${err instanceof Error ? err.message : err}`);
    }
  }
  if (normas.length === 0) throw new Error("No se descargó ninguna norma. Revisa la conexión a leychile.cl.");
  mkdirSync(dirname(PAQUETE), { recursive: true });
  writeFileSync(PAQUETE, gzipSync(JSON.stringify({ generado: new Date().toISOString(), origen: "leychile.cl", normas })));
  console.log(`Paquete creado: ${normas.length} normas → biblioteca/propiedades.json.gz\nSiguiente: tsx scripts/propiedades-biblioteca.ts cargar   y luego   tsx scripts/propiedades-biblioteca.ts citas --escribir`);
}

async function cargar() {
  if (!existsSync(PAQUETE)) throw new Error("No existe biblioteca/propiedades.json.gz. Corre «empaquetar» primero.");
  const { cargarNormasLista } = await import("../lib/biblioteca-base");
  const { cerrarDb } = await import("../lib/db");
  const r = await cargarNormasLista(leerPaquete(PAQUETE) as never);
  console.log(`Cargado: ${r.creadas} nuevas, ${r.actualizadas} actualizadas, ${r.sinCambios} sin cambios, ${r.articulos} artículos.`);
  await cerrarDb();
}

function coincide(nombreNorma: string, citaNorma: string): boolean {
  if (nombreNorma === citaNorma) return true;
  const num = /\b(\d{2}\.\d{3})\b/.exec(citaNorma)?.[1];
  return !!num && nombreNorma.includes(num);
}

function citas(escribir: boolean) {
  const doc = JSON.parse(readFileSync(CITAS, "utf8")) as { citas: Record<string, Cita> };
  const normas = [...leerPaquete(BASE), ...leerPaquete(PAQUETE)];
  let verificadas = 0, esperando = 0, fallan = 0;
  for (const [id, c] of Object.entries(doc.citas)) {
    if (c.estado === "verificada") continue;
    const piezas = normas.filter((n) => coincide(n.nombre, c.norma)).flatMap((n) => n.piezas);
    if (piezas.length === 0) { esperando++; console.log(`  espera  ${id}: la norma «${c.norma}» aún no está en un paquete`); continue; }
    if (c.articulo === null) {
      const cand = piezas.filter((p) => c.claves.some((k) => sinTildes(p.texto).includes(sinTildes(k)))).slice(0, 6).map((p) => p.numero);
      console.log(`  número por confirmar  ${id}: artículos que mencionan ${JSON.stringify(c.claves)} → ${cand.join(", ") || "ninguno"}. Revisa el texto y escribe el número en citas.json.`);
      esperando++;
      continue;
    }
    const p = piezas.find((x) => x.numero === c.articulo);
    const ok = !!p && c.claves.some((k) => sinTildes(p.texto).includes(sinTildes(k)));
    if (ok) {
      verificadas++;
      console.log(`  VERIFICADA  ${id}: art. ${c.articulo} existe y contiene alguna de ${JSON.stringify(c.claves)}`);
      if (escribir) c.estado = "verificada";
    } else {
      fallan++;
      console.log(`  NO COINCIDE ${id}: ${p ? "el artículo existe pero no contiene las palabras clave; revisa si el número es el correcto" : `el artículo ${c.articulo} no existe en la norma cargada`}`);
    }
  }
  if (escribir && verificadas) {
    writeFileSync(CITAS, JSON.stringify(doc, null, 2) + "\n");
    console.log(`citas.json actualizado: ${verificadas} citas pasan a «verificada».`);
  }
  console.log(`Resumen: ${verificadas} verificables ahora, ${esperando} esperando norma o número, ${fallan} que no coinciden.`);
  if (fallan) process.exitCode = 1;
}

function estado() {
  const doc = JSON.parse(readFileSync(CITAS, "utf8")) as { citas: Record<string, Cita> };
  const v = Object.values(doc.citas).filter((c) => c.estado === "verificada").length;
  const total = Object.keys(doc.citas).length;
  console.log(`Citas: ${v} verificadas de ${total}. Paquete de Propiedades: ${existsSync(PAQUETE) ? "presente" : "no generado"}.`);
  for (const [id, c] of Object.entries(doc.citas)) if (c.estado !== "verificada") console.log(`  pendiente  ${id}: ${c.norma}${c.articulo ? `, art. ${c.articulo}` : ""}`);
}

async function main() {
  const [orden, ...resto] = process.argv.slice(2);
  if (orden === "empaquetar") await empaquetar();
  else if (orden === "cargar") await cargar();
  else if (orden === "citas") citas(resto.includes("--escribir"));
  else if (orden === "estado") estado();
  else console.log("Uso: tsx scripts/propiedades-biblioteca.ts empaquetar | cargar | citas [--escribir] | estado");
}
main().catch((e) => { console.error(e.message ?? e); process.exit(1); });
