import { z } from "zod";

/**
 * Contrato de los archivos data/tratados/*.json.
 * Igual que el snapshot de inversión: el sitio solo LEE estos archivos. Si no cumplen el contrato, la sección
 * de tratados queda «no disponible» en vez de mostrar datos dañados.
 *
 * Regla de oro: un dato sin fuente no entra. Cada acuerdo trae el enlace a su página oficial (SUBREI) y la fecha en
 * que se verificó. Lo que la página oficial no dice va como `null`, nunca completado de memoria.
 */

const fecha = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
  }, "la fecha debe existir en el calendario");

const urlOficial = z
  .string()
  .url()
  .refine((u) => u.startsWith("https://"), "solo enlaces https");

const siNoDesconocido = z.boolean().nullable();

export const TIPOS_ACUERDO = ["tlc", "ace", "aap", "asociacion", "economia_digital", "comercial", "otro"] as const;

export const esquemaAcuerdo = z.object({
  id: z.string().regex(/^[a-z0-9-]{2,40}$/),
  nombre: z.string().min(3).max(80),
  tipo: z.enum(TIPOS_ACUERDO),
  tipo_texto: z.string().max(200),
  firma: fecha.nullable(),
  en_vigor: fecha,
  /** Economías de la contraparte (si es un bloque, sus miembros según la fuente). */
  partes: z.array(z.string().min(2).max(60)).max(40),
  bloque: z.string().max(80).nullable(),
  resumen: z.string().min(10).max(300),
  /** true = el índice oficial lo muestra · false = no consta en el índice · null = la página no da índice. */
  capitulos: z.object({
    bienes: siNoDesconocido,
    inversion: siNoDesconocido,
    servicios: siNoDesconocido,
    personas_negocios: siNoDesconocido,
    compras_publicas: siNoDesconocido,
    comercio_digital: siNoDesconocido,
    propiedad_intelectual: siNoDesconocido,
  }),
  arancel: z.object({
    resumen: z.string().max(500).nullable(),
    libre_arancel_pct: z.number().min(0).max(100).nullable(),
    plazo_completo: z.string().max(120).nullable(),
  }),
  origen: z.string().max(120).nullable(),
  hitos: z.array(z.string().max(200)).max(3),
  enlaces: z.object({
    pagina: urlOficial,
    texto_completo: urlOficial.nullable(),
    capitulo_inversion: urlOficial.nullable(),
    desgravacion: urlOficial.nullable(),
    buscador_aranceles: urlOficial.nullable(),
  }),
  verificado_en: fecha,
});

export const esquemaAcuerdos = z.object({
  version: z.literal(1),
  verificado_en: fecha,
  fuente: z.string().max(120),
  fuente_url: urlOficial,
  acuerdos: z.array(esquemaAcuerdo).min(1).max(120),
});

export const esquemaDoble = z.object({
  version: z.literal(1),
  verificado_en: fecha,
  fuente: z.string().max(120),
  fuente_url: urlOficial,
  nota: z.string().max(400),
  convenios: z
    .array(
      z.object({
        pais: z.string().min(2).max(60),
        aplicacion: fecha.nullable(),
        pdf: urlOficial.nullable(),
        pdf_protocolo: urlOficial.optional(),
      }),
    )
    .max(120),
  protocolos_pendientes: z.array(z.object({ pais: z.string(), pdf: urlOficial.nullable(), nota: z.string().max(200) })).max(20),
});

export type Acuerdo = z.infer<typeof esquemaAcuerdo>;
export type Acuerdos = z.infer<typeof esquemaAcuerdos>;
export type DobleTributacion = z.infer<typeof esquemaDoble>;
export type ConvenioDoble = DobleTributacion["convenios"][number];
