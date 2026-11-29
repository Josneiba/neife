import type { Veredicto } from "./simulador";

/** Textos de la sección de inversión. Revisarlos con un abogado antes de publicar (ver INVERSION.md). */

export const AVISO_CORTO =
  "Herramienta educativa. No es asesoría ni recomendación de inversión, ni una oferta de valores. Neife no recibe ni administra dinero.";

export const AVISO_LARGO = [
  "Esto es una herramienta educativa. No es asesoría de inversión, recomendación personalizada ni oferta de compra o venta de valores, y no considera tu situación personal ni tributaria.",
  "Los resultados salen de datos históricos. El pasado no es un pronóstico: lo que pasó antes puede no repetirse, y nadie puede asegurar un retorno.",
  "Neife no recibe, custodia ni mueve dinero, no se conecta a ningún corredor y no recibe comisiones por lo que aquí se muestra.",
  "Los fondos usados sobrevivieron hasta hoy (sesgo de supervivencia), los precios vienen de fuentes gratuitas y no oficiales, y todo está en dólares: no incluye impuestos, ni el costo de cambiar pesos a dólares, ni la retención de dividendos de EE.UU. a no residentes más allá de lo indicado en el detalle.",
  "Antes de usar dinero real, consulta con un asesor o corredor autorizado y con un contador.",
];

export const VEREDICTOS: Record<Veredicto, { titulo: string; texto: string }> = {
  realista: {
    titulo: "Realista",
    texto: "En la mayoría de los casos del pasado, y también en el escenario prudente, el mejor estilo que respeta tus límites llegó a la meta. No es una promesa: puede fallar.",
  },
  posible: {
    titulo: "Posible, no seguro",
    texto: "Hay estilos que respetan tus límites y llegaron a la meta en una parte importante de los casos, pero en el escenario prudente queda más cerca del azar que de lo seguro.",
  },
  dificil: {
    titulo: "Difícil",
    texto: "Los estilos que respetan tus límites llegaron a esta meta solo en una minoría de los casos. Bajar la meta o alargar el plazo cambia mucho el resultado.",
  },
  improbable: {
    titulo: "Muy improbable",
    texto: "Con tus límites, llegar a esta meta fue muy raro. Las pocas opciones que la alcanzan con frecuencia también perdieron mucho en algún momento.",
  },
  ninguno: {
    titulo: "Ningún estilo cumple",
    texto: "Ningún estilo respeta a la vez tus límites de pérdida y de caída. Abajo ves el que más se acerca y por qué no cumple.",
  },
};

export const COMO_SE_CALCULA = [
  {
    titulo: "La historia tal cual",
    texto:
      "Probamos cada estilo (reglas exactas, con costos y ejecutando un día después de la señal) en todo el historial disponible. Miramos todas las ventanas de tu plazo y contamos en cuántas se habría llegado a la meta.",
  },
  {
    titulo: "El escenario prudente",
    texto:
      "Mezclamos al azar tramos de un mes de esa historia, miles de veces, quitando la mitad del retorno medio. Es más duro a propósito: el pasado suele ser más generoso que el futuro.",
  },
  {
    titulo: "Tus límites",
    texto:
      "Un estilo solo cuenta como opción si, en su 5 % peor de casos, no pierde más de lo que aceptas y su peor caída histórica no supera tu límite. Los estilos que se eligieron mirando el presente no se recomiendan: solo se siguen hacia adelante.",
  },
];

export const INVERSION = {
  titulo: "Mide tu meta de inversión antes de arriesgar un peso",
  bajada:
    "Pones cuánto tienes, cuánto quieres ganar y en cuánto tiempo. Te mostramos, con datos históricos, qué tan realista es y qué riesgo trae. No vendemos nada ni tocamos tu dinero.",
};

export const LANDING_INVERSION = {
  titulo: "Mide si tu meta de inversión es realista",
  bajada: "Pones cuánto tienes, cuánto quieres ganar y en cuánto tiempo. Ves qué tan posible fue en la historia y qué riesgo trae.",
  pasos: [
    { titulo: "Cuentas tu meta", texto: "Capital, ganancia que buscas, plazo y cuánta pérdida aceptas." },
    { titulo: "La comparamos con la historia", texto: "Probamos varios estilos de inversión en datos del pasado y en un escenario prudente." },
    { titulo: "Ves qué tan realista es", texto: "Un resultado claro, con el riesgo a la vista y sin promesas." },
  ],
  puntos: ["Herramienta educativa", "Sin comisiones", "No guarda lo que escribes", "No toca tu dinero"],
};
