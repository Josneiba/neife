import { z } from "zod";
import comunasJson from "../../../data/propiedades/comunas.json";
import parametrosJson from "../../../data/propiedades/parametros.json";
import indicadoresJson from "../../../data/propiedades/indicadores.json";
import citasJson from "../../../data/propiedades/citas.json";
import type { Cita, Parametro } from "./tipos";
import { slug } from "./texto";

/** Fecha ISO o la palabra «pendiente» (se muestra como «por confirmar»). */
const fechaODePendiente = z.string().regex(/^(\d{4}-\d{2}-\d{2}|pendiente)$/);

const esquemaParametro = z.object({
  valor: z.union([z.number(), z.array(z.array(z.number())), z.null()]),
  unidad: z.string().min(1),
  etiqueta: z.string().min(1),
  fuente: z.string().min(5),
  vigente_desde: fechaODePendiente,
  verificado_en: fechaODePendiente,
  confianza: z.enum(["alta", "media", "baja"]),
});
const esquemaParametros = z.object({ version: z.number(), parametros: z.record(z.string(), esquemaParametro) });

export const PARAMETROS = esquemaParametros.parse(parametrosJson).parametros as Record<string, Parametro>;

export function parametro(clave: string): Parametro {
  const p = PARAMETROS[clave];
  if (!p) throw new Error(`Falta el parámetro «${clave}» en data/propiedades/parametros.json`);
  return p;
}

/** Valor numérico de un parámetro; falla si es nulo o una lista. */
export function valor(clave: string): number {
  const v = parametro(clave).valor;
  if (typeof v !== "number") throw new Error(`El parámetro «${clave}» no es un número.`);
  return v;
}

/** «por confirmar» cuando la fecha de verificación es «pendiente». */
export function textoVerificacion(clave: string): string {
  const p = parametro(clave);
  const v = p.verificado_en === "pendiente" ? "por confirmar" : `verificado el ${p.verificado_en}`;
  const d = p.vigente_desde === "pendiente" ? "vigencia por confirmar" : `vigente desde ${p.vigente_desde}`;
  return `${p.fuente} (${d}; ${v}).`;
}

/* ---------- Indicadores de respaldo ---------- */

const esquemaIndicador = z.object({ valor: z.number().positive(), fecha: z.string().min(7), fuente: z.string().min(5) });
export const INDICADORES_RESPALDO = z
  .object({
    version: z.number(),
    nota: z.string(),
    api: z.string().url(),
    uf: esquemaIndicador,
    utm: esquemaIndicador,
    ipc_mensual: z.object({ valor: z.number(), fecha: z.string(), fuente: z.string() }),
    ipc_12_meses: z.object({ valor: z.number(), fecha: z.string(), fuente: z.string() }),
  })
  .parse(indicadoresJson);

export type Indicadores = {
  uf: { valor: number; fecha: string };
  utm: { valor: number; fecha: string };
  ipcMensual: number | null;
  ipc12Meses: number | null;
  /** «api» si vino de la API pública; «respaldo» si se usa el archivo versionado. */
  origen: "api" | "respaldo";
};

export function indicadoresDeRespaldo(): Indicadores {
  return {
    uf: { valor: INDICADORES_RESPALDO.uf.valor, fecha: INDICADORES_RESPALDO.uf.fecha },
    utm: { valor: INDICADORES_RESPALDO.utm.valor, fecha: INDICADORES_RESPALDO.utm.fecha },
    ipcMensual: INDICADORES_RESPALDO.ipc_mensual.valor,
    ipc12Meses: INDICADORES_RESPALDO.ipc_12_meses.valor,
    origen: "respaldo",
  };
}

/* ---------- Citas ---------- */

const esquemaCita = z.object({
  norma: z.string().min(3),
  articulo: z.string().nullable(),
  tema: z.string().min(3),
  claves: z.array(z.string().min(2)).min(1),
  estado: z.enum(["verificada", "pendiente_biblioteca"]),
  visto_en: z.string().optional(),
});
export const CITAS = z.object({ version: z.number(), nota: z.string(), citas: z.record(z.string(), esquemaCita) }).parse(citasJson).citas as Record<string, Cita>;

export type CitaTexto = { id: string; texto: string; tema: string; verificada: boolean };

/** «Código Civil, art. 1947» o «Ley 21.719 (artículo por confirmar)». */
export function citar(id: string): CitaTexto {
  const c = CITAS[id];
  if (!c) throw new Error(`Cita desconocida: ${id}`);
  const base = c.norma.split(",")[0];
  const texto = c.articulo ? `${base}, art. ${c.articulo}` : `${base} (artículo por confirmar)`;
  return { id, texto, tema: c.tema, verificada: c.estado === "verificada" };
}

/* ---------- Comunas ---------- */

const esquemaComunas = z.object({
  version: z.number(),
  fuente: z.string(),
  verificado_en: fechaODePendiente,
  total_esperado: z.number(),
  regiones: z.array(
    z.object({
      id: z.string(),
      corto: z.string(),
      nombre: z.string(),
      numero: z.string(),
      provincias: z.array(z.object({ nombre: z.string(), comunas: z.array(z.string().min(2)) })),
    }),
  ),
});
export const DIVISION = esquemaComunas.parse(comunasJson);

export type Comuna = { id: string; nombre: string; provincia: string; regionId: string; region: string };
export const COMUNAS: Comuna[] = DIVISION.regiones.flatMap((r) =>
  r.provincias.flatMap((p) => p.comunas.map((nombre) => ({ id: slug(nombre), nombre, provincia: p.nombre, regionId: r.id, region: r.corto }))),
);
const PORID = new Map(COMUNAS.map((c) => [c.id, c]));
export const comunaPorId = (id: string): Comuna | undefined => PORID.get(id);
export const nombreComuna = (id: string): string => PORID.get(id)?.nombre ?? "";
