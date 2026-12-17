import { z } from "zod";
import json from "../../../data/propiedades/donde-pedir.json";
import { COMUNAS, comunaPorId } from "./datos";

const esquema = z.object({
  version: z.number(),
  nota: z.string(),
  generales: z.array(z.object({ id: z.string(), nombre: z.string(), url: z.string().url(), sirve_para: z.string() })),
  porComuna: z.record(z.string(), z.object({ conservador: z.string(), url: z.string().url(), verificado_en: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), fuente: z.string() })),
});
export const DONDE_PEDIR = esquema.parse(json);

export type Cobertura = { conDato: number; total: number };
export const coberturaDondePedir = (): Cobertura => ({ conDato: Object.keys(DONDE_PEDIR.porComuna).length, total: COMUNAS.length });

export function dondePedirEn(comunaId: string) {
  const c = comunaPorId(comunaId);
  const propio = DONDE_PEDIR.porComuna[comunaId];
  return { comuna: c?.nombre ?? "", conservador: propio ?? null, generales: DONDE_PEDIR.generales, cobertura: coberturaDondePedir() };
}
