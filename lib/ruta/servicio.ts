import { cifrar, descifrar } from "../crypto";
import { getDb } from "../db";
import { resolverPlantilla } from "../descubrimiento/resolver";
import type { Plantilla } from "../oportunidades/plantillas";
import { armarRuta, ETAPAS, type Etapa, type EstadoGuardado, type Tarea, type TipoProyecto } from "./etapas";

/** Proyectos, tareas y cálculos de «Mi espacio». Todo lo que la persona escribe se guarda cifrado y atado a su cuenta. */
export class ErrorRuta extends Error {}

const MAX_PROYECTOS = 20;
const MAX_TAREAS_PROPIAS = 60;
const MAX_CALCULOS = 100;
const ctxProyecto = (uid: number) => `inv:proyecto:${uid}`;
const ctxTarea = (pid: number, campo: "titulo" | "nota") => `inv:tarea:${pid}:${campo}`;
const ctxCalculo = (uid: number, campo: "titulo" | "datos") => `inv:calculo:${uid}:${campo}`;
const esTipo = (x: unknown): x is TipoProyecto => x === "negocio" || x === "importacion" || x === "exportacion";

export type Proyecto = { id: number; nombre: string; tipo: TipoProyecto; oportunidad: string | null; creadoEn: string };

export async function crearProyecto(uid: number, d: { nombre: string; tipo: string; oportunidad?: string | null }): Promise<number> {
  const nombre = d.nombre.trim();
  if (nombre.length < 2 || nombre.length > 80) throw new ErrorRuta("El nombre del proyecto debe tener entre 2 y 80 caracteres.");
  if (!esTipo(d.tipo)) throw new ErrorRuta("Elige qué tipo de proyecto es.");
  const db = await getDb();
  const n = Number((await db.execute({ sql: "SELECT COUNT(*) AS n FROM inv_proyectos WHERE usuario_id = ?", args: [uid] })).rows[0]?.n ?? 0);
  if (n >= MAX_PROYECTOS) throw new ErrorRuta(`Llegaste al máximo de ${MAX_PROYECTOS} proyectos. Elimina alguno para crear otro.`);
  const r = await db.execute({
    sql: "INSERT INTO inv_proyectos (usuario_id, nombre_enc, tipo, oportunidad) VALUES (?, ?, ?, ?) RETURNING id",
    args: [uid, cifrar(nombre, ctxProyecto(uid)), d.tipo, d.oportunidad && /^[a-z0-9-]{1,60}$/.test(d.oportunidad) ? d.oportunidad : null],
  });
  return Number(r.rows[0]!.id);
}

const aProyecto = (uid: number, f: Record<string, unknown>): Proyecto => ({
  id: Number(f.id),
  nombre: descifrar(String(f.nombre_enc), ctxProyecto(uid)),
  tipo: f.tipo as TipoProyecto,
  oportunidad: f.oportunidad ? String(f.oportunidad) : null,
  creadoEn: String(f.creado_en),
});

export async function listarProyectos(uid: number): Promise<Proyecto[]> {
  const db = await getDb();
  const r = await db.execute({ sql: "SELECT id, nombre_enc, tipo, oportunidad, creado_en FROM inv_proyectos WHERE usuario_id = ? ORDER BY id DESC", args: [uid] });
  return r.rows.map((f) => aProyecto(uid, f));
}

export async function obtenerProyecto(uid: number, id: number): Promise<Proyecto | null> {
  const db = await getDb();
  const r = await db.execute({ sql: "SELECT id, nombre_enc, tipo, oportunidad, creado_en FROM inv_proyectos WHERE id = ? AND usuario_id = ?", args: [id, uid] });
  return r.rows[0] ? aProyecto(uid, r.rows[0]) : null;
}

export async function eliminarProyecto(uid: number, id: number): Promise<void> {
  const db = await getDb();
  await db.execute({ sql: "DELETE FROM inv_proyectos WHERE id = ? AND usuario_id = ?", args: [id, uid] });
}

async function guardadoDe(pid: number): Promise<EstadoGuardado[]> {
  const db = await getDb();
  const r = await db.execute({ sql: "SELECT clave, etapa, titulo_enc, hecha_en, nota_enc FROM inv_tareas WHERE proyecto_id = ?", args: [pid] });
  return r.rows.map((f) => ({
    clave: String(f.clave),
    etapa: f.etapa as Etapa,
    titulo: f.titulo_enc ? descifrar(String(f.titulo_enc), ctxTarea(pid, "titulo")) : null,
    hechaEn: f.hecha_en ? String(f.hecha_en) : null,
    nota: f.nota_enc ? descifrar(String(f.nota_enc), ctxTarea(pid, "nota")) : null,
  }));
}

export async function tareasDe(p: Proyecto, plantilla?: Plantilla | null): Promise<Tarea[]> {
  const resuelta = plantilla !== undefined ? plantilla : p.oportunidad ? await resolverPlantilla(p.oportunidad) : null;
  return armarRuta(p.tipo, p.oportunidad, await guardadoDe(p.id), resuelta);
}

async function propio(uid: number, pid: number): Promise<Proyecto> {
  const p = await obtenerProyecto(uid, pid);
  if (!p) throw new ErrorRuta("No encontré ese proyecto.");
  return p;
}

/** Marca o desmarca una tarea de la lista (base, de la oportunidad o propia). */
export async function marcarTarea(uid: number, pid: number, clave: string, hecha: boolean): Promise<void> {
  const p = await propio(uid, pid);
  const t = (await tareasDe(p)).find((x) => x.clave === clave);
  if (!t) throw new ErrorRuta("Esa tarea no existe en este proyecto.");
  const db = await getDb();
  await db.execute({
    sql: `INSERT INTO inv_tareas (proyecto_id, clave, etapa, hecha_en) VALUES (?, ?, ?, ${hecha ? "ahora()" : "NULL"})
          ON CONFLICT (proyecto_id, clave) DO UPDATE SET hecha_en = ${hecha ? "ahora()" : "NULL"}`,
    args: [pid, clave, t.etapa],
  });
}

export async function guardarNota(uid: number, pid: number, clave: string, nota: string): Promise<void> {
  const p = await propio(uid, pid);
  const t = (await tareasDe(p)).find((x) => x.clave === clave);
  if (!t) throw new ErrorRuta("Esa tarea no existe en este proyecto.");
  const texto = nota.trim().slice(0, 600);
  const db = await getDb();
  await db.execute({
    sql: `INSERT INTO inv_tareas (proyecto_id, clave, etapa, nota_enc) VALUES (?, ?, ?, ?)
          ON CONFLICT (proyecto_id, clave) DO UPDATE SET nota_enc = EXCLUDED.nota_enc`,
    args: [pid, clave, t.etapa, texto ? cifrar(texto, ctxTarea(pid, "nota")) : null],
  });
}

export async function agregarTareaPropia(uid: number, pid: number, etapa: string, titulo: string): Promise<void> {
  await propio(uid, pid);
  const t = titulo.trim();
  if (t.length < 2 || t.length > 140) throw new ErrorRuta("Escribe la tarea (entre 2 y 140 caracteres).");
  if (!(ETAPAS as readonly string[]).includes(etapa)) throw new ErrorRuta("Elige una etapa.");
  const db = await getDb();
  const n = Number((await db.execute({ sql: "SELECT COUNT(*) AS n FROM inv_tareas WHERE proyecto_id = ? AND clave LIKE 'x:%'", args: [pid] })).rows[0]?.n ?? 0);
  if (n >= MAX_TAREAS_PROPIAS) throw new ErrorRuta(`Llegaste al máximo de ${MAX_TAREAS_PROPIAS} tareas propias.`);
  const clave = `x:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  await db.execute({ sql: "INSERT INTO inv_tareas (proyecto_id, clave, etapa, titulo_enc) VALUES (?, ?, ?, ?)", args: [pid, clave, etapa, cifrar(t, ctxTarea(pid, "titulo"))] });
}

export async function quitarTareaPropia(uid: number, pid: number, clave: string): Promise<void> {
  await propio(uid, pid);
  if (!clave.startsWith("x:")) throw new ErrorRuta("Solo puedes quitar tareas que agregaste tú.");
  const db = await getDb();
  await db.execute({ sql: "DELETE FROM inv_tareas WHERE proyecto_id = ? AND clave = ?", args: [pid, clave] });
}

/* ---------- Cálculos guardados ---------- */

export type CalculoGuardado = { id: number; tipo: "importacion" | "exportacion"; titulo: string; proyectoId: number | null; datos: Record<string, string>; creadoEn: string };

export async function guardarCalculo(uid: number, d: { tipo: "importacion" | "exportacion"; titulo: string; proyectoId: number | null; datos: Record<string, string> }): Promise<number> {
  const titulo = d.titulo.trim().slice(0, 80);
  if (titulo.length < 2) throw new ErrorRuta("Ponle un nombre al cálculo (al menos 2 letras).");
  const db = await getDb();
  const n = Number((await db.execute({ sql: "SELECT COUNT(*) AS n FROM inv_calculos WHERE usuario_id = ?", args: [uid] })).rows[0]?.n ?? 0);
  if (n >= MAX_CALCULOS) throw new ErrorRuta(`Llegaste al máximo de ${MAX_CALCULOS} cálculos guardados. Elimina alguno.`);
  if (d.proyectoId !== null) await propio(uid, d.proyectoId);
  const r = await db.execute({
    sql: "INSERT INTO inv_calculos (usuario_id, proyecto_id, tipo, titulo_enc, datos_enc) VALUES (?, ?, ?, ?, ?) RETURNING id",
    args: [uid, d.proyectoId, d.tipo, cifrar(titulo, ctxCalculo(uid, "titulo")), cifrar(JSON.stringify(d.datos), ctxCalculo(uid, "datos"))],
  });
  return Number(r.rows[0]!.id);
}

const aCalculo = (uid: number, f: Record<string, unknown>): CalculoGuardado => ({
  id: Number(f.id),
  tipo: f.tipo as CalculoGuardado["tipo"],
  titulo: descifrar(String(f.titulo_enc), ctxCalculo(uid, "titulo")),
  proyectoId: f.proyecto_id === null || f.proyecto_id === undefined ? null : Number(f.proyecto_id),
  datos: JSON.parse(descifrar(String(f.datos_enc), ctxCalculo(uid, "datos"))) as Record<string, string>,
  creadoEn: String(f.creado_en),
});

export async function listarCalculos(uid: number): Promise<CalculoGuardado[]> {
  const db = await getDb();
  const r = await db.execute({ sql: "SELECT id, tipo, titulo_enc, datos_enc, proyecto_id, creado_en FROM inv_calculos WHERE usuario_id = ? ORDER BY id DESC LIMIT 100", args: [uid] });
  return r.rows.map((f) => aCalculo(uid, f));
}

export async function obtenerCalculo(uid: number, id: number): Promise<CalculoGuardado | null> {
  const db = await getDb();
  const r = await db.execute({ sql: "SELECT id, tipo, titulo_enc, datos_enc, proyecto_id, creado_en FROM inv_calculos WHERE id = ? AND usuario_id = ?", args: [id, uid] });
  return r.rows[0] ? aCalculo(uid, r.rows[0]) : null;
}

export async function eliminarCalculo(uid: number, id: number): Promise<void> {
  const db = await getDb();
  await db.execute({ sql: "DELETE FROM inv_calculos WHERE id = ? AND usuario_id = ?", args: [id, uid] });
}
