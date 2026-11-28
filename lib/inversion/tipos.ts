import { z } from "zod";

/**
 * Contrato del archivo data/inversion/snapshot.json, que genera `export_neife.py` (goal-investor).
 * El sitio solo LEE este archivo: no ejecuta el motor, no consulta mercados y no recibe datos externos.
 * Si el archivo no cumple este contrato, la sección de inversión se muestra como "no disponible"
 * en vez de calcular con datos dañados.
 */

/** Plazos (meses) para los que el exportador publica distribución. */
export const PLAZOS_MESES = [3, 6, 12, 18, 24, 36, 60] as const;
/** Niveles de la distribución: 1 %, 5 %, 10 %, 20 % … 90 %, 95 %, 99 %. Debe coincidir con QUANTS del exportador. */
export const NIVELES = [0.01, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.95, 0.99] as const;

const fecha = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((valor) => {
    const fecha = new Date(`${valor}T00:00:00Z`);
    return Number.isFinite(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
  }, "la fecha debe existir en el calendario");
const retorno = z.number().gt(-1).lt(1000);

const curva = z
  .array(retorno)
  .length(NIVELES.length)
  .refine((c) => c.every((v, i) => i === 0 || v >= c[i - 1]), "la distribución debe ser creciente");

const plazo = z.object({ hist: curva, prud: curva, n: z.number().int().positive() });

const estilo = z.object({
  id: z.string().regex(/^[a-z0-9_]{1,40}$/),
  nombre: z.string().min(1).max(80),
  estilo: z.string().max(60),
  riesgo: z.number().int().min(1).max(5),
  descripcion: z.string().max(280),
  /** Verdadero si el universo se eligió mirando el presente: el pasado sale inflado y no se recomienda. */
  sesgo: z.boolean(),
  desde: fecha,
  hasta: fecha,
  anios: z.number().positive().max(100),
  cagr: z.number().gt(-1).lt(10),
  vol: z.number().min(0).lt(10),
  caida_max: z.number().min(0).max(1),
  horizontes: z.record(z.string().regex(/^\d{1,3}$/), plazo),
});

export const esquemaSnapshot = z.object({
  version: z.literal(1),
  generado: z.string().max(40),
  datos_hasta: fecha,
  demo: z.boolean(),
  fuente: z.string().max(60),
  moneda: z.literal("USD"),
  costo_bps: z.number().min(0).max(1000),
  estilos: z.array(estilo).min(1).max(40),
  mercado: z
    .object({
      fecha: fecha.nullable(),
      regimen: z.string().max(40),
      items: z.array(z.object({ nombre: z.string().max(60), valor: z.string().max(160) })).max(8),
    })
    .nullable(),
  papel: z.array(z.object({ id: z.string().max(40), inicio: fecha, dias: z.number().int().min(0), retorno: retorno })).max(40),
});

export type Snapshot = z.infer<typeof esquemaSnapshot>;
export type Estilo = Snapshot["estilos"][number];
