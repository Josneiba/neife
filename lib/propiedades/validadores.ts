import { z } from "zod";
import { esFecha } from "../crm/fechas";
import { TIPOS_PROPIEDAD } from "./calculo";

const texto = (max: number, msg: string) => z.string({ error: msg }).trim().min(1, { error: msg }).max(max, { error: "Es muy largo." });
const opcional = (max: number) => z.string().trim().max(max, { error: "Es muy largo." }).default("");
const pesos = (msg: string, min = 0) =>
  z.preprocess(
    (v) => (typeof v === "string" ? Number(v.replace(/[.\s$]/g, "").replace(",", ".")) : v),
    z.number({ error: msg }).int({ error: msg }).min(min, { error: msg }).max(100_000_000, { error: "El monto es demasiado alto." }),
  );
const fecha = (msg: string) => z.string({ error: msg }).refine(esFecha, { error: msg });

export const esquemaPropiedad = z.object({
  nombre: texto(80, "Ponle un nombre a la propiedad (por ejemplo «Depto Providencia»)."),
  direccion: texto(160, "Escribe la dirección."),
  comuna: opcional(80),
  tipo: z.enum(TIPOS_PROPIEDAD, { error: "Elige el tipo de propiedad." }),
  renta_objetivo: pesos("Escribe la renta mensual esperada (0 si aún no la defines).").default(0),
  propietario_nombre: opcional(100),
});

export const esquemaArriendo = z.object({
  nombre: texto(100, "Escribe el nombre del arrendatario."),
  email: z.string().trim().toLowerCase().max(160).refine((v) => v === "" || z.email().safeParse(v).success, { error: "Ese correo no parece válido." }).default(""),
  renta: pesos("Escribe la renta mensual.", 1),
  dia_pago: z.coerce.number({ error: "El día de pago va de 1 a 28." }).int().min(1, { error: "El día de pago va de 1 a 28." }).max(28, { error: "El día de pago va de 1 a 28." }),
  inicio: fecha("Indica la fecha de inicio."),
  termino: fecha("Indica la fecha de término."),
  garantia: pesos("Escribe el monto de la garantía (0 si no hay).").default(0),
});

export const esquemaCorredor = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email({ error: "Escribe el correo del corredor." })),
  comision: z.coerce.number({ error: "La comisión va de 0 a 30 %." }).int().min(0, { error: "La comisión va de 0 a 30 %." }).max(30, { error: "La comisión va de 0 a 30 %." }),
});

export const esquemaMantencion = z.object({
  propiedad: z.coerce.number({ error: "Elige la propiedad." }).int().positive({ error: "Elige la propiedad." }),
  titulo: texto(100, "Cuenta en pocas palabras qué pasó."),
  detalle: opcional(1000),
  urgencia: z.enum(["normal", "urgente"]).default("normal"),
});

export const esquemaEstadoMantencion = z.object({
  id: z.coerce.number().int().positive(),
  estado: z.enum(["abierta", "en_curso", "resuelta"]),
  costo: z.preprocess((v) => (v === "" || v == null ? null : typeof v === "string" ? Number(v.replace(/[.\s$]/g, "")) : v), z.number().int().min(0).max(100_000_000).nullable()),
});

/** Primer mensaje de error legible de un esquema. */
export function primerError(e: z.ZodError): string {
  return e.issues[0]?.message ?? "Revisa los datos.";
}
