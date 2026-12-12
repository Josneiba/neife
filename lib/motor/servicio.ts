import { cifrar, descifrar } from "../crypto";
import { getDb } from "../db";
import { comparar, historialParaEvidencia, lecturaDelHistorial, resumir, sugerirFactor, type Comparacion, type FactorSugerido, type ResumenError } from "./aprendizaje";
import type { HistorialParaEvidencia } from "./evidencia";
import { calcularEstudio, prediccionesDe } from "./escenarios";
import type { RegistroMes } from "./importacion";
import { METRICAS_REALES, type EstadoEvidencia, type Prediccion, type Real, type ResultadoEstudio, type SupuestosEstudio, type TipoEstudio } from "./tipos";

/**
 * Persistencia del motor. Cada función recibe el id de la persona y solo toca lo que es suyo: un negocio ajeno
 * se comporta como si no existiera. Los nombres, supuestos y resultados de cada estudio se guardan cifrados.
 */
export class ErrorMotor extends Error {}

export const MAX_NEGOCIOS = 20;
export const MAX_ESTUDIOS = 200;

/** Dueño de un negocio: una cuenta (número = id de usuario) o un visitante sin cuenta (id aleatorio de su cookie firmada). */
export type Dueno = number | { visitante: string };
const ctxNegocio = (d: Dueno) => (typeof d === "number" ? `motor:negocio:${d}` : `motor:negocio:v:${d.visitante}`);
const condDueno = (d: Dueno, alias = ""): { sql: string; arg: string | number } =>
  typeof d === "number" ? { sql: `${alias}usuario_id = ?`, arg: d } : { sql: `${alias}visitante = ?`, arg: d.visitante };
const ctxEstudio = (negocioId: number, version: number, campo: "supuestos" | "resultado") => `motor:estudio:${negocioId}:${version}:${campo}`;
const aMs = (creado: unknown) => Date.parse(`${String(creado).replace(" ", "T")}Z`);

export type Negocio = { id: number; nombre: string; rubro: string; modo: "nuevo" | "existente"; creadoEn: string };
export type ResumenNegocio = Negocio & { estudios: number; ultimoEstado: EstadoEvidencia | null; mesesReales: number };

export async function crearNegocio(dueno: Dueno, datos: { nombre: string; rubro: string; modo: "nuevo" | "existente" }): Promise<number> {
  const nombre = datos.nombre.trim();
  if (nombre.length < 2 || nombre.length > 80) throw new ErrorMotor("El nombre del negocio debe tener entre 2 y 80 caracteres.");
  const db = await getDb();
  const c = condDueno(dueno);
  const n = Number((await db.execute({ sql: `SELECT COUNT(*) AS n FROM motor_negocios WHERE ${c.sql}`, args: [c.arg] })).rows[0]?.n ?? 0);
  if (n >= MAX_NEGOCIOS) throw new ErrorMotor(`Llegaste al máximo de ${MAX_NEGOCIOS} negocios. Elimina alguno para crear otro.`);
  const r = await db.execute({
    sql: "INSERT INTO motor_negocios (usuario_id, visitante, nombre_enc, rubro, modo) VALUES (?, ?, ?, ?, ?) RETURNING id",
    args: [typeof dueno === "number" ? dueno : null, typeof dueno === "number" ? null : dueno.visitante, cifrar(nombre, ctxNegocio(dueno)), datos.rubro.trim().slice(0, 80), datos.modo],
  });
  return Number(r.rows[0]!.id);
}

export async function listarNegocios(dueno: Dueno): Promise<ResumenNegocio[]> {
  const db = await getDb();
  const c = condDueno(dueno, "n.");
  const r = await db.execute({
    sql: `SELECT n.id, n.nombre_enc, n.rubro, n.modo, n.creado_en,
            (SELECT COUNT(*) FROM motor_estudios e WHERE e.negocio_id = n.id) AS estudios,
            (SELECT e.estado FROM motor_estudios e WHERE e.negocio_id = n.id ORDER BY e.version DESC LIMIT 1) AS ultimo_estado,
            (SELECT COUNT(DISTINCT r.periodo) FROM motor_reales r WHERE r.negocio_id = n.id AND r.metrica = 'ventas') AS meses
          FROM motor_negocios n WHERE ${c.sql} ORDER BY n.id DESC`,
    args: [c.arg],
  });
  return r.rows.map((f) => ({
    id: Number(f.id),
    nombre: descifrar(String(f.nombre_enc), ctxNegocio(dueno)),
    rubro: String(f.rubro),
    modo: f.modo as Negocio["modo"],
    creadoEn: String(f.creado_en),
    estudios: Number(f.estudios),
    ultimoEstado: (f.ultimo_estado as EstadoEvidencia | null) ?? null,
    mesesReales: Number(f.meses),
  }));
}

export async function obtenerNegocio(dueno: Dueno, id: number): Promise<Negocio | null> {
  const db = await getDb();
  const c = condDueno(dueno);
  const r = await db.execute({ sql: `SELECT id, nombre_enc, rubro, modo, creado_en FROM motor_negocios WHERE id = ? AND ${c.sql}`, args: [id, c.arg] });
  const f = r.rows[0];
  if (!f) return null;
  return { id: Number(f.id), nombre: descifrar(String(f.nombre_enc), ctxNegocio(dueno)), rubro: String(f.rubro), modo: f.modo as Negocio["modo"], creadoEn: String(f.creado_en) };
}

/** Borra el negocio y todo lo que cuelga de él (estudios, estimaciones y resultados reales). No se puede deshacer. */
export async function eliminarNegocio(dueno: Dueno, id: number): Promise<void> {
  const db = await getDb();
  const c = condDueno(dueno);
  await db.execute({ sql: `DELETE FROM motor_negocios WHERE id = ? AND ${c.sql}`, args: [id, c.arg] });
}

/* ---------- Resultados reales ---------- */

/** Último valor cargado de cada mes y métrica (las versiones anteriores se conservan pero no cuentan). */
export async function listarReales(negocioId: number): Promise<Real[]> {
  const db = await getDb();
  const r = await db.execute({
    sql: "SELECT DISTINCT ON (periodo, metrica) periodo, metrica, valor FROM motor_reales WHERE negocio_id = ? ORDER BY periodo, metrica, version DESC",
    args: [negocioId],
  });
  return r.rows.map((f) => ({ periodo: String(f.periodo), metrica: f.metrica as Real["metrica"], valor: Number(f.valor) }));
}

/** Guarda meses de resultados reales. Lo que no cambió respecto del último valor no se vuelve a guardar. Devuelve cuántos datos nuevos entraron. */
export async function guardarReales(dueno: Dueno, negocioId: number, registros: RegistroMes[], origen: "manual" | "csv"): Promise<number> {
  if (!(await obtenerNegocio(dueno, negocioId))) throw new ErrorMotor("No encontré ese negocio.");
  const actuales = new Map((await listarReales(negocioId)).map((r) => [`${r.metrica}|${r.periodo}`, r.valor]));
  const nuevos: { periodo: string; metrica: string; valor: number }[] = [];
  for (const reg of registros) {
    for (const m of METRICAS_REALES) {
      const v = reg[m];
      if (v === undefined) continue;
      if (actuales.get(`${m}|${reg.periodo}`) === v) continue;
      nuevos.push({ periodo: reg.periodo, metrica: m, valor: v });
    }
  }
  if (!nuevos.length) return 0;
  const db = await getDb();
  await db.execute({
    sql: `INSERT INTO motor_reales (negocio_id, periodo, metrica, valor, version, origen)
          SELECT ?, j.periodo, j.metrica, j.valor,
                 COALESCE((SELECT MAX(r.version) FROM motor_reales r WHERE r.negocio_id = ? AND r.periodo = j.periodo AND r.metrica = j.metrica), 0) + 1, ?
          FROM jsonb_to_recordset(?::jsonb) AS j(periodo text, metrica text, valor double precision)`,
    args: [negocioId, negocioId, origen, JSON.stringify(nuevos)],
  });
  return nuevos.length;
}

/* ---------- Aprendizaje ---------- */

export type PanoramaAprendizaje = {
  comparaciones: Comparacion[];
  /** Estimaciones hechas con el mes ya empezado: no cuentan como predicción. */
  descartadas: number;
  resumenes: ResumenError[];
  factor: FactorSugerido | null;
  lectura: string[];
  historial: HistorialParaEvidencia;
  mesesReales: number;
};

async function listarPredicciones(negocioId: number): Promise<Prediccion[]> {
  const db = await getDb();
  const r = await db.execute({
    sql: `SELECT p.metrica, p.periodo, p.bajo, p.central, p.alto, e.version, e.creado_en
          FROM motor_predicciones p JOIN motor_estudios e ON e.id = p.estudio_id WHERE e.negocio_id = ?`,
    args: [negocioId],
  });
  return r.rows.map((f) => ({
    estudioVersion: Number(f.version),
    creadoMs: aMs(f.creado_en),
    metrica: f.metrica as Prediccion["metrica"],
    periodo: String(f.periodo),
    bajo: Number(f.bajo),
    central: Number(f.central),
    alto: Number(f.alto),
  }));
}

export async function aprendizajeDe(negocioId: number): Promise<PanoramaAprendizaje> {
  const [preds, reales] = await Promise.all([listarPredicciones(negocioId), listarReales(negocioId)]);
  const { comparaciones, descartadas } = comparar(preds, reales);
  const resumenes = resumir(comparaciones);
  return {
    comparaciones,
    descartadas,
    resumenes,
    factor: sugerirFactor(resumenes),
    lectura: lecturaDelHistorial(resumenes),
    historial: historialParaEvidencia(resumenes),
    mesesReales: new Set(reales.filter((r) => r.metrica === "ventas").map((r) => r.periodo)).size,
  };
}

/* ---------- Estudios ---------- */

export type FilaEstudio = { version: number; tipo: TipoEstudio; estado: EstadoEvidencia; creadoEn: string };
export type EstudioCompleto = FilaEstudio & { algoritmo: string; supuestos: SupuestosEstudio; resultado: ResultadoEstudio };

export async function listarEstudios(negocioId: number): Promise<FilaEstudio[]> {
  const db = await getDb();
  const r = await db.execute({ sql: "SELECT version, tipo, estado, creado_en FROM motor_estudios WHERE negocio_id = ? ORDER BY version DESC", args: [negocioId] });
  return r.rows.map((f) => ({ version: Number(f.version), tipo: f.tipo as TipoEstudio, estado: f.estado as EstadoEvidencia, creadoEn: String(f.creado_en) }));
}

/**
 * Calcula y guarda un estudio NUEVO (versión siguiente). Nunca modifica uno anterior. Guarda además lo que estimó mes a mes,
 * para poder compararlo con lo real cuando se cargue.
 */
export async function guardarEstudio(dueno: Dueno, negocioId: number, supuestos: SupuestosEstudio): Promise<number> {
  if (!(await obtenerNegocio(dueno, negocioId))) throw new ErrorMotor("No encontré ese negocio.");
  const db = await getDb();
  const previo = (await db.execute({ sql: "SELECT COALESCE(MAX(version), 0) AS v FROM motor_estudios WHERE negocio_id = ?", args: [negocioId] })).rows[0];
  const version = Number(previo?.v ?? 0) + 1;
  if (version > MAX_ESTUDIOS) throw new ErrorMotor(`Este negocio llegó al máximo de ${MAX_ESTUDIOS} estudios.`);

  const { historial } = await aprendizajeDe(negocioId);
  const resultado = calcularEstudio(supuestos, historial);
  const predicciones = prediccionesDe(resultado);
  try {
    await db.batch([
      {
        sql: "INSERT INTO motor_estudios (negocio_id, version, tipo, estado, algoritmo, supuestos_enc, resultado_enc) VALUES (?, ?, ?, ?, ?, ?, ?)",
        args: [negocioId, version, supuestos.tipo, resultado.evidencia.estado, resultado.algoritmo, cifrar(JSON.stringify(supuestos), ctxEstudio(negocioId, version, "supuestos")), cifrar(JSON.stringify(resultado), ctxEstudio(negocioId, version, "resultado"))],
      },
      {
        sql: `INSERT INTO motor_predicciones (estudio_id, metrica, periodo, bajo, central, alto)
              SELECT e.id, j.metrica, j.periodo, j.bajo, j.central, j.alto
              FROM motor_estudios e, jsonb_to_recordset(?::jsonb) AS j(metrica text, periodo text, bajo double precision, central double precision, alto double precision)
              WHERE e.negocio_id = ? AND e.version = ?`,
        args: [JSON.stringify(predicciones), negocioId, version],
      },
    ]);
  } catch (e) {
    if ((e as { code?: string }).code === "23505") throw new ErrorMotor("Se guardó otro estudio al mismo tiempo. Intenta de nuevo.");
    throw e;
  }
  return version;
}

export async function obtenerEstudio(negocioId: number, version: number): Promise<EstudioCompleto | null> {
  const db = await getDb();
  const r = await db.execute({ sql: "SELECT version, tipo, estado, algoritmo, supuestos_enc, resultado_enc, creado_en FROM motor_estudios WHERE negocio_id = ? AND version = ?", args: [negocioId, version] });
  const f = r.rows[0];
  if (!f) return null;
  return {
    version: Number(f.version),
    tipo: f.tipo as TipoEstudio,
    estado: f.estado as EstadoEvidencia,
    algoritmo: String(f.algoritmo),
    creadoEn: String(f.creado_en),
    supuestos: JSON.parse(descifrar(String(f.supuestos_enc), ctxEstudio(negocioId, version, "supuestos"))) as SupuestosEstudio,
    resultado: JSON.parse(descifrar(String(f.resultado_enc), ctxEstudio(negocioId, version, "resultado"))) as ResultadoEstudio,
  };
}

/** Todo lo que el motor guarda de un negocio, para descargarlo (derecho de acceso y portabilidad). */
export async function exportarNegocio(dueno: Dueno, negocioId: number) {
  const negocio = await obtenerNegocio(dueno, negocioId);
  if (!negocio) return null;
  const versiones = await listarEstudios(negocioId);
  const estudios = (await Promise.all(versiones.map((v) => obtenerEstudio(negocioId, v.version)))).filter((e): e is EstudioCompleto => e !== null);
  const [reales, aprendizaje] = await Promise.all([listarReales(negocioId), aprendizajeDe(negocioId)]);
  return {
    generadoEn: new Date().toISOString(),
    negocio,
    estudios: estudios.map((e) => ({ version: e.version, tipo: e.tipo, estado: e.estado, algoritmo: e.algoritmo, creadoEn: e.creadoEn, supuestos: e.supuestos, resultado: e.resultado })),
    resultadosReales: reales,
    comparacionEstimadoVsReal: { comparaciones: aprendizaje.comparaciones, resumen: aprendizaje.resumenes },
  };
}
