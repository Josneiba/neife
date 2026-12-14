import { getDb, type Db, type Fila } from "../db";
import type { Almacen } from "./almacen";
import type { Desglose, EstadoConsulta, Estadisticas, FiltroLista, Hallazgo, PaginaHallazgos, ResultadoCorrida } from "./tipos";

/** Almacén en PostgreSQL (tablas desc_* de la migración 20261213000000_motor_descubrimiento). */
const json = <T>(s: unknown, def: T): T => {
  if (s === null || s === undefined) return def;
  try {
    return JSON.parse(String(s)) as T;
  } catch (cause) {
    throw new Error("Un hallazgo guardado contiene JSON no válido.", { cause });
  }
};
const n = (v: unknown): number => Number(v ?? 0);
const nn = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

export function filaAHallazgo(f: Fila): Hallazgo {
  return {
    slug: String(f.slug), clave: String(f.clave), origen: f.origen as Hallazgo["origen"], sector: String(f.sector), categoria: String(f.categoria),
    patron: (f.patron as Hallazgo["patron"]) ?? null, arquetipo: f.arquetipo as Hallazgo["arquetipo"], titulo: String(f.titulo), resumen: String(f.resumen),
    tema: String(f.tema), mecanismo: String(f.mecanismo), angulos: json<string[]>(f.angulos, []), evidencias: json(f.evidencias, []),
    desglose: json<Desglose>(f.desglose, { recencia: 0, diversidad: 0, tipos: 0, persistencia: 0, patron: 0, total: 0 }),
    puntaje: n(f.puntaje), fuerza: f.fuerza as Hallazgo["fuerza"], respaldada: Boolean(f.respaldada), nMedios: n(f.n_medios),
    tipos: String(f.tipos).split(",").filter(Boolean) as Hallazgo["tipos"], primeraVez: n(f.primera_vez), ultimaVez: n(f.ultima_vez),
    ultimaEvidencia: nn(f.ultima_evidencia), estado: f.estado as Hallazgo["estado"],
  };
}

const COLS = "slug, clave, origen, sector, categoria, patron, arquetipo, titulo, resumen, tema, mecanismo, angulos, evidencias, desglose, puntaje, fuerza, respaldada, n_medios, tipos, primera_vez, ultima_vez, ultima_evidencia, puntuado_en, estado";

const argsDe = (h: Hallazgo, ahora: number): unknown[] => [
  h.slug, h.clave, h.origen, h.sector, h.categoria, h.patron, h.arquetipo, h.titulo, h.resumen, h.tema, h.mecanismo, JSON.stringify(h.angulos),
  JSON.stringify(h.evidencias), JSON.stringify(h.desglose), h.puntaje, h.fuerza, h.respaldada, h.nMedios, `,${h.tipos.join(",")},`, h.primeraVez, h.ultimaVez,
  h.ultimaEvidencia, ahora, h.estado,
];
const MARCAS = `(${Array.from({ length: 24 }, () => "?").join(", ")})`;
const TAMANO_LOTE = 500;

function enLotes<T>(items: readonly T[]): T[][] {
  return Array.from({ length: Math.ceil(items.length / TAMANO_LOTE) }, (_, i) =>
    items.slice(i * TAMANO_LOTE, (i + 1) * TAMANO_LOTE),
  );
}

export function crearAlmacenPg(obtenerDb: () => Promise<Db> = getDb): Almacen {
  return {
    async iniciarCorrida(origen, ahora, ventanaMs) {
      const d = await obtenerDb();
      const r = await d.execute({
        sql: "INSERT INTO desc_corridas (origen, inicio) SELECT ?, ?::bigint WHERE NOT EXISTS (SELECT 1 FROM desc_corridas WHERE fin IS NULL AND inicio > ?::bigint) RETURNING id",
        args: [origen, ahora, ahora - ventanaMs],
      });
      return r.rows[0] ? n(r.rows[0].id) : null;
    },
    async terminarCorrida(id: number, r: ResultadoCorrida) {
      const d = await obtenerDb();
      await d.execute({ sql: "UPDATE desc_corridas SET fin = ?, consultas = ?, fallidas = ?, leidas = ?, nuevos = ?, actualizados = ? WHERE id = ?", args: [r.fin, r.consultas, r.consultasFallidas, r.evidenciasLeidas, r.nuevos, r.actualizados, id] });
    },
    async ultimaCorridaFin() {
      const d = await obtenerDb();
      return nn((await d.execute("SELECT MAX(fin) AS fin FROM desc_corridas WHERE fin IS NOT NULL")).rows[0]?.fin);
    },
    async sembrar(hs) {
      if (!hs.length) return 0;
      const d = await obtenerDb();
      const res = await d.batch(enLotes(hs).map((lote) => ({
        sql: `INSERT INTO desc_hallazgos (${COLS}) VALUES ${lote.map(() => MARCAS).join(", ")} ON CONFLICT (clave) DO NOTHING`,
        args: lote.flatMap((h) => argsDe(h, Date.now())),
      })));
      return res.reduce((s, r) => s + r.rowsAffected, 0);
    },
    async obtenerPorClaves(claves) {
      if (!claves.length) return new Map();
      const d = await obtenerDb();
      const r = await d.execute({ sql: `SELECT ${COLS} FROM desc_hallazgos WHERE clave = ANY(?)`, args: [claves] });
      return new Map(r.rows.map((f) => [String(f.clave), filaAHallazgo(f)]));
    },
    async guardar(hs) {
      if (!hs.length) return { nuevos: [], actualizados: 0 };
      const d = await obtenerDb();
      const res = await d.batch(enLotes(hs).map((lote) => ({
        sql: `INSERT INTO desc_hallazgos (${COLS}) VALUES ${lote.map(() => MARCAS).join(", ")}
              ON CONFLICT (clave) DO UPDATE SET titulo = EXCLUDED.titulo, resumen = EXCLUDED.resumen, tema = EXCLUDED.tema, mecanismo = EXCLUDED.mecanismo,
                angulos = EXCLUDED.angulos, evidencias = EXCLUDED.evidencias, desglose = EXCLUDED.desglose, puntaje = EXCLUDED.puntaje, fuerza = EXCLUDED.fuerza,
                respaldada = EXCLUDED.respaldada, n_medios = EXCLUDED.n_medios, tipos = EXCLUDED.tipos, ultima_vez = EXCLUDED.ultima_vez,
                ultima_evidencia = EXCLUDED.ultima_evidencia, puntuado_en = EXCLUDED.puntuado_en, patron = COALESCE(EXCLUDED.patron, desc_hallazgos.patron),
                estado = CASE WHEN EXCLUDED.puntaje > 0 THEN 'activo' ELSE desc_hallazgos.estado END
              RETURNING slug, (xmax = 0) AS insertado`,
        args: lote.flatMap((h) => argsDe(h, Date.now())),
      })));
      const nuevos = res.flatMap((r) => r.rows.flatMap((fila) => (fila.insertado ? [String(fila.slug)] : [])));
      return { nuevos, actualizados: hs.length - nuevos.length };
    },
    async estadoFrontera() {
      const d = await obtenerDb();
      const r = await d.execute("SELECT clave, ultima, corridas, hallazgos, fallos, reservada_hasta FROM desc_frontera");
      return new Map(r.rows.map((f): [string, EstadoConsulta] => [String(f.clave), { clave: String(f.clave), ultima: n(f.ultima), corridas: n(f.corridas), hallazgos: n(f.hallazgos), fallos: n(f.fallos), reservadaHasta: n(f.reservada_hasta) }]));
    },
    async reclamar(claves, hasta, ahora) {
      if (!claves.length) return [];
      const d = await obtenerDb();
      const res = await d.batch(claves.map((c) => ({
        sql: "INSERT INTO desc_frontera (clave, clase, reservada_hasta) VALUES (?, ?, ?::bigint) ON CONFLICT (clave) DO UPDATE SET reservada_hasta = EXCLUDED.reservada_hasta WHERE desc_frontera.reservada_hasta < ?::bigint RETURNING clave",
        args: [c.clave, c.clase, hasta, ahora],
      })));
      return res.flatMap((r) => (r.rows[0] ? [String(r.rows[0].clave)] : []));
    },
    async registrarConsulta(clave, clase, r, ahora) {
      const d = await obtenerDb();
      if (r.omitir) {
        await d.execute({ sql: "UPDATE desc_frontera SET reservada_hasta = 0 WHERE clave = ?", args: [clave] });
        return;
      }
      await d.execute({
        sql: `INSERT INTO desc_frontera (clave, clase, ultima, corridas, hallazgos, fallos) VALUES (?, ?, ?::bigint, 1, ?, ?)
              ON CONFLICT (clave) DO UPDATE SET ultima = EXCLUDED.ultima, corridas = desc_frontera.corridas + 1, hallazgos = desc_frontera.hallazgos + EXCLUDED.hallazgos,
                fallos = CASE WHEN ? THEN 0 ELSE desc_frontera.fallos + 1 END, reservada_hasta = 0`,
        args: [clave, clase, ahora, r.hallazgos, r.ok ? 0 : 1, r.ok],
      });
    },
    async candidatosRefuerzo(cuantos) {
      const d = await obtenerDb();
      const r = await d.execute({ sql: `SELECT ${COLS} FROM desc_hallazgos WHERE estado = 'activo' AND origen = 'emergente' AND NOT respaldada ORDER BY puntaje DESC LIMIT ?`, args: [cuantos] });
      return r.rows.map(filaAHallazgo);
    },
    async paraRepuntuar(cuantos) {
      const d = await obtenerDb();
      const r = await d.execute({ sql: `SELECT ${COLS} FROM desc_hallazgos WHERE estado = 'activo' ORDER BY puntuado_en ASC LIMIT ?`, args: [cuantos] });
      return r.rows.map(filaAHallazgo);
    },
    async listar(f: FiltroLista): Promise<PaginaHallazgos> {
      const d = await obtenerDb();
      const donde: string[] = ["estado = 'activo'"];
      const args: unknown[] = [];
      if (f.categoria) { donde.push("categoria = ?"); args.push(f.categoria); }
      if (f.tipo) { donde.push("tipos LIKE ?"); args.push(`%,${f.tipo},%`); }
      if (!f.debiles) donde.push("(origen = 'catalogo' OR respaldada)");
      if (!f.sinSenal) donde.push("puntaje > 0");
      if (f.q?.trim()) {
        donde.push("translate(lower(titulo || ' ' || tema || ' ' || resumen || ' ' || mecanismo), 'áéíóúüñ', 'aeiouun') LIKE ?");
        args.push(`%${f.q.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[%_\\]/g, " ").trim()}%`);
      }
      if (f.excluirSlugs?.length) { donde.push("NOT (slug = ANY(?))"); args.push(f.excluirSlugs); }
      const orden = f.orden ?? "respaldo";
      if (orden === "nuevas") donde.push("puntaje > 0");
      const order = orden === "nuevas" ? "primera_vez DESC, puntaje DESC, id DESC" : orden === "recientes" ? "ultima_evidencia DESC NULLS LAST, puntaje DESC, id DESC" : "puntaje DESC, ultima_evidencia DESC NULLS LAST, id DESC";
      const where = donde.join(" AND ");
      const total = n((await d.execute({ sql: `SELECT COUNT(*) AS c FROM desc_hallazgos WHERE ${where}`, args })).rows[0]?.c);
      const r = await d.execute({ sql: `SELECT ${COLS} FROM desc_hallazgos WHERE ${where} ORDER BY ${order} LIMIT ? OFFSET ?`, args: [...args, f.limite, f.desde] });
      return { items: r.rows.map(filaAHallazgo), total };
    },
    async obtener(slug) {
      const d = await obtenerDb();
      const r = await d.execute({ sql: `SELECT ${COLS} FROM desc_hallazgos WHERE slug = ?`, args: [slug] });
      return r.rows[0] ? filaAHallazgo(r.rows[0]) : null;
    },
    async estadisticas(ahora): Promise<Estadisticas> {
      const d = await obtenerDb();
      const h = (await d.execute({ sql: "SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE puntaje > 0) AS con_senal, COUNT(*) FILTER (WHERE origen = 'emergente' AND primera_vez > ?::bigint) AS nuevas FROM desc_hallazgos WHERE estado = 'activo'", args: [ahora - 86_400_000] })).rows[0] ?? {};
      const c = (await d.execute({ sql: "SELECT MAX(fin) AS fin, COUNT(*) FILTER (WHERE fin IS NULL AND inicio > ?::bigint) AS en_curso FROM desc_corridas", args: [ahora - 120_000] })).rows[0] ?? {};
      const fr = (await d.execute("SELECT COUNT(*) AS c FROM desc_frontera WHERE corridas > 0")).rows[0] ?? {};
      return { total: n(h.total), conSenal: n(h.con_senal), nuevas24h: n(h.nuevas), ultimaCorrida: nn(c.fin), enCurso: n(c.en_curso) > 0, consultasTotales: 0, consultasCubiertas: n(fr.c) };
    },
    async archivar(desde) {
      const d = await obtenerDb();
      return (await d.execute({ sql: "UPDATE desc_hallazgos SET estado = 'archivado' WHERE origen = 'emergente' AND estado = 'activo' AND COALESCE(ultima_evidencia, ultima_vez) < ?::bigint", args: [desde] })).rowsAffected;
    },
  };
}
