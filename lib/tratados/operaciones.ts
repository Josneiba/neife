/**
 * Las cuatro situaciones que cubre Neife en comercio e inversión internacional.
 * Son el HILO que une las secciones: /inversion/tratados y /casos/comercio-exterior leen los mismos parámetros
 * (`op` y `pais`), así la persona pasa de una a otra sin volver a contar qué quiere hacer.
 */
export const OPERACIONES = [
  { clave: "exportar", nombre: "Exportar desde Chile", corto: "Exporto", detalle: "Vendo productos de Chile a otro país." },
  { clave: "importar", nombre: "Importar a Chile", corto: "Importo", detalle: "Compro productos de otro país para traerlos a Chile." },
  { clave: "invertir_en_chile", nombre: "Invertir en Chile (desde el extranjero)", corto: "Invierto en Chile", detalle: "Soy extranjero/a o una empresa extranjera y quiero invertir en Chile." },
  { clave: "invertir_afuera", nombre: "Invertir fuera de Chile", corto: "Invierto afuera", detalle: "Soy chileno/a (o una empresa chilena) y quiero invertir en otro país." },
] as const;

export type Operacion = (typeof OPERACIONES)[number]["clave"];

export function esOperacion(v: unknown): v is Operacion {
  return typeof v === "string" && OPERACIONES.some((o) => o.clave === v);
}

export function operacion(clave: Operacion) {
  return OPERACIONES.find((o) => o.clave === clave)!;
}

/** Construye un enlace con el contexto (operación y país) para pasar de una sección a otra. */
export function conContexto(ruta: string, ctx: { op?: Operacion | null; pais?: string | null }): string {
  const q = new URLSearchParams();
  if (ctx.op) q.set("op", ctx.op);
  if (ctx.pais) q.set("pais", ctx.pais);
  const s = q.toString();
  return s ? `${ruta}?${s}` : ruta;
}

export const RUTA_TRATADOS = "/inversion/tratados";
export const RUTA_COMERCIO_EXTERIOR = "/casos/comercio-exterior";
