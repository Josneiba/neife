/**
 * Motor de reglas de los libros. Es una función pura: recibe respuestas ya interpretadas y devuelve el resultado.
 * No usa inteligencia artificial, no consulta bases de datos y no guarda nada.
 */
import type { LibroAsistente, Respuestas, Resultado, Valor } from "../tipos";
import { esLibroAsistente, PREGUNTAS, preguntasActivas } from "../preguntas";
import { fuentesDe } from "../normas";
import { REVISION } from "../contenido";
import { hoyChile } from "../fechas";
import { Acum } from "./comun";
import { analizarLaboral } from "./laboral";
import { analizarArriendo } from "./arriendo";
import { analizarConsumidor } from "./consumidor";
import { analizarFamilia } from "./familia";
import { analizarDeudas } from "./deudas";

function fechaISOValida(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const timestamp = Date.parse(valor);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === valor;
}

/** Deja solo respuestas válidas de preguntas que corresponden. Sirve también para validar lo que llega al servidor. */
export function limpiarRespuestas(libro: LibroAsistente, bruto: unknown): Respuestas {
  const salida: Respuestas = {};
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return salida;
  const src = bruto as Record<string, unknown>;
  // Se revisa en orden, para que las preguntas condicionadas se evalúen con lo ya validado.
  for (const p of PREGUNTAS[libro]) {
    if (p.si && !p.si(salida)) continue;
    const v = src[p.id];
    let ok: Valor | undefined;
    if (v === null) ok = null;
    else if (p.tipo === "si_no" && typeof v === "boolean") ok = v;
    else if (p.tipo === "fecha" && typeof v === "string" && fechaISOValida(v)) ok = v;
    else if ((p.tipo === "monto" || p.tipo === "numero") && typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 5_000_000_000) ok = Math.round(v);
    else if (p.tipo === "opcion" && typeof v === "string") {
      const ops = typeof p.opciones === "function" ? p.opciones(salida) : (p.opciones ?? []);
      if (ops.some((o) => o.id === v)) ok = v;
    } else if (p.tipo === "multi" && Array.isArray(v)) {
      const ops = typeof p.opciones === "function" ? p.opciones(salida) : (p.opciones ?? []);
      const ids = new Set(ops.map((o) => o.id));
      ok = v.filter((x): x is string => typeof x === "string" && ids.has(x)).slice(0, 20);
    }
    if (ok !== undefined) {
      salida[p.id] = ok;
      if (p.tipo === "fecha" && src[`${p.id}_aprox`] === true) salida[`${p.id}_aprox`] = true;
    }
  }
  return salida;
}

export function analizar(libro: LibroAsistente, bruto: unknown, hoy: string = hoyChile()): Resultado {
  const r = limpiarRespuestas(libro, bruto);
  const a = new Acum();
  let situacion = "";
  switch (libro) {
    case "laboral": situacion = analizarLaboral(a, r, hoy); break;
    case "arriendo": situacion = analizarArriendo(a, r, hoy); break;
    case "consumidor": situacion = analizarConsumidor(a, r, hoy); break;
    case "familia": situacion = analizarFamilia(a, r, hoy); break;
    case "deudas": situacion = analizarDeudas(a, r, hoy); break;
  }
  const urgentePlazo = a.plazos.some((p) => p.tipo === "limite" && (p.tono === "urgente" || p.tono === "vencido"));
  const vencidos = a.plazos.filter((p) => p.tipo === "limite" && p.tono === "vencido");
  if (vencidos.length) a.al(`Hay ${vencidos.length === 1 ? "un plazo que puede haber vencido" : "plazos que pueden haber vencido"}: consulta de inmediato a la Corporación de Asistencia Judicial o a un abogado.`);
  if (!a.favor.length && !a.contra.length) a.al("Con lo que respondiste no hay suficiente información para orientarte con precisión. Empieza de nuevo y completa más respuestas.");

  return {
    libro,
    situacion: situacion || "Tu caso",
    resumen: a.resumen,
    favor: a.favor,
    contra: a.contra,
    acciones: a.acciones,
    plazos: a.plazos.sort((x, y) => x.restantes - y.restantes),
    alertas: a.alertas,
    pruebas: a.pruebas,
    documentos: a.docs,
    vias: viasOrdenadas(a.vias),
    escenarios: a.escenarios,
    calculo: a.calculo,
    fuentes: fuentesDe(a.normas),
    urgente: urgentePlazo || a.emergencia,
    emergencia: a.emergencia,
    generado: `${hoy}|${REVISION.fecha}`,
  };
}

function viasOrdenadas(ids: string[]): string[] {
  return ids;
}

export { esLibroAsistente, preguntasActivas };
