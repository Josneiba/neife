import type { Etiqueta, EstadoEvidencia, MetricaPrediccion } from "./tipos";

/** Textos del motor. El estado describe lo que los datos respaldan; no promete éxito ni fracaso. */
export const ESTADOS: Record<EstadoEvidencia, { titulo: string; resumen: string; tono: "no" | "neutro" | "medio" | "ok" }> = {
  evidencia_insuficiente: { titulo: "Evidencia insuficiente", resumen: "No hay datos suficientes para emitir una evaluación.", tono: "neutro" },
  no_recomendable: { titulo: "No recomendable según los datos disponibles", resumen: "Los números actuales no justifican avanzar sin cambios.", tono: "no" },
  requiere_validacion: { titulo: "Requiere validación", resumen: "Hay señales interesantes, pero faltan pruebas comerciales.", tono: "medio" },
  viable_condiciones: { titulo: "Viable bajo condiciones específicas", resumen: "El resultado depende de cumplir supuestos concretos.", tono: "medio" },
  consistente: { titulo: "Consistente con los criterios definidos", resumen: "La evidencia y los escenarios son compatibles con lo que ingresaste.", tono: "ok" },
};

export const NOTA_ESTADOS = "Estas etiquetas describen el estado de la evidencia; no garantizan éxito ni fracaso.";

export const ETIQUETAS: Record<Etiqueta, { texto: string; ayuda: string }> = {
  OBSERVED: { texto: "Observado", ayuda: "Dato obtenido directamente de una fuente." },
  USER_PROVIDED: { texto: "Dato tuyo", ayuda: "Lo ingresaste tú." },
  DERIVED: { texto: "Calculado", ayuda: "Cálculo exacto sobre datos conocidos." },
  ESTIMATED: { texto: "Estimado", ayuda: "Estimación basada en una metodología." },
  FORECAST: { texto: "Proyección", ayuda: "Mirada hacia el futuro: no es un resultado." },
  ASSUMPTION: { texto: "Supuesto", ayuda: "Un supuesto ingresado o configurado: no es un dato." },
};

export const NOMBRE_METRICA: Record<MetricaPrediccion, string> = {
  ventas: "Ventas",
  costos_variables: "Costos variables",
  costos_fijos: "Costos fijos",
  unidades: "Unidades",
  resultado: "Resultado antes de impuestos",
};

export const NOMBRE_TIPO = { desde_cero: "Negocio nuevo (desde cero)", existente: "Negocio que ya opera", expansion: "Expansión o nueva línea" } as const;

export const MOTOR = {
  titulo: "Motor de negocios",
  bajada: "Evalúa un negocio con números explícitos, mira qué pasa si vendes menos o gastas más, y compara lo que estimaste con lo que realmente ocurrió.",
  principios: [
    { titulo: "Aprende de lo real", texto: "Cada estudio guarda lo que estimó mes a mes. Cuando cargas tus resultados reales, el motor mide cuánto se equivocó y te sugiere cómo corregir el siguiente estudio." },
    { titulo: "Sin promesas", texto: "El resultado es el estado de la evidencia, no una probabilidad de éxito. Si los datos no alcanzan, el motor lo dice." },
    { titulo: "Todo se puede revisar", texto: "Cada cifra indica si es un dato tuyo, un cálculo, una proyección o un supuesto. Cada estudio guarda su versión del algoritmo y no se sobrescribe." },
    { titulo: "Datos tuyos y privados", texto: "Se guardan cifrados y atados a tu cuenta o, si no tienes, a este navegador. No se comparten ni se usan para entrenar nada con otras personas, y puedes descargarlos o borrarlos cuando quieras." },
  ],
  limites: [
    "No conoce las ventas de tus competidores ni tu participación de mercado.",
    "La estimación rápida muestra contexto oficial del SII; no mide utilidad, margen ni probabilidad de éxito.",
    "No incluye inflación, mermas ni financiamiento externo, y los impuestos solo si los indicas.",
    "No reemplaza a un contador ni a un asesor financiero.",
  ],
} as const;
