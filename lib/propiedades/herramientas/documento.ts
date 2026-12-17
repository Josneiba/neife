import { z } from "zod";
import type { DocumentoPdf, Marca } from "./tipos";

const texto = (max: number) => z.string().max(max);

const bloque = z.discriminatedUnion("t", [
  z.object({ t: z.literal("h"), texto: texto(300) }),
  z.object({ t: z.literal("p"), texto: texto(4000) }),
  z.object({ t: z.literal("nota"), texto: texto(1500) }),
  z.object({ t: z.literal("lista"), items: z.array(texto(600)).max(60) }),
  z.object({ t: z.literal("tabla"), filas: z.array(z.tuple([texto(300), texto(800)])).max(80) }),
  z.object({ t: z.literal("cifra"), etiqueta: texto(120), valor: texto(120), nota: texto(300).optional() }),
  z.object({ t: z.literal("aviso"), texto: texto(1200) }),
  z.object({ t: z.literal("firmas"), etiquetas: z.array(texto(120)).max(4) }),
  z.object({ t: z.literal("cita"), texto: texto(600) }),
]);

export const esquemaDocumento = z.object({
  titulo: texto(160).min(1),
  subtitulo: texto(240).optional(),
  archivo: z.string().regex(/^[a-z0-9-]{1,60}$/),
  bloques: z.array(bloque).max(400),
});

export const esquemaMarca = z.object({
  nombre: texto(80),
  telefono: texto(30),
  correo: texto(120),
  logo: z
    .string()
    .max(280_000)
    .regex(/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/)
    .optional(),
});

export const esquemaPeticionPdf = z.object({ documento: esquemaDocumento, marca: esquemaMarca.nullish() });

export function tamanoDocumento(d: DocumentoPdf): number {
  return JSON.stringify(d).length;
}

export type PeticionPdf = { documento: DocumentoPdf; marca: Marca | null };
