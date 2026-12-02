import { cleanCandles } from "./motor/candles";
import type { Candle } from "./motor/types";
import type { Mercado } from "./tipos";
import { TF_1D } from "./tipos";

const MAX_CARACTERES = 1_000_000;
const MAX_FILAS_HISTORIAL = 5_000;
const MAX_FILAS_EMPRESA = 100;

export type CalidadImportada = {
  velas: Candle[];
  invalidas: number;
  duplicadas: number;
  huecos: number;
  velasFaltantes: number;
};

export type FilaEmpresa = {
  periodo: string;
  moneda: string;
  ingresos?: number;
  resultadoOperativo?: number;
  resultadoNeto?: number;
  deudaTotal?: number;
  efectivo?: number;
  flujoCajaLibre?: number;
};

export type ResumenEmpresa = {
  actual: FilaEmpresa;
  periodoAnterior: FilaEmpresa | null;
  cambioIngresosPct: number | null;
  margenOperativoPct: number | null;
  margenNetoPct: number | null;
  margenFlujoCajaPct: number | null;
  deudaNeta: number | null;
};

function normalizar(valor: string): string {
  return valor.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function separador(linea: string): string {
  let comillas = false;
  const conteo = new Map<string, number>([[",", 0], [";", 0], ["\t", 0]]);
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i]!;
    if (c === '"') {
      if (comillas && linea[i + 1] === '"') i++;
      else comillas = !comillas;
    } else if (!comillas && conteo.has(c)) conteo.set(c, conteo.get(c)! + 1);
  }
  return [...conteo.entries()].sort((a, b) => b[1] - a[1])[0]![0];
}

function celdas(linea: string, delim: string): string[] {
  const out: string[] = [];
  let valor = "";
  let comillas = false;
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i]!;
    if (c === '"') {
      if (comillas && linea[i + 1] === '"') {
        valor += '"';
        i++;
      } else comillas = !comillas;
    } else if (c === delim && !comillas) {
      out.push(valor.trim());
      valor = "";
    } else valor += c;
  }
  out.push(valor.trim());
  return out;
}

function tabla(texto: string): { filas: string[][]; separador: string } {
  if (texto.length > MAX_CARACTERES) throw new Error("El archivo supera el límite local de 1 MB.");
  const lineas = texto.replace(/^\uFEFF/, "").split(/\r?\n/).filter((linea) => linea.trim());
  if (lineas.length < 2) throw new Error("Pega una tabla CSV con encabezados y al menos una fila.");
  const delim = separador(lineas[0]!);
  return { filas: lineas.map((linea) => celdas(linea, delim)), separador: delim };
}

function columna(encabezados: string[], nombres: string[]): number {
  const permitidos = new Set(nombres.map(normalizar));
  return encabezados.findIndex((h) => permitidos.has(normalizar(h)));
}

function fecha(valor: string): number {
  const s = valor.trim();
  const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(s);
  if (iso) {
    const t = Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    const d = new Date(t);
    if (d.getUTCFullYear() === Number(iso[1]) && d.getUTCMonth() === Number(iso[2]) - 1 && d.getUTCDate() === Number(iso[3])) return t;
    return NaN;
  }
  const dmy = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(s);
  if (dmy) {
    const t = Date.UTC(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
    const d = new Date(t);
    if (d.getUTCFullYear() === Number(dmy[3]) && d.getUTCMonth() === Number(dmy[2]) - 1 && d.getUTCDate() === Number(dmy[1])) return t;
    return NaN;
  }
  if (/^\d{10}$/.test(s)) return Number(s) * 1000;
  if (/^\d{13}$/.test(s)) return Number(s);
  return Date.parse(s);
}

function numero(valor: string, comaDecimal = false): number {
  let s = valor.trim().replace(/[\s$€£¥]/g, "");
  if (!s || /^(n\/?a|--|null)$/i.test(s)) return NaN;
  const negativo = /^\(.*\)$/.test(s);
  if (negativo) s = s.slice(1, -1);
  const sufijo = /([KMBT])$/i.exec(s)?.[1]?.toUpperCase();
  if (sufijo) s = s.slice(0, -1);
  if (s.includes(",") && s.includes(".")) {
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (s.includes(",")) {
    const despues = s.length - s.lastIndexOf(",") - 1;
    if (comaDecimal || despues !== 3) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (comaDecimal && s.includes(".")) {
    s = s.replace(/\./g, "");
  }
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)) return NaN;
  const n = Number(s) * (sufijo ? { K: 1e3, M: 1e6, B: 1e9, T: 1e12 }[sufijo]! : 1);
  return negativo ? -n : n;
}

export function leerHistorialCsv(texto: string, mercado: Mercado = "accion"): CalidadImportada {
  const { filas, separador: delim } = tabla(texto);
  const comaDecimal = delim === ";" || delim === "\t";
  if (filas.length - 1 > MAX_FILAS_HISTORIAL) throw new Error(`El historial supera el máximo de ${MAX_FILAS_HISTORIAL.toLocaleString("es-CL")} filas.`);
  const encabezados = filas[0]!;
  const indices = {
    fecha: columna(encabezados, ["date", "datetime", "timestamp", "fecha"]),
    apertura: columna(encabezados, ["open", "apertura"]),
    maximo: columna(encabezados, ["high", "max", "maximo", "maxima"]),
    minimo: columna(encabezados, ["low", "min", "minimo", "minima"]),
    cierre: columna(encabezados, ["close", "cierre"]),
    volumen: columna(encabezados, ["volume", "volumen"]),
  };
  if (Object.values(indices).slice(0, 5).some((i) => i < 0)) {
    throw new Error("Faltan columnas de fecha, apertura, máximo, mínimo o cierre.");
  }

  const velas: Candle[] = [];
  let filasInvalidas = 0;
  for (const fila of filas.slice(1)) {
    const t = fecha(fila[indices.fecha] ?? "");
    const o = numero(fila[indices.apertura] ?? "", comaDecimal);
    const h = numero(fila[indices.maximo] ?? "", comaDecimal);
    const l = numero(fila[indices.minimo] ?? "", comaDecimal);
    const c = numero(fila[indices.cierre] ?? "", comaDecimal);
    const v = indices.volumen < 0 ? 0 : numero(fila[indices.volumen] ?? "", comaDecimal);
    if (![t, o, h, l, c, v].every(Number.isFinite)) {
      filasInvalidas++;
      continue;
    }
    velas.push({ t, o, h, l, c, v });
  }
  const limpia = cleanCandles(velas, TF_1D, mercado === "cripto" ? "continuo" : "bursatil");
  return {
    velas: limpia.candles,
    invalidas: filasInvalidas + limpia.invalid,
    duplicadas: limpia.duplicates,
    huecos: limpia.gaps,
    velasFaltantes: limpia.missingBars,
  };
}

export function leerEmpresaCsv(texto: string): FilaEmpresa[] {
  const { filas, separador: delim } = tabla(texto);
  const comaDecimal = delim === ";" || delim === "\t";
  if (filas.length - 1 > MAX_FILAS_EMPRESA) throw new Error(`La tabla financiera supera el máximo de ${MAX_FILAS_EMPRESA} filas.`);
  const encabezados = filas[0]!;
  const indices = {
    periodo: columna(encabezados, ["period", "periodo", "fecha", "year", "anio"]),
    moneda: columna(encabezados, ["currency", "moneda"]),
    ingresos: columna(encabezados, ["revenue", "total revenue", "ingresos", "ventas"]),
    resultadoOperativo: columna(encabezados, ["operating income", "operatingincome", "resultado operativo", "resultado de explotacion"]),
    resultadoNeto: columna(encabezados, ["net income", "netincome", "resultado neto", "beneficio neto"]),
    deudaTotal: columna(encabezados, ["total debt", "totaldebt", "deuda total"]),
    efectivo: columna(encabezados, ["cash", "total cash", "efectivo", "caja"]),
    flujoCajaLibre: columna(encabezados, ["free cash flow", "freecashflow", "flujo de caja libre"]),
  };
  if (indices.periodo < 0) throw new Error("La tabla financiera necesita una columna «period» o «periodo».");
  if (![indices.ingresos, indices.resultadoOperativo, indices.resultadoNeto, indices.deudaTotal, indices.efectivo, indices.flujoCajaLibre].some((i) => i >= 0)) {
    throw new Error("No reconozco métricas financieras. Usa ingresos, resultado operativo/neto, deuda, efectivo o flujo de caja libre.");
  }

  const filasEmpresa: FilaEmpresa[] = [];
  for (const fila of filas.slice(1)) {
    const periodo = fila[indices.periodo]?.trim() ?? "";
    if (!periodo) continue;
    const registro: FilaEmpresa = { periodo, moneda: fila[indices.moneda]?.trim() || "No especificada" };
    for (const campo of ["ingresos", "resultadoOperativo", "resultadoNeto", "deudaTotal", "efectivo", "flujoCajaLibre"] as const) {
      const i = indices[campo];
      if (i < 0 || !fila[i]?.trim()) continue;
      const n = numero(fila[i]!, comaDecimal);
      if (Number.isFinite(n)) registro[campo] = n;
    }
    if (Object.keys(registro).some((k) => k !== "periodo" && k !== "moneda")) filasEmpresa.push(registro);
  }
  if (!filasEmpresa.length) throw new Error("No encontré filas con métricas numéricas válidas.");
  return filasEmpresa;
}

function ordenPeriodo(periodo: string): number {
  const anio = /^(\d{4})/.exec(periodo);
  if (anio) return Number(anio[1]);
  const t = Date.parse(periodo);
  return Number.isFinite(t) ? t : Number.NEGATIVE_INFINITY;
}

export function resumirEmpresa(filas: FilaEmpresa[]): ResumenEmpresa {
  if (!filas.length) throw new Error("No hay períodos financieros para analizar.");
  const ordenadas = filas.map((fila, i) => ({ fila, i })).sort((a, b) => {
    const diferencia = ordenPeriodo(a.fila.periodo) - ordenPeriodo(b.fila.periodo);
    return Number.isNaN(diferencia) || diferencia === 0 ? a.i - b.i : diferencia;
  }).map(({ fila }) => fila);
  const actual = ordenadas[ordenadas.length - 1]!;
  const periodoAnterior = [...ordenadas.slice(0, -1)].reverse().find((fila) => fila.ingresos !== undefined) ?? null;
  const cambioIngresosPct = actual.ingresos !== undefined && periodoAnterior?.ingresos !== undefined && periodoAnterior.ingresos !== 0
    ? ((actual.ingresos / periodoAnterior.ingresos) - 1) * 100
    : null;
  const margen = (valor: number | undefined) => valor !== undefined && actual.ingresos ? (valor / actual.ingresos) * 100 : null;
  return {
    actual,
    periodoAnterior,
    cambioIngresosPct,
    margenOperativoPct: margen(actual.resultadoOperativo),
    margenNetoPct: margen(actual.resultadoNeto),
    margenFlujoCajaPct: margen(actual.flujoCajaLibre),
    deudaNeta: actual.deudaTotal !== undefined && actual.efectivo !== undefined ? actual.deudaTotal - actual.efectivo : null,
  };
}
