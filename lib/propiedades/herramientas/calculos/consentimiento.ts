import { fechaLarga } from "../formato";
import { valor } from "../datos";
import type { Contexto, Entrada, Faltan, Salida } from "../tipos";
import { num, txt } from "./comunes";

/** Formulario de consentimiento de uso de datos de un postulante, con plazo de eliminación (P21). */
export function calcularConsentimiento(e: Entrada, ctx: Contexto): Salida | Faltan {
  const responsable = txt(e, "responsable");
  const postulante = txt(e, "postulante");
  if (!responsable || !postulante) return { faltan: [!responsable ? "responsable" : "", !postulante ? "postulante" : ""].filter(Boolean) };
  const dias = Math.round(num(e, "plazo") ?? valor("datos_postulante_eliminacion_dias"));
  const docs = txt(e, "documentos") || "cédula de identidad, liquidaciones de sueldo y referencias";
  const propiedad = txt(e, "direccion") || "la propiedad indicada";
  return {
    principal: { etiqueta: "Consentimiento listo", valor: `Eliminación en ${dias} días`, nota: "Documento de una página para firmar" },
    avisos: [
      { nivel: "atencion", texto: "El plazo de eliminación es una propuesta tuya o de Neife, no un plazo legal confirmado. Revisa la Ley 21.719 con un abogado." },
      { nivel: "info", texto: "Guarda este consentimiento junto a los antecedentes, y elimina ambos al cumplirse el plazo." },
    ],
    citas: ["l21719"],
    parametros: ["datos_postulante_eliminacion_dias"],
    documento: {
      titulo: "Consentimiento para el tratamiento de antecedentes",
      subtitulo: `Evaluación de postulación a arriendo de ${propiedad}`,
      archivo: "consentimiento-postulante",
      bloques: [
        { t: "p", texto: `Yo, ${postulante}, autorizo a ${responsable} a recibir y usar los siguientes antecedentes: ${docs}.` },
        { t: "h", texto: "Para qué se usarán" },
        { t: "p", texto: `Solo para evaluar mi postulación al arriendo de ${propiedad}. No se usarán para otro fin ni se compartirán con terceros, salvo con el propietario de la propiedad cuando sea necesario para decidir.` },
        { t: "h", texto: "Cómo se resguardarán" },
        { t: "p", texto: "Los antecedentes se guardarán en un lugar con acceso limitado y no se enviarán por canales sin protección." },
        { t: "h", texto: "Cuándo se eliminarán" },
        { t: "p", texto: `Si no soy seleccionado(a), mis antecedentes se eliminarán dentro de ${dias} días desde que se cierre el proceso. Si soy seleccionado(a), se conservarán solo lo necesario para el contrato.` },
        { t: "h", texto: "Mis derechos" },
        { t: "p", texto: "Puedo pedir en cualquier momento acceder a mis datos, corregirlos o que se eliminen, escribiendo a quien me los solicitó." },
        { t: "p", texto: `Fecha: ${fechaLarga(ctx.hoy)}` },
        { t: "firmas", etiquetas: [postulante, responsable] },
        { t: "aviso", texto: "Borrador de orientación general, no asesoría jurídica. Los artículos de la Ley 21.719 están por confirmar en la biblioteca." },
      ],
    },
    resumen: [`Consentimiento con eliminación a ${dias} días.`],
  };
}
