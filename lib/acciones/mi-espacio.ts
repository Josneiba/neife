"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requerirArea } from "../cuenta/areas";
import { permitir } from "../ratelimit";
import * as ruta from "../ruta/servicio";
import { leerExportacion, leerImportacion } from "../comercio/costos";
import { datosDeForm } from "../validators";

/** Acciones de «Mi espacio» (Inversión con cuenta). Cada una exige cuenta activa con el área de Inversión. */
const BASE = "/inversion/cuenta";
const aviso = (url: string, msg: string): never => redirect(`${url}${url.includes("?") ? "&" : "?"}error=${encodeURIComponent(msg)}`);
const idDe = (fd: FormData, k: string): number => {
  const n = Number(fd.get(k));
  return Number.isInteger(n) && n > 0 ? n : 0;
};
const texto = (fd: FormData, k: string): string => String(fd.get(k) ?? "");

async function usuarioConLimite(volverA: string) {
  const u = await requerirArea("inversion", volverA);
  if (!(await permitir(`miespacio:${u.id}`, 120, 600_000))) aviso(volverA, "Hiciste muchas acciones seguidas. Espera unos minutos y vuelve a intentar.");
  return u;
}

async function intentar<T>(volverA: string, f: () => Promise<T>): Promise<T> {
  try {
    return await f();
  } catch (e) {
    if (e instanceof ruta.ErrorRuta) return aviso(volverA, e.message);
    throw e;
  }
}

/* ---------- Ruta por etapas ---------- */

export async function crearProyectoAccion(fd: FormData): Promise<void> {
  const volver = `${BASE}/ruta/nueva`;
  const u = await usuarioConLimite(volver);
  const oportunidad = texto(fd, "oportunidad") || null;
  const id = await intentar(oportunidad ? `${volver}?oportunidad=${encodeURIComponent(oportunidad)}` : volver, () =>
    ruta.crearProyecto(u.id, { nombre: texto(fd, "nombre"), tipo: texto(fd, "tipo"), oportunidad }),
  );
  redirect(`${BASE}/ruta/${id}`);
}

export async function alternarTareaAccion(fd: FormData): Promise<void> {
  const pid = idDe(fd, "proyecto");
  const volver = `${BASE}/ruta/${pid}`;
  const u = await usuarioConLimite(volver);
  await intentar(volver, () => ruta.marcarTarea(u.id, pid, texto(fd, "clave"), texto(fd, "hecha") === "si"));
  revalidatePath(volver);
}

export async function guardarNotaAccion(fd: FormData): Promise<void> {
  const pid = idDe(fd, "proyecto");
  const volver = `${BASE}/ruta/${pid}`;
  const u = await usuarioConLimite(volver);
  await intentar(volver, () => ruta.guardarNota(u.id, pid, texto(fd, "clave"), texto(fd, "nota")));
  revalidatePath(volver);
}

export async function agregarTareaAccion(fd: FormData): Promise<void> {
  const pid = idDe(fd, "proyecto");
  const volver = `${BASE}/ruta/${pid}`;
  const u = await usuarioConLimite(volver);
  await intentar(volver, () => ruta.agregarTareaPropia(u.id, pid, texto(fd, "etapa"), texto(fd, "titulo")));
  revalidatePath(volver);
}

export async function quitarTareaAccion(fd: FormData): Promise<void> {
  const pid = idDe(fd, "proyecto");
  const volver = `${BASE}/ruta/${pid}`;
  const u = await usuarioConLimite(volver);
  await intentar(volver, () => ruta.quitarTareaPropia(u.id, pid, texto(fd, "clave")));
  revalidatePath(volver);
}

export async function eliminarProyectoAccion(fd: FormData): Promise<void> {
  const pid = idDe(fd, "proyecto");
  const volver = `${BASE}/ruta/${pid}`;
  const u = await usuarioConLimite(volver);
  if (texto(fd, "confirmo") !== "si") aviso(volver, "Marca la casilla para confirmar que quieres borrar el proyecto.");
  await ruta.eliminarProyecto(u.id, pid);
  redirect(`${BASE}/ruta`);
}

/* ---------- Calculadora ---------- */

export async function guardarCalculoAccion(fd: FormData): Promise<void> {
  const tipo = texto(fd, "tipo") === "exportacion" ? "exportacion" : "importacion";
  const volver = `${BASE}/importacion${tipo === "exportacion" ? "?tipo=exportacion" : ""}`;
  const u = await usuarioConLimite(volver);
  const datos = datosDeForm(fd);
  const lectura = tipo === "exportacion" ? leerExportacion(datos) : leerImportacion(datos);
  if (!lectura.ok) return aviso(volver, "Revisa los datos antes de guardar: " + lectura.errores[0]);
  const { titulo, proyecto, ...campos } = datos;
  const limpios: Record<string, string> = {};
  for (const [k, v] of Object.entries(campos)) if (typeof v === "string" && v.length <= 40 && !["tipo", "negocioId"].includes(k)) limpios[k] = v;
  const id = await intentar(volver, () => ruta.guardarCalculo(u.id, { tipo, titulo: titulo ?? "", proyectoId: Number(proyecto) > 0 ? Number(proyecto) : null, datos: limpios }));
  redirect(`${BASE}/importacion?guardado=${id}`);
}

export async function eliminarCalculoAccion(fd: FormData): Promise<void> {
  const u = await usuarioConLimite(`${BASE}/importacion`);
  await ruta.eliminarCalculo(u.id, idDe(fd, "id"));
  redirect(`${BASE}/importacion`);
}
