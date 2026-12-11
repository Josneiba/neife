import { leerNumero } from "../inversion/simulador";
import { leerPeriodo } from "./periodos";
import { METRICAS_REALES, type MetricaReal } from "./tipos";

/**
 * Lee un CSV de resultados mensuales del negocio (pegado o subido). Todo o nada: si hay un error, no se guarda nada y se
 * muestra cada error con su línea, para corregirlo en el archivo y volver a cargarlo.
 */
export type RegistroMes = { periodo: string; ventas?: number; costos_variables?: number; costos_fijos?: number; unidades?: number };
export type LecturaCsv = { ok: true; registros: RegistroMes[]; avisos: string[] } | { ok: false; errores: string[] };

export const MAX_FILAS_CSV = 240;
export const MAX_BYTES_CSV = 200_000;

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
const clave = (s: string) => sinTildes(s).toLowerCase().trim().replace(/[\s-]+/g, "_");

const ALIAS: Record<string, "periodo" | MetricaReal> = {
  periodo: "periodo", mes: "periodo", fecha: "periodo",
  ventas: "ventas", ingresos: "ventas", venta: "ventas",
  costos_variables: "costos_variables", costo_variable: "costos_variables", costo_directo: "costos_variables", costos_directos: "costos_variables", costo_de_ventas: "costos_variables",
  costos_fijos: "costos_fijos", costo_fijo: "costos_fijos", gastos_fijos: "costos_fijos", gasto_fijo: "costos_fijos",
  unidades: "unidades", unidades_vendidas: "unidades", cantidad: "unidades",
};

function partir(linea: string, sep: string): string[] {
  const out: string[] = [];
  let actual = "";
  let comillas = false;
  for (const ch of linea) {
    if (ch === '"') comillas = !comillas;
    else if (ch === sep && !comillas) { out.push(actual); actual = ""; }
    else actual += ch;
  }
  out.push(actual);
  return out.map((x) => x.trim());
}

export function leerCsvResultados(texto: string): LecturaCsv {
  if (texto.length > MAX_BYTES_CSV) return { ok: false, errores: ["El archivo es muy grande (máximo 200 KB)."] };
  const lineas = texto.replace(/^﻿/, "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lineas.length < 2) return { ok: false, errores: ["Pega una fila de títulos y al menos un mes de datos."] };
  if (lineas.length - 1 > MAX_FILAS_CSV) return { ok: false, errores: [`Máximo ${MAX_FILAS_CSV} meses por carga.`] };

  const cab = lineas[0]!;
  const sep = [";", "\t", ","].map((c) => [c, cab.split(c).length] as const).sort((a, b) => b[1] - a[1])[0]![0];
  const titulos = partir(cab, sep).map((t) => ALIAS[clave(t)] ?? null);
  const iPeriodo = titulos.indexOf("periodo");
  const columnas = METRICAS_REALES.filter((m) => titulos.includes(m));
  const errores: string[] = [];
  if (iPeriodo < 0) errores.push("Falta la columna del mes. Ponle de título «periodo», «mes» o «fecha».");
  if (!columnas.length) errores.push("No encontré ninguna columna de datos. Usa títulos como: ventas, costos_variables, costos_fijos, unidades.");
  const desconocidas = partir(cab, sep).filter((t, i) => t && titulos[i] === null);
  const avisos = desconocidas.length ? [`Se ignoraron las columnas que no conozco: ${desconocidas.join(", ")}.`] : [];
  if (errores.length) return { ok: false, errores };

  const vistos = new Set<string>();
  const registros: RegistroMes[] = [];
  lineas.slice(1).forEach((linea, i) => {
    const n = i + 2;
    const celdas = partir(linea, sep);
    const periodo = leerPeriodo(celdas[iPeriodo]);
    if (!periodo) return void errores.push(`Línea ${n}: no entiendo el mes «${celdas[iPeriodo] ?? ""}». Usa 2026-03 o 03/2026.`);
    if (vistos.has(periodo)) return void errores.push(`Línea ${n}: el mes ${periodo} está repetido.`);
    vistos.add(periodo);
    const reg: RegistroMes = { periodo };
    for (const m of columnas) {
      const crudo = celdas[titulos.indexOf(m)] ?? "";
      if (crudo === "") continue; // celda vacía = dato que falta, no un cero
      const v = leerNumero(crudo);
      if (v === null || v < 0 || v > 1e12) errores.push(`Línea ${n}: «${crudo}» no es un valor válido para ${m}.`);
      else reg[m] = v;
    }
    if (METRICAS_REALES.every((m) => reg[m] === undefined)) avisos.push(`Línea ${n}: el mes ${periodo} no trae ningún dato y se omitió.`);
    else registros.push(reg);
  });
  if (errores.length) return { ok: false, errores: errores.slice(0, 20) };
  if (!registros.length) return { ok: false, errores: ["No quedó ningún mes con datos."] };
  return { ok: true, registros, avisos };
}
