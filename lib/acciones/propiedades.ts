"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requerirUsuario } from "../guards";
import { datosDeForm } from "../validators";
import { hoyLocal } from "../crm/fechas";
import { esRolProp } from "../propiedades/calculo";
import { COOKIE_ROL, contextoProp } from "../propiedades/sesion";
import {
  esquemaArriendo,
  esquemaCorredor,
  esquemaEstadoMantencion,
  esquemaMantencion,
  esquemaPropiedad,
  primerError,
} from "../propiedades/validadores";
import * as prop from "../propiedades/servicio";

/** Acciones de Propiedades: validan, llaman al servicio (que revisa permisos) y vuelven a la pantalla. */

const BASE = "/propiedades/panel";
const refrescar = () => revalidatePath(BASE, "layout");

function volverCon(ruta: string, clave: "error" | "ok", mensaje: string): never {
  const sep = ruta.includes("?") ? "&" : "?";
  redirect(`${ruta}${sep}${clave}=${encodeURIComponent(mensaje)}`);
}

/** Corre la acción; los errores de reglas de negocio vuelven a la pantalla como aviso. */
async function conAviso(ruta: string, fn: () => Promise<string | void>): Promise<never> {
  let destino = ruta;
  try {
    const r = await fn();
    if (typeof r === "string") destino = r;
  } catch (e) {
    if (e instanceof prop.ErrorProp) volverCon(ruta, "error", e.message);
    throw e;
  }
  refrescar();
  redirect(destino);
}

const entero = (v: unknown) => {
  const x = Number(v);
  return Number.isInteger(x) && x > 0 ? x : 0;
};

/* ---------- Rol ---------- */

export async function elegirRolAccion(fd: FormData): Promise<void> {
  const { u, roles } = await contextoProp({ permitirSinRol: true });
  const rol = String(fd.get("rol") ?? "");
  if (!esRolProp(rol)) volverCon(`${BASE}/rol`, "error", "Elige cómo vas a usar Propiedades.");
  // Ser arrendatario depende de una invitación: no se activa a mano.
  if (rol === "arrendatario" && !roles.includes("arrendatario")) {
    volverCon(`${BASE}/rol`, "error", "Para entrar como arrendatario necesitas el enlace que te envía tu propietario o corredor.");
  }
  if (rol !== "arrendatario") await prop.activarRol(u.id, rol);
  (await cookies()).set(COOKIE_ROL, rol, { httpOnly: true, sameSite: "lax", path: "/propiedades", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 180 });
  refrescar();
  redirect(BASE);
}

/* ---------- Propiedades ---------- */

export async function crearPropiedadAccion(fd: FormData): Promise<void> {
  const { u, rol } = await contextoProp();
  const v = esquemaPropiedad.safeParse(datosDeForm(fd));
  if (!v.success) volverCon(`${BASE}/propiedades/nueva`, "error", primerError(v.error));
  await conAviso(`${BASE}/propiedades/nueva`, async () => {
    const id = await prop.crearPropiedad(u.id, rol, {
      nombre: v.data.nombre,
      direccion: v.data.direccion,
      comuna: v.data.comuna,
      tipo: v.data.tipo,
      rentaObjetivo: v.data.renta_objetivo,
      propietarioNombre: v.data.propietario_nombre,
    });
    return `${BASE}/propiedades/${id}?ok=${encodeURIComponent("Propiedad agregada. Ahora puedes registrar su arriendo.")}`;
  });
}

export async function archivarPropiedadAccion(fd: FormData): Promise<void> {
  const { u } = await contextoProp();
  const id = entero(fd.get("id"));
  await conAviso(`${BASE}/propiedades/${id}`, async () => {
    await prop.archivarPropiedad(u.id, id);
    return `${BASE}/propiedades`;
  });
}

export async function asignarCorredorAccion(fd: FormData): Promise<void> {
  const { u } = await contextoProp();
  const id = entero(fd.get("id"));
  const ruta = `${BASE}/propiedades/${id}`;
  const v = esquemaCorredor.safeParse(datosDeForm(fd));
  if (!v.success) volverCon(ruta, "error", primerError(v.error));
  await conAviso(ruta, async () => {
    await prop.asignarCorredor(u.id, id, v.data.email, v.data.comision);
    return `${ruta}?ok=${encodeURIComponent("Enviamos la solicitud. El corredor debe aceptarla para administrar la propiedad.")}`;
  });
}

export async function quitarCorredorAccion(fd: FormData): Promise<void> {
  const { u } = await contextoProp();
  const id = entero(fd.get("id"));
  await conAviso(`${BASE}/propiedades/${id}`, () => prop.quitarCorredor(u.id, id));
}

export async function responderCorredorAccion(fd: FormData): Promise<void> {
  const { u } = await contextoProp();
  const id = entero(fd.get("id"));
  await conAviso(BASE, () => prop.responderCorredor(u.id, id, fd.get("respuesta") === "aceptar"));
}

/* ---------- Arriendos ---------- */

export async function crearArriendoAccion(fd: FormData): Promise<void> {
  const { u } = await contextoProp();
  const id = entero(fd.get("id"));
  const ruta = `${BASE}/propiedades/${id}`;
  const v = esquemaArriendo.safeParse(datosDeForm(fd));
  if (!v.success) volverCon(ruta, "error", primerError(v.error));
  await conAviso(ruta, async () => {
    const token = await prop.crearArriendo(
      u.id,
      id,
      { nombre: v.data.nombre, email: v.data.email, renta: v.data.renta, diaPago: v.data.dia_pago, inicio: v.data.inicio, termino: v.data.termino, garantia: v.data.garantia },
      hoyLocal(),
    );
    return `${ruta}?invitacion=${token}`;
  });
}

export async function nuevaInvitacionAccion(fd: FormData): Promise<void> {
  const { u } = await contextoProp();
  const id = entero(fd.get("id"));
  const propId = entero(fd.get("propiedad"));
  const ruta = `${BASE}/propiedades/${propId}`;
  await conAviso(ruta, async () => `${ruta}?invitacion=${await prop.nuevaInvitacion(u.id, id, hoyLocal())}`);
}

export async function terminarArriendoAccion(fd: FormData): Promise<void> {
  const { u } = await contextoProp();
  const id = entero(fd.get("id"));
  const propId = entero(fd.get("propiedad"));
  await conAviso(`${BASE}/propiedades/${propId}`, async () => {
    await prop.terminarArriendo(u.id, id);
    return `${BASE}/propiedades/${propId}?ok=${encodeURIComponent("Arriendo terminado.")}`;
  });
}

export async function aceptarInvitacionAccion(fd: FormData): Promise<void> {
  const u = await requerirUsuario(BASE);
  const token = String(fd.get("token") ?? "");
  if (!/^[a-f0-9]{48}$/.test(token)) redirect("/propiedades");
  try {
    await prop.aceptarInvitacion(u.id, token, hoyLocal());
  } catch (e) {
    if (e instanceof prop.ErrorProp) volverCon(`/propiedades/invitacion/${token}`, "error", e.message);
    throw e;
  }
  (await cookies()).set(COOKIE_ROL, "arrendatario", { httpOnly: true, sameSite: "lax", path: "/propiedades", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 180 });
  refrescar();
  redirect(BASE);
}

/* ---------- Pagos ---------- */

export async function informarPagoAccion(fd: FormData): Promise<void> {
  const { u } = await contextoProp();
  await conAviso(`${BASE}/pagos`, () => prop.informarPago(u.id, entero(fd.get("id"))));
}
export async function confirmarPagoAccion(fd: FormData): Promise<void> {
  const { u } = await contextoProp();
  await conAviso(`${BASE}/pagos`, () => prop.confirmarPago(u.id, entero(fd.get("id"))));
}
export async function deshacerPagoAccion(fd: FormData): Promise<void> {
  const { u } = await contextoProp();
  await conAviso(`${BASE}/pagos`, () => prop.deshacerPago(u.id, entero(fd.get("id"))));
}

/* ---------- Mantenciones ---------- */

export async function crearMantencionAccion(fd: FormData): Promise<void> {
  const { u, rol } = await contextoProp();
  const ruta = `${BASE}/mantenciones`;
  const v = esquemaMantencion.safeParse(datosDeForm(fd));
  if (!v.success) volverCon(ruta, "error", primerError(v.error));
  await conAviso(ruta, async () => {
    await prop.crearMantencion(u.id, rol, { propiedadId: v.data.propiedad, titulo: v.data.titulo, detalle: v.data.detalle, urgencia: v.data.urgencia });
    return `${ruta}?ok=${encodeURIComponent("Mantención reportada.")}`;
  });
}

export async function cambiarEstadoMantencionAccion(fd: FormData): Promise<void> {
  const { u } = await contextoProp();
  const ruta = `${BASE}/mantenciones`;
  const v = esquemaEstadoMantencion.safeParse(datosDeForm(fd));
  if (!v.success) volverCon(ruta, "error", "Revisa el estado y el costo.");
  await conAviso(ruta, () => prop.cambiarEstadoMantencion(u.id, v.data.id, v.data.estado, v.data.costo));
}
