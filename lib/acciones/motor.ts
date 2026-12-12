"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { asegurarDueno, claveDueno } from "../motor/dueno";
import { leerSupuestos } from "../motor/entrada";
import { MAX_BYTES_CSV, leerCsvResultados, type RegistroMes } from "../motor/importacion";
import { leerPeriodo } from "../motor/periodos";
import { leerEntradaRapida } from "../motor/rapido";
import * as motor from "../motor/servicio";
import { leerNumero } from "../inversion/simulador";
import { permitir } from "../ratelimit";
import { datosDeForm } from "../validators";

/**
 * Acciones del motor de negocios. Los formularios usan useActionState: si algo está mal, la acción devuelve los errores
 * Y los valores escritos, para que la persona no pierda lo que ingresó. Si sale bien, redirige o devuelve un aviso.
 */
export type EstadoForm = { errores: string[]; valores: Record<string, string>; ok?: string };
const vacio: EstadoForm = { errores: [], valores: {} };

const BASE = "/inversion/motor";
const idDe = (fd: FormData): number => {
  const n = Number(fd.get("negocioId"));
  return Number.isInteger(n) && n > 0 ? n : 0;
};

/** Frena el abuso (60 acciones cada 10 minutos por persona). */
async function dentroDelLimite(dueno: motor.Dueno): Promise<boolean> {
  return permitir(`motor:${claveDueno(dueno)}`, 60, 600_000);
}
const DEMASIADAS = "Hiciste muchas acciones seguidas. Espera unos minutos y vuelve a intentar.";

export async function crearNegocioAccion(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const u = await asegurarDueno();
  if (u === null) return { errores: [DEMASIADAS], valores: datosDeForm(fd) };
  const valores = datosDeForm(fd);
  if (!(await dentroDelLimite(u))) return { errores: [DEMASIADAS], valores };
  const modo = valores.modo === "existente" ? "existente" : "nuevo";
  let id: number;
  try {
    id = await motor.crearNegocio(u, { nombre: valores.nombre ?? "", rubro: valores.rubro ?? "", modo });
  } catch (e) {
    if (e instanceof motor.ErrorMotor) return { errores: [e.message], valores };
    throw e;
  }
  revalidatePath(BASE);
  redirect(`${BASE}/${id}`);
}

export async function guardarEstudioAccion(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const negocioId = idDe(fd);
  const u = await asegurarDueno();
  if (u === null) return { errores: [DEMASIADAS], valores: datosDeForm(fd) };
  const valores = datosDeForm(fd);
  if (!(await dentroDelLimite(u))) return { errores: [DEMASIADAS], valores };
  const lectura = leerSupuestos(valores);
  if (!lectura.ok) return { errores: lectura.errores, valores };
  let version: number;
  try {
    version = await motor.guardarEstudio(u, negocioId, lectura.supuestos);
  } catch (e) {
    if (e instanceof motor.ErrorMotor) return { errores: [e.message], valores };
    throw e;
  }
  revalidatePath(`${BASE}/${negocioId}`);
  redirect(`${BASE}/${negocioId}/estudio/${version}`);
}

/**
 * Guarda una estimación rápida como negocio + primer estudio, en un solo paso. Los números se vuelven a validar y a
 * calcular aquí, en el servidor: lo que calculó el navegador es solo una vista previa.
 */
export async function guardarRapidoAccion(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const u = await asegurarDueno();
  if (u === null) return { errores: [DEMASIADAS], valores: datosDeForm(fd) };
  const valores = datosDeForm(fd);
  if (!(await dentroDelLimite(u))) return { errores: [DEMASIADAS], valores };
  const lectura = leerEntradaRapida(valores);
  if (!lectura.ok) return { errores: lectura.errores, valores };
  const primero = (valores.ofreces ?? "").split(",").map((x) => x.trim()).find(Boolean);
  const nombre = (valores.nombre ?? "").trim().slice(0, 80) || (primero ? `Negocio de ${primero}`.slice(0, 80) : "Mi negocio");
  let negocioId: number | null = null;
  let version: number;
  try {
    negocioId = await motor.crearNegocio(u, { nombre, rubro: lectura.referencia?.rubro ?? "", modo: lectura.supuestos.tipo === "existente" ? "existente" : "nuevo" });
    version = await motor.guardarEstudio(u, negocioId, lectura.supuestos);
  } catch (e) {
    if (negocioId !== null) {
      try {
        await motor.eliminarNegocio(u, negocioId);
      } catch (errorLimpieza) {
        throw new AggregateError([e, errorLimpieza], "No se pudo guardar el estudio ni limpiar el negocio incompleto.", { cause: e });
      }
    }
    if (e instanceof motor.ErrorMotor) return { errores: [e.message], valores };
    throw e;
  }
  revalidatePath(BASE);
  redirect(`${BASE}/${negocioId}/estudio/${version}`);
}

export async function guardarRealesManualAccion(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const negocioId = idDe(fd);
  const u = await asegurarDueno();
  if (u === null) return { errores: [DEMASIADAS], valores: datosDeForm(fd) };
  const valores = datosDeForm(fd);
  if (!(await dentroDelLimite(u))) return { errores: [DEMASIADAS], valores };
  const periodo = leerPeriodo(valores.periodo ?? "");
  const errores: string[] = [];
  if (!periodo) errores.push("Indica el mes (por ejemplo 2027-03 o 03/2027).");
  const reg: RegistroMes = { periodo: periodo ?? "" };
  for (const [campo, nombre] of [["ventas", "las ventas"], ["costos_variables", "los costos variables"], ["costos_fijos", "los costos fijos"], ["unidades", "las unidades"]] as const) {
    const crudo = (valores[campo] ?? "").trim();
    if (crudo === "") continue; // vacío = dato que falta, no un cero
    const n = leerNumero(crudo);
    if (n === null || n < 0 || n > 1e12) errores.push(`El valor de ${nombre} no es válido.`);
    else reg[campo] = n;
  }
  if (periodo && reg.ventas === undefined && reg.costos_variables === undefined && reg.costos_fijos === undefined && reg.unidades === undefined) errores.push("Ingresa al menos un dato del mes.");
  if (errores.length) return { errores, valores };
  try {
    const n = await motor.guardarReales(u, negocioId, [reg], "manual");
    revalidatePath(`${BASE}/${negocioId}`);
    return { ...vacio, ok: n ? `Guardé ${n} ${n === 1 ? "dato" : "datos"} de ${reg.periodo}.` : `Esos datos de ${reg.periodo} ya estaban guardados: no cambió nada.` };
  } catch (e) {
    if (e instanceof motor.ErrorMotor) return { errores: [e.message], valores };
    throw e;
  }
}

export async function importarCsvAccion(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const negocioId = idDe(fd);
  const u = await asegurarDueno();
  if (u === null) return { errores: [DEMASIADAS], valores: datosDeForm(fd) };
  const valores = datosDeForm(fd);
  if (!(await dentroDelLimite(u))) return { errores: [DEMASIADAS], valores };
  let texto = (valores.csv ?? "").trim();
  const archivo = fd.get("archivo");
  if (archivo instanceof File && archivo.size > 0) {
    if (archivo.size > MAX_BYTES_CSV) return { errores: ["El archivo es muy grande (máximo 200 KB)."], valores };
    texto = (await archivo.text()).trim();
  }
  if (!texto) return { errores: ["Pega los datos o elige un archivo CSV."], valores };
  const lectura = leerCsvResultados(texto);
  if (!lectura.ok) return { errores: lectura.errores, valores: { csv: valores.csv ?? "" } };
  try {
    const n = await motor.guardarReales(u, negocioId, lectura.registros, "csv");
    revalidatePath(`${BASE}/${negocioId}`);
    const resumen = n ? `Guardé ${n} ${n === 1 ? "dato" : "datos"} de ${lectura.registros.length} ${lectura.registros.length === 1 ? "mes" : "meses"}.` : "Esos datos ya estaban guardados: no cambió nada.";
    return { errores: [], valores: {}, ok: [resumen, ...lectura.avisos].join(" ") };
  } catch (e) {
    if (e instanceof motor.ErrorMotor) return { errores: [e.message], valores };
    throw e;
  }
}

/** Borra el negocio y todo lo suyo. Pide marcar la casilla de confirmación. */
export async function eliminarNegocioAccion(fd: FormData): Promise<void> {
  const negocioId = idDe(fd);
  const u = await asegurarDueno();
  if (u === null) redirect(BASE);
  if (fd.get("confirmo") !== "si") redirect(`${BASE}/${negocioId}?error=${encodeURIComponent("Marca la casilla para confirmar que quieres borrar este negocio.")}#datos`);
  await motor.eliminarNegocio(u, negocioId);
  revalidatePath(BASE);
  redirect(BASE);
}
