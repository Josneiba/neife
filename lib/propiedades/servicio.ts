import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { getDb, type Fila } from "../db";
import { cifrar, descifrar } from "../crypto";
import { sumarDias } from "../crm/fechas";
import {
  clp,
  comision,
  diasParaTermino,
  estadoVisible,
  periodoDe,
  periodosAGenerar,
  porVencer,
  venceDe,
  type EstadoMant,
  type EstadoPago,
  type RolProp,
  type TipoPropiedad,
} from "./calculo";

/**
 * Reglas y acceso a datos de Propiedades. Las operaciones expuestas a usuarios filtran por
 * identidad y rol; los helpers internos se invocan después de validar el acceso a la operación.
 */

export class ErrorProp extends Error {}

const n = (x: unknown) => Number(x ?? 0);
const s = (x: unknown) => String(x ?? "");
const CONTEXTO = {
  propiedad: "propiedad.nombre",
  direccion: "propiedad.direccion",
  comuna: "propiedad.comuna",
  propietario: "propiedad.propietario",
  arrendatario: "arriendo.arrendatario",
  emailArrendatario: "arriendo.email",
  mantencionTitulo: "propiedad.mantencion.titulo",
  mantencionDetalle: "propiedad.mantencion.detalle",
} as const;
const descifrarCampo = (valor: unknown, contexto: string) =>
  valor == null || valor === "" ? "" : descifrar(s(valor), contexto);

/* ---------- Roles ---------- */

export async function rolesDe(uid: number): Promise<RolProp[]> {
  const d = await getDb();
  const r = await d.execute({ sql: "SELECT rol FROM prop_cuentas WHERE usuario_id = ? ORDER BY rol", args: [uid] });
  return r.rows.map((f) => s(f.rol) as RolProp);
}

export async function activarRol(uid: number, rol: RolProp): Promise<void> {
  const d = await getDb();
  await d.execute({ sql: "INSERT INTO prop_cuentas (usuario_id, rol) VALUES (?, ?) ON CONFLICT DO NOTHING", args: [uid, rol] });
}

/* ---------- Propiedades ---------- */

export type Propiedad = {
  id: number;
  nombre: string;
  direccion: string;
  comuna: string;
  tipo: TipoPropiedad;
  rentaObjetivo: number;
  propietarioId: number;
  propietarioNombre: string;
  corredorId: number | null;
  corredorNombre: string;
  corredorEstado: "" | "pendiente" | "activo";
  comisionPct: number;
  arriendoId: number | null;
  arrendatario: string;
  renta: number;
  termino: string;
  vinculado: boolean;
};

const SELECT_PROP = `
  SELECT p.*, uc.nombre AS corredor_nombre, uo.nombre AS dueno_cuenta,
         a.id AS arriendo_id, a.arrendatario_nombre_enc, a.renta, a.termino, a.arrendatario_id
    FROM prop_propiedades p
    LEFT JOIN usuarios uc ON uc.id = p.corredor_id
    JOIN usuarios uo ON uo.id = p.propietario_id
    LEFT JOIN prop_arriendos a ON a.propiedad_id = p.id AND a.estado = 'vigente'`;

function aPropiedad(f: Fila): Propiedad {
  return {
    id: n(f.id),
    nombre: descifrarCampo(f.nombre_enc, CONTEXTO.propiedad),
    direccion: descifrarCampo(f.direccion_enc, CONTEXTO.direccion),
    comuna: descifrarCampo(f.comuna_enc, CONTEXTO.comuna),
    tipo: s(f.tipo) as TipoPropiedad,
    rentaObjetivo: n(f.renta_objetivo),
    propietarioId: n(f.propietario_id),
    propietarioNombre: descifrarCampo(f.propietario_nombre_enc, CONTEXTO.propietario) || s(f.dueno_cuenta),
    corredorId: f.corredor_id == null ? null : n(f.corredor_id),
    corredorNombre: s(f.corredor_nombre),
    corredorEstado: s(f.corredor_estado) as Propiedad["corredorEstado"],
    comisionPct: n(f.comision_pct),
    arriendoId: f.arriendo_id == null ? null : n(f.arriendo_id),
    arrendatario: descifrarCampo(f.arrendatario_nombre_enc, CONTEXTO.arrendatario),
    renta: n(f.renta),
    termino: s(f.termino),
    vinculado: f.arrendatario_id != null,
  };
}

/** Condición SQL de las propiedades que un rol puede gestionar. */
function alcanceGestor(uid: number, rol: RolProp): { donde: string; args: unknown[] } {
  if (rol === "corredor") return { donde: "(p.propietario_id = ? OR (p.corredor_id = ? AND p.corredor_estado = 'activo'))", args: [uid, uid] };
  return { donde: "p.propietario_id = ?", args: [uid] };
}

export async function listarPropiedades(uid: number, rol: RolProp): Promise<Propiedad[]> {
  if (rol === "arrendatario") return [];
  const d = await getDb();
  const { donde, args } = alcanceGestor(uid, rol);
  const r = await d.execute({ sql: `${SELECT_PROP} WHERE ${donde} AND p.archivada = 0 ORDER BY p.creado_en DESC, p.id DESC`, args });
  return r.rows.map(aPropiedad);
}

/** Propiedad que `uid` puede gestionar (propietario, o corredor con la asignación aceptada). */
export async function propiedadGestionable(uid: number, id: number): Promise<Propiedad> {
  const d = await getDb();
  const r = await d.execute({
    sql: `${SELECT_PROP} WHERE p.id = ? AND p.archivada = 0 AND (p.propietario_id = ? OR (p.corredor_id = ? AND p.corredor_estado = 'activo'))`,
    args: [id, uid, uid],
  });
  if (!r.rows[0]) throw new ErrorProp("No encontramos esa propiedad.");
  return aPropiedad(r.rows[0]);
}

export type DatosPropiedad = { nombre: string; direccion: string; comuna: string; tipo: TipoPropiedad; rentaObjetivo: number; propietarioNombre: string };

export async function crearPropiedad(uid: number, rol: RolProp, v: DatosPropiedad): Promise<number> {
  if (rol === "arrendatario") throw new ErrorProp("Solo propietarios y corredores pueden agregar propiedades.");
  const d = await getDb();
  const r = await d.execute({
    sql: `INSERT INTO prop_propiedades (propietario_id, propietario_nombre_enc, nombre_enc, direccion_enc, comuna_enc, tipo, renta_objetivo)
          VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id`,
    args: [
      uid,
      cifrar(rol === "corredor" ? v.propietarioNombre : "", CONTEXTO.propietario),
      cifrar(v.nombre, CONTEXTO.propiedad),
      cifrar(v.direccion, CONTEXTO.direccion),
      cifrar(v.comuna, CONTEXTO.comuna),
      v.tipo,
      v.rentaObjetivo,
    ],
  });
  return n(r.rows[0].id);
}

export async function archivarPropiedad(uid: number, id: number): Promise<void> {
  const d = await getDb();
  const r = await d.execute({ sql: "UPDATE prop_propiedades SET archivada = 1 WHERE id = ? AND propietario_id = ?", args: [id, uid] });
  if (!r.rowsAffected) throw new ErrorProp("Solo quien creó la propiedad puede archivarla.");
}

/* ---------- Corredor asignado ---------- */

export async function asignarCorredor(uid: number, propId: number, email: string, pct: number): Promise<void> {
  const d = await getDb();
  const dueno = await d.execute({ sql: "SELECT id FROM prop_propiedades WHERE id = ? AND propietario_id = ? AND archivada = 0", args: [propId, uid] });
  if (!dueno.rows[0]) throw new ErrorProp("Solo el propietario puede asignar un corredor.");
  const c = await d.execute({
    sql: `SELECT u.id FROM usuarios u JOIN prop_cuentas pc ON pc.usuario_id = u.id AND pc.rol = 'corredor'
           WHERE u.email = ? AND u.estado = 'activo'`,
    args: [email],
  });
  if (!c.rows[0]) throw new ErrorProp("No encontramos un corredor con ese correo. Debe haber creado su cuenta y elegido el rol «Corredor».");
  const corredorId = n(c.rows[0].id);
  if (corredorId === uid) throw new ErrorProp("Ese correo es el tuyo.");
  await d.execute({ sql: "UPDATE prop_propiedades SET corredor_id = ?, corredor_estado = 'pendiente', comision_pct = ? WHERE id = ?", args: [corredorId, pct, propId] });
}

export async function quitarCorredor(uid: number, propId: number): Promise<void> {
  const d = await getDb();
  const r = await d.execute({
    sql: "UPDATE prop_propiedades SET corredor_id = NULL, corredor_estado = '', comision_pct = 0 WHERE id = ? AND (propietario_id = ? OR corredor_id = ?)",
    args: [propId, uid, uid],
  });
  if (!r.rowsAffected) throw new ErrorProp("No pudimos quitar ese corredor.");
}

export async function responderCorredor(uid: number, propId: number, aceptar: boolean): Promise<void> {
  const d = await getDb();
  const sql = aceptar
    ? "UPDATE prop_propiedades SET corredor_estado = 'activo' WHERE id = ? AND corredor_id = ? AND corredor_estado = 'pendiente'"
    : "UPDATE prop_propiedades SET corredor_id = NULL, corredor_estado = '', comision_pct = 0 WHERE id = ? AND corredor_id = ? AND corredor_estado = 'pendiente'";
  const r = await d.execute({ sql, args: [propId, uid] });
  if (!r.rowsAffected) throw new ErrorProp("Esa solicitud ya no está disponible.");
}

export async function solicitudesCorredor(uid: number): Promise<{ id: number; nombre: string; direccion: string; dueno: string; pct: number }[]> {
  const d = await getDb();
  const r = await d.execute({
    sql: `SELECT p.id, p.nombre_enc, p.direccion_enc, p.propietario_nombre_enc, p.comision_pct, u.nombre AS dueno_cuenta
            FROM prop_propiedades p JOIN usuarios u ON u.id = p.propietario_id
           WHERE p.corredor_id = ? AND p.corredor_estado = 'pendiente' AND p.archivada = 0`,
    args: [uid],
  });
  return r.rows.map((f) => ({
    id: n(f.id),
    nombre: descifrarCampo(f.nombre_enc, CONTEXTO.propiedad),
    direccion: descifrarCampo(f.direccion_enc, CONTEXTO.direccion),
    dueno: descifrarCampo(f.propietario_nombre_enc, CONTEXTO.propietario) || s(f.dueno_cuenta),
    pct: n(f.comision_pct),
  }));
}

/* ---------- Arriendos ---------- */

export type DatosArriendo = { nombre: string; email: string; renta: number; diaPago: number; inicio: string; termino: string; garantia: number };

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

/** Crea el arriendo vigente y devuelve el código de invitación (solo se ve esta vez). */
export async function crearArriendo(uid: number, propId: number, v: DatosArriendo, hoy: string): Promise<string> {
  await propiedadGestionable(uid, propId);
  if (v.termino <= v.inicio) throw new ErrorProp("El término del contrato debe ser posterior al inicio.");
  const token = randomBytes(24).toString("hex");
  const d = await getDb();
  try {
    const r = await d.execute({
      sql: `INSERT INTO prop_arriendos (propiedad_id, arrendatario_nombre_enc, arrendatario_email_enc, renta, dia_pago, inicio, termino, garantia, token_hash, token_vence)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
      args: [
        propId,
        cifrar(v.nombre, CONTEXTO.arrendatario),
        cifrar(v.email, CONTEXTO.emailArrendatario),
        v.renta,
        v.diaPago,
        v.inicio,
        v.termino,
        v.garantia,
        hashToken(token),
        sumarDias(hoy, 30),
      ],
    });
    await asegurarPagosArriendo(n(r.rows[0].id), hoy);
  } catch (e) {
    if (e && typeof e === "object" && (e as { code?: string }).code === "23505") throw new ErrorProp("Esa propiedad ya tiene un arriendo vigente. Termínalo antes de crear otro.");
    throw e;
  }
  return token;
}

/** Nuevo código de invitación para un arrendatario que todavía no vinculó su cuenta. */
export async function nuevaInvitacion(uid: number, arriendoId: number, hoy: string): Promise<string> {
  const d = await getDb();
  const a = await d.execute({ sql: "SELECT propiedad_id, arrendatario_id FROM prop_arriendos WHERE id = ? AND estado = 'vigente'", args: [arriendoId] });
  if (!a.rows[0]) throw new ErrorProp("No encontramos ese arriendo.");
  await propiedadGestionable(uid, n(a.rows[0].propiedad_id));
  if (a.rows[0].arrendatario_id != null) throw new ErrorProp("Esa persona ya vinculó su cuenta.");
  const token = randomBytes(24).toString("hex");
  await d.execute({ sql: "UPDATE prop_arriendos SET token_hash = ?, token_vence = ? WHERE id = ?", args: [hashToken(token), sumarDias(hoy, 30), arriendoId] });
  return token;
}

export async function terminarArriendo(uid: number, arriendoId: number): Promise<number> {
  const d = await getDb();
  const a = await d.execute({ sql: "SELECT propiedad_id FROM prop_arriendos WHERE id = ? AND estado = 'vigente'", args: [arriendoId] });
  if (!a.rows[0]) throw new ErrorProp("No encontramos ese arriendo.");
  const propId = n(a.rows[0].propiedad_id);
  await propiedadGestionable(uid, propId);
  await d.execute({ sql: "UPDATE prop_arriendos SET estado = 'terminado', token_hash = '' WHERE id = ?", args: [arriendoId] });
  return propId;
}

export async function aceptarInvitacion(uid: number, token: string, hoy: string): Promise<void> {
  const d = await getDb();
  const r = await d.execute({
    sql: `SELECT a.id, a.arrendatario_id, a.token_vence, a.propiedad_id, a.arrendatario_email_enc,
                 p.propietario_id, p.corredor_id
            FROM prop_arriendos a JOIN prop_propiedades p ON p.id = a.propiedad_id
           WHERE a.token_hash = ? AND a.estado = 'vigente' AND a.token_hash <> ''`,
    args: [hashToken(token)],
  });
  const a = r.rows[0];
  if (!a || s(a.token_vence) < hoy) throw new ErrorProp("Este enlace ya no sirve. Pide uno nuevo a tu propietario o corredor.");
  if (a.arrendatario_id != null && n(a.arrendatario_id) !== uid) throw new ErrorProp("Este arriendo ya está vinculado a otra cuenta.");
  if (n(a.propietario_id) === uid || n(a.corredor_id) === uid) throw new ErrorProp("No puedes ser arrendatario de una propiedad que administras.");
  const cuenta = await d.execute({
    sql: "SELECT email, estado, email_verificado FROM usuarios WHERE id = ?",
    args: [uid],
  });
  const usuario = cuenta.rows[0];
  if (!usuario || s(usuario.estado) !== "activo" || n(usuario.email_verificado) !== 1) {
    throw new ErrorProp("Verifica tu correo y activa tu cuenta antes de vincular el arriendo.");
  }
  const emailInvitado = descifrarCampo(a.arrendatario_email_enc, CONTEXTO.emailArrendatario).trim().toLowerCase();
  if (emailInvitado && emailInvitado !== s(usuario.email).trim().toLowerCase()) {
    throw new ErrorProp("Esta invitación fue emitida para otro correo. Ingresa con el correo que indicó tu propietario o corredor.");
  }
  const reclamado = await d.execute({
    sql: `WITH reclamado AS (
            UPDATE prop_arriendos
               SET arrendatario_id = ?, token_hash = ''
             WHERE token_hash = ? AND token_hash <> '' AND estado = 'vigente' AND token_vence >= ?
               AND (arrendatario_id IS NULL OR arrendatario_id = ?)
               AND propiedad_id IN (
                 SELECT id FROM prop_propiedades WHERE propietario_id <> ? AND (corredor_id IS NULL OR corredor_id <> ?)
               )
            RETURNING arrendatario_id
          ), alta_rol AS (
            INSERT INTO prop_cuentas (usuario_id, rol)
            SELECT arrendatario_id, 'arrendatario' FROM reclamado
            ON CONFLICT DO NOTHING
          )
          SELECT arrendatario_id FROM reclamado`,
    args: [uid, hashToken(token), hoy, uid, uid, uid],
  });
  if (!reclamado.rows[0]) throw new ErrorProp("Este enlace ya no sirve. Pide uno nuevo a tu propietario o corredor.");
}

export type Arriendo = {
  id: number;
  propiedadId: number;
  propiedad: string;
  direccion: string;
  arrendatario: string;
  email: string;
  renta: number;
  diaPago: number;
  inicio: string;
  termino: string;
  garantia: number;
  vinculado: boolean;
  contacto: string;
};

function aArriendo(f: Fila): Arriendo {
  return {
    id: n(f.id),
    propiedadId: n(f.propiedad_id),
    propiedad: descifrarCampo(f.pnombre_enc, CONTEXTO.propiedad),
    direccion: descifrarCampo(f.direccion_enc, CONTEXTO.direccion),
    arrendatario: descifrarCampo(f.arrendatario_nombre_enc, CONTEXTO.arrendatario),
    email: descifrarCampo(f.arrendatario_email_enc, CONTEXTO.emailArrendatario),
    renta: n(f.renta),
    diaPago: n(f.dia_pago),
    inicio: s(f.inicio),
    termino: s(f.termino),
    garantia: n(f.garantia),
    vinculado: f.arrendatario_id != null,
    contacto: s(f.contacto),
  };
}

const SELECT_ARR = `
  SELECT a.*, p.nombre_enc AS pnombre_enc, p.direccion_enc,
         COALESCE(uc.nombre, uo.nombre) AS contacto
    FROM prop_arriendos a
    JOIN prop_propiedades p ON p.id = a.propiedad_id
    JOIN usuarios uo ON uo.id = p.propietario_id
    LEFT JOIN usuarios uc ON uc.id = p.corredor_id AND p.corredor_estado = 'activo'`;

export async function arriendoVigenteDePropiedad(uid: number, propId: number): Promise<Arriendo | null> {
  await propiedadGestionable(uid, propId);
  const d = await getDb();
  const r = await d.execute({ sql: `${SELECT_ARR} WHERE a.propiedad_id = ? AND a.estado = 'vigente'`, args: [propId] });
  return r.rows[0] ? aArriendo(r.rows[0]) : null;
}

export async function arriendosDelArrendatario(uid: number): Promise<Arriendo[]> {
  const d = await getDb();
  const r = await d.execute({ sql: `${SELECT_ARR} WHERE a.arrendatario_id = ? AND a.estado = 'vigente' AND p.archivada = 0 ORDER BY a.id DESC`, args: [uid] });
  return r.rows.map(aArriendo);
}

/* ---------- Pagos ---------- */

/** Crea los cobros mensuales que faltan de un arriendo (idempotente). */
export async function asegurarPagosArriendo(arriendoId: number, hoy: string): Promise<void> {
  const d = await getDb();
  const r = await d.execute({ sql: "SELECT renta, dia_pago, inicio, termino, creado_en FROM prop_arriendos WHERE id = ? AND estado = 'vigente'", args: [arriendoId] });
  const a = r.rows[0];
  if (!a) return;
  const periodos = periodosAGenerar(s(a.inicio), s(a.creado_en).slice(0, 10), s(a.termino), hoy);
  if (!periodos.length) return;
  await d.batch(
    periodos.map((p) => ({
      sql: "INSERT INTO prop_pagos (arriendo_id, periodo, monto, vence) VALUES (?, ?, ?, ?) ON CONFLICT (arriendo_id, periodo) DO NOTHING",
      args: [arriendoId, p, n(a.renta), venceDe(p, n(a.dia_pago))],
    })),
  );
}

/** Antes de leer pagos: genera los del mes para todos los arriendos vigentes que el usuario ve. */
export async function asegurarPagosVisibles(uid: number, rol: RolProp, hoy: string): Promise<void> {
  const d = await getDb();
  const r =
    rol === "arrendatario"
      ? await d.execute({ sql: "SELECT id FROM prop_arriendos WHERE arrendatario_id = ? AND estado = 'vigente'", args: [uid] })
      : await d.execute({
          sql: `SELECT a.id FROM prop_arriendos a JOIN prop_propiedades p ON p.id = a.propiedad_id
                 WHERE a.estado = 'vigente' AND p.archivada = 0 AND ${alcanceGestor(uid, rol).donde}`,
          args: alcanceGestor(uid, rol).args,
        });
  for (const f of r.rows) await asegurarPagosArriendo(n(f.id), hoy);
}

export type Pago = {
  id: number;
  periodo: string;
  monto: number;
  vence: string;
  estado: EstadoPago;
  visible: ReturnType<typeof estadoVisible>;
  propiedad: string;
  propiedadId: number;
  arrendatario: string;
  informadoEn: string;
  pagadoEn: string;
};

function aPago(f: Fila, hoy: string): Pago {
  const estado = s(f.estado) as EstadoPago;
  return {
    id: n(f.id),
    periodo: s(f.periodo),
    monto: n(f.monto),
    vence: s(f.vence),
    estado,
    visible: estadoVisible(estado, s(f.vence), hoy),
    propiedad: descifrarCampo(f.pnombre_enc, CONTEXTO.propiedad),
    propiedadId: n(f.propiedad_id),
    arrendatario: descifrarCampo(f.arrendatario_nombre_enc, CONTEXTO.arrendatario),
    informadoEn: s(f.informado_en),
    pagadoEn: s(f.pagado_en),
  };
}

const SELECT_PAGO = `
  SELECT g.*, a.arrendatario_nombre_enc, a.propiedad_id, p.nombre_enc AS pnombre_enc
    FROM prop_pagos g
    JOIN prop_arriendos a ON a.id = g.arriendo_id
    JOIN prop_propiedades p ON p.id = a.propiedad_id`;

export async function listarPagos(uid: number, rol: RolProp, hoy: string, limite = 60): Promise<Pago[]> {
  await asegurarPagosVisibles(uid, rol, hoy);
  const d = await getDb();
  const r =
    rol === "arrendatario"
      ? await d.execute({ sql: `${SELECT_PAGO} WHERE a.arrendatario_id = ? AND p.archivada = 0 ORDER BY g.periodo DESC, g.id DESC LIMIT ?`, args: [uid, limite] })
      : await d.execute({
          sql: `${SELECT_PAGO} WHERE p.archivada = 0 AND ${alcanceGestor(uid, rol).donde} ORDER BY g.periodo DESC, p.id LIMIT ?`,
          args: [...alcanceGestor(uid, rol).args, limite],
        });
  return r.rows.map((f) => aPago(f, hoy));
}

/** El arrendatario avisa que ya pagó; el propietario o corredor lo confirma. */
export async function informarPago(uid: number, pagoId: number): Promise<void> {
  const d = await getDb();
  const r = await d.execute({
    sql: `UPDATE prop_pagos SET estado = 'informado', informado_en = ahora()
           WHERE id = ? AND estado = 'pendiente'
             AND arriendo_id IN (SELECT id FROM prop_arriendos WHERE arrendatario_id = ? AND estado = 'vigente')`,
    args: [pagoId, uid],
  });
  if (!r.rowsAffected) throw new ErrorProp("No pudimos registrar ese aviso de pago.");
}

export async function confirmarPago(uid: number, pagoId: number): Promise<void> {
  const d = await getDb();
  const r = await d.execute({
    sql: `UPDATE prop_pagos SET estado = 'pagado', pagado_en = ahora()
           WHERE id = ? AND estado <> 'pagado'
             AND arriendo_id IN (SELECT a.id FROM prop_arriendos a JOIN prop_propiedades p ON p.id = a.propiedad_id
                                  WHERE p.propietario_id = ? OR (p.corredor_id = ? AND p.corredor_estado = 'activo'))`,
    args: [pagoId, uid, uid],
  });
  if (!r.rowsAffected) throw new ErrorProp("No pudimos confirmar ese pago.");
}

export async function deshacerPago(uid: number, pagoId: number): Promise<void> {
  const d = await getDb();
  const r = await d.execute({
    sql: `UPDATE prop_pagos SET estado = 'pendiente', pagado_en = '', informado_en = ''
           WHERE id = ? AND estado <> 'pendiente'
             AND arriendo_id IN (SELECT a.id FROM prop_arriendos a JOIN prop_propiedades p ON p.id = a.propiedad_id
                                  WHERE p.propietario_id = ? OR (p.corredor_id = ? AND p.corredor_estado = 'activo'))`,
    args: [pagoId, uid, uid],
  });
  if (!r.rowsAffected) throw new ErrorProp("No pudimos deshacer ese pago.");
}

/* ---------- Mantenciones ---------- */

export type Mantencion = {
  id: number;
  propiedadId: number;
  propiedad: string;
  titulo: string;
  detalle: string;
  urgencia: "normal" | "urgente";
  estado: EstadoMant;
  costo: number | null;
  creadoEn: string;
  resueltaEn: string;
  reporta: string;
};

function aMantencion(f: Fila): Mantencion {
  return {
    id: n(f.id),
    propiedadId: n(f.propiedad_id),
    propiedad: descifrarCampo(f.pnombre_enc, CONTEXTO.propiedad),
    titulo: descifrarCampo(f.titulo_enc, CONTEXTO.mantencionTitulo),
    detalle: descifrarCampo(f.detalle_enc, CONTEXTO.mantencionDetalle),
    urgencia: s(f.urgencia) as Mantencion["urgencia"],
    estado: s(f.estado) as EstadoMant,
    costo: f.costo == null ? null : n(f.costo),
    creadoEn: s(f.creado_en),
    resueltaEn: s(f.resuelta_en),
    reporta: s(f.reporta),
  };
}

const SELECT_MANT = `
  SELECT m.*, p.nombre_enc AS pnombre_enc, u.nombre AS reporta
    FROM prop_mantenciones m
    JOIN prop_propiedades p ON p.id = m.propiedad_id
    LEFT JOIN usuarios u ON u.id = m.reportada_por`;

export async function listarMantenciones(uid: number, rol: RolProp): Promise<Mantencion[]> {
  const d = await getDb();
  const orden = "ORDER BY (m.estado = 'resuelta'), (m.urgencia = 'urgente') DESC, m.creado_en DESC, m.id DESC LIMIT 100";
  const r =
    rol === "arrendatario"
      ? await d.execute({
          sql: `${SELECT_MANT} WHERE p.archivada = 0 AND m.propiedad_id IN (SELECT propiedad_id FROM prop_arriendos WHERE arrendatario_id = ? AND estado = 'vigente') ${orden}`,
          args: [uid],
        })
      : await d.execute({ sql: `${SELECT_MANT} WHERE p.archivada = 0 AND ${alcanceGestor(uid, rol).donde} ${orden}`, args: alcanceGestor(uid, rol).args });
  return r.rows.map(aMantencion);
}

/** Propiedades donde `uid` puede reportar una mantención (gestor o arrendatario vigente). */
export async function propiedadesParaMantencion(uid: number, rol: RolProp): Promise<{ id: number; nombre: string }[]> {
  const d = await getDb();
  const r =
    rol === "arrendatario"
      ? await d.execute({
          sql: `SELECT p.id, p.nombre_enc FROM prop_propiedades p JOIN prop_arriendos a ON a.propiedad_id = p.id AND a.estado = 'vigente'
                 WHERE a.arrendatario_id = ? AND p.archivada = 0 ORDER BY p.id`,
          args: [uid],
        })
      : await d.execute({ sql: `SELECT p.id, p.nombre_enc FROM prop_propiedades p WHERE p.archivada = 0 AND ${alcanceGestor(uid, rol).donde} ORDER BY p.id`, args: alcanceGestor(uid, rol).args });
  return r.rows.map((f) => ({ id: n(f.id), nombre: descifrarCampo(f.nombre_enc, CONTEXTO.propiedad) }));
}

export async function crearMantencion(uid: number, rol: RolProp, v: { propiedadId: number; titulo: string; detalle: string; urgencia: "normal" | "urgente" }): Promise<void> {
  const permitidas = await propiedadesParaMantencion(uid, rol);
  if (!permitidas.some((p) => p.id === v.propiedadId)) throw new ErrorProp("No puedes reportar una mantención en esa propiedad.");
  const d = await getDb();
  await d.execute({
    sql: "INSERT INTO prop_mantenciones (propiedad_id, reportada_por, titulo_enc, detalle_enc, urgencia) VALUES (?, ?, ?, ?, ?)",
    args: [v.propiedadId, uid, cifrar(v.titulo, CONTEXTO.mantencionTitulo), cifrar(v.detalle, CONTEXTO.mantencionDetalle), v.urgencia],
  });
}

export async function cambiarEstadoMantencion(uid: number, id: number, estado: EstadoMant, costo: number | null): Promise<void> {
  const d = await getDb();
  const r = await d.execute({
    sql: `UPDATE prop_mantenciones SET estado = ?, costo = COALESCE(?, costo),
                 resuelta_en = CASE WHEN ? = 'resuelta' THEN ahora() ELSE '' END
           WHERE id = ? AND propiedad_id IN (SELECT id FROM prop_propiedades WHERE propietario_id = ? OR (corredor_id = ? AND corredor_estado = 'activo'))`,
    args: [estado, costo, estado, id, uid, uid],
  });
  if (!r.rowsAffected) throw new ErrorProp("No pudimos actualizar esa mantención.");
}

/* ---------- Indicadores clave ---------- */

export type Indicador = {
  clave: string;
  nombre: string;
  icono: "inicio" | "check" | "informe" | "alerta" | "documento" | "reloj" | "maletin" | "tarea";
  real: number;
  meta: number;
  /** Para montos: se muestran estos textos en lugar de real/meta. */
  textoReal?: string;
  textoMeta?: string;
  /** Sin barra de avance (datos que no tienen meta, como «próximo pago»). */
  sinMeta?: boolean;
  href: string;
  ancha?: boolean;
};

export type Pendientes = {
  porConfirmar: number;
  atrasados: number;
  mantencionesAbiertas: number;
  contratosPorVencer: number;
  solicitudesCorredor: number;
};

export type Resumen = {
  periodo: string;
  indicadores: Indicador[];
  pendientes: Pendientes;
  propiedades: number;
};


export async function resumen(uid: number, rol: RolProp, hoy: string): Promise<Resumen> {
  await asegurarPagosVisibles(uid, rol, hoy);
  const periodo = periodoDe(hoy);
  const d = await getDb();

  if (rol === "arrendatario") {
    const pagos = await listarPagos(uid, rol, hoy, 36);
    const arriendos = await arriendosDelArrendatario(uid);
    const aVencer = pagos.filter((p) => p.vence <= hoy || p.periodo === periodo);
    const alDia = aVencer.filter((p) => p.visible !== "atrasado").length;
    const proximo = pagos.filter((p) => p.estado !== "pagado").sort((a, b) => a.vence.localeCompare(b.vence))[0];
    const mant = (await listarMantenciones(uid, rol)).filter((m) => m.estado !== "resuelta").length;
    const dias = arriendos.length ? Math.min(...arriendos.map((a) => diasParaTermino(a.termino, hoy))) : 0;
    return {
      periodo,
      propiedades: arriendos.length,
      pendientes: { porConfirmar: 0, atrasados: pagos.filter((p) => p.visible === "atrasado").length, mantencionesAbiertas: mant, contratosPorVencer: arriendos.filter((a) => porVencer(a.termino, hoy)).length, solicitudesCorredor: 0 },
      indicadores: [
        { clave: "proximo", nombre: proximo ? `Próximo pago · vence ${proximo.vence.split("-").reverse().join("-")}` : "Próximo pago", icono: "documento", real: proximo ? proximo.monto : 0, meta: 0, textoReal: proximo ? clp(proximo.monto) : "Al día", sinMeta: true, href: "/propiedades/panel/pagos", ancha: true },
        { clave: "al_dia", nombre: "Pagos al día", icono: "check", real: alDia, meta: aVencer.length, href: "/propiedades/panel/pagos" },
        { clave: "mantenciones", nombre: "Mantenciones abiertas", icono: "tarea", real: mant, meta: 0, sinMeta: true, href: "/propiedades/panel/mantenciones" },
        { clave: "termino", nombre: "Días para el término del contrato", icono: "reloj", real: Math.max(dias, 0), meta: 0, sinMeta: true, href: "/propiedades/panel" },
      ],
    };
  }

  const { donde, args } = alcanceGestor(uid, rol);
  const props = await d.execute({
    sql: `SELECT p.id, p.comision_pct, p.corredor_id, p.corredor_estado, p.propietario_id,
                 a.id AS arriendo_id, a.termino
            FROM prop_propiedades p LEFT JOIN prop_arriendos a ON a.propiedad_id = p.id AND a.estado = 'vigente'
           WHERE p.archivada = 0 AND ${donde}`,
    args,
  });
  const total = props.rows.length;
  const arrendadas = props.rows.filter((f) => f.arriendo_id != null).length;
  const porVencerN = props.rows.filter((f) => f.arriendo_id != null && porVencer(s(f.termino), hoy)).length;

  const pagos = await d.execute({
    sql: `SELECT g.estado, g.monto, g.vence, p.comision_pct, p.corredor_estado, p.corredor_id
            FROM prop_pagos g JOIN prop_arriendos a ON a.id = g.arriendo_id JOIN prop_propiedades p ON p.id = a.propiedad_id
           WHERE g.periodo = ? AND p.archivada = 0 AND ${donde}`,
    args: [periodo, ...args],
  });
  const delMes = pagos.rows;
  const pagados = delMes.filter((f) => s(f.estado) === "pagado");
  const cobrado = pagados.reduce((t, f) => t + n(f.monto), 0);
  const esperado = delMes.reduce((t, f) => t + n(f.monto), 0);

  const atras = await d.execute({
    sql: `SELECT COUNT(*) AS n FROM prop_pagos g JOIN prop_arriendos a ON a.id = g.arriendo_id JOIN prop_propiedades p ON p.id = a.propiedad_id
           WHERE g.estado <> 'pagado' AND g.vence < ? AND p.archivada = 0 AND ${donde}`,
    args: [hoy, ...args],
  });
  const porConf = await d.execute({
    sql: `SELECT COUNT(*) AS n FROM prop_pagos g JOIN prop_arriendos a ON a.id = g.arriendo_id JOIN prop_propiedades p ON p.id = a.propiedad_id
           WHERE g.estado = 'informado' AND p.archivada = 0 AND ${donde}`,
    args,
  });
  const mants = await listarMantenciones(uid, rol);
  const abiertas = mants.filter((m) => m.estado !== "resuelta").length;
  const solicitudes = rol === "corredor" ? (await solicitudesCorredor(uid)).length : 0;

  const indicadores: Indicador[] = [
    { clave: "ocupacion", nombre: "Propiedades arrendadas", icono: "inicio", real: arrendadas, meta: total, href: "/propiedades/panel/propiedades" },
    { clave: "al_dia", nombre: "Pagos del mes recibidos", icono: "check", real: pagados.length, meta: delMes.length, href: "/propiedades/panel/pagos" },
    { clave: "cobrado", nombre: "Renta cobrada del mes", icono: "informe", real: cobrado, meta: esperado, textoReal: clp(cobrado), textoMeta: clp(esperado), href: "/propiedades/panel/pagos", ancha: true },
    { clave: "mantenciones", nombre: "Mantenciones resueltas", icono: "tarea", real: mants.length - abiertas, meta: mants.length, href: "/propiedades/panel/mantenciones" },
    { clave: "vigentes", nombre: "Contratos sin vencer pronto", icono: "documento", real: arrendadas - porVencerN, meta: arrendadas, href: "/propiedades/panel/propiedades" },
  ];
  if (rol === "corredor") {
    const mias = (f: Fila) => n(f.corredor_id) === uid && s(f.corredor_estado) === "activo";
    const com = (filas: Fila[]) => filas.filter(mias).reduce((t, f) => t + comision(n(f.monto), n(f.comision_pct)), 0);
    indicadores.splice(3, 0, {
      clave: "comision",
      nombre: "Comisión del mes",
      icono: "maletin",
      real: com(pagados),
      meta: com(delMes),
      textoReal: clp(com(pagados)),
      textoMeta: clp(com(delMes)),
      href: "/propiedades/panel/pagos",
      ancha: true,
    });
  }
  return {
    periodo,
    propiedades: total,
    indicadores,
    pendientes: { porConfirmar: n(porConf.rows[0]?.n), atrasados: n(atras.rows[0]?.n), mantencionesAbiertas: abiertas, contratosPorVencer: porVencerN, solicitudesCorredor: solicitudes },
  };
}
