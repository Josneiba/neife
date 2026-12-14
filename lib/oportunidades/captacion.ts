import type { Plantilla } from "./plantillas";

export type CanalCaptacion = "Email / formulario" | "WhatsApp / teléfono" | "LinkedIn" | "Gremios / asociaciones";

export function clientesObjetivo(quienCompra: string): string[] {
  return [...new Set(quienCompra.split(/[,;]|(?:\s+y\s+)/i).map((x) => x.trim().replace(/[.!?]+$/, "")).filter(Boolean))];
}

export function canalesCaptacion(p: Plantilla): CanalCaptacion[] {
  const digital = p.categoria === "Tecnología" || p.categoria === "Servicios profesionales";
  const canales: CanalCaptacion[] = digital
    ? ["Email / formulario", "LinkedIn"]
    : ["Email / formulario", "WhatsApp / teléfono"];
  if (p.tipo === "servicio" || p.tipo === "mixto") canales.push("Gremios / asociaciones");
  return canales;
}


/** Cuántas conversaciones conviene tener antes de decidir. Regla práctica: menos para ventas grandes y poco frecuentes. */
export const metaConversaciones = (precio: number): number => (precio >= 400_000 ? 5 : 10);
/** Cuántas de esas personas tienen que haber gastado tiempo o dinero en el problema y aceptar un precio cercano al umbral. */
export const minimoConfirmados = (meta: number): number => Math.max(2, Math.round(meta * 0.3));

export type GuionEntrevista = { preguntas: string[]; evitar: string[] };

/**
 * Guion de entrevista de cliente. Pregunta por lo que la persona hizo y pagó en el pasado (que es verificable), no por lo que
 * «le gustaría» (todos dicen que sí). El precio se menciona recién después de entender el problema.
 */
export function guionEntrevista(precioTexto: string, unidad: string): GuionEntrevista {
  return {
    preguntas: [
      "Cuéntame la última vez que tuviste este problema: ¿qué pasó y qué hiciste?",
      "¿Cuánto tiempo o dinero te costó resolverlo? ¿Quién lo resolvió?",
      "¿Qué es lo que más te molesta de cómo se resuelve hoy?",
      "¿Buscaste otra forma o a otra persona? ¿Qué pasó?",
      `Estoy pensando en cobrar cerca de ${precioTexto} por ${unidad}. ¿Te parece caro, justo o barato? ¿Cada cuánto lo necesitarías?`,
      "¿Quién más decide o paga por esto? ¿Me podrías presentar a alguien que también lo tenga?",
      "Si existiera algo así, ¿qué necesitaría ver para que lo contrataras? ¿Puedo avisarte cuando tenga una primera versión?",
    ],
    evitar: [
      "«¿Te gustaría un servicio así?»: todos dicen que sí y no significa nada.",
      "Describir tu idea antes de escuchar el problema.",
      "Aceptar «me interesa» como una compra: cuenta solo lo que ya hicieron o pagaron.",
    ],
  };
}

/** Frase para describir lo mínimo que puedes entregar. Los corchetes se completan con lo que te confirmaron. */
export const formulaOfertaMinima = (cliente: string, precioTexto: string, unidad: string): string =>
  `Para ${cliente} que [problema concreto que confirmaron], entrego [resultado medible] en [plazo] por ${precioTexto} por ${unidad}. No incluye [límite del servicio].`;
