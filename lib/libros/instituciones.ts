/**
 * Dónde acudir. Son organismos públicos de Chile. Los números y sitios pueden cambiar:
 * se muestran con el aviso «verifícalo en el sitio oficial».
 */
import type { Via } from "./tipos";

export const VIAS: Record<string, Via> = {
  inspeccion_trabajo: {
    id: "inspeccion_trabajo", nombre: "Inspección del Trabajo", gratis: true,
    paraQue: "Reclamos laborales, comparendo de conciliación, ratificar o revisar un finiquito y denunciar acoso laboral.",
    cuando: "Cuanto antes: un reclamo ahí puede suspender el plazo para demandar.",
    lleva: ["Cédula de identidad", "Contrato y liquidaciones", "Carta de despido o finiquito, si existen"],
    url: "https://www.dt.gob.cl", fono: "600 450 4000",
  },
  caj: {
    id: "caj", nombre: "Corporación de Asistencia Judicial (CAJ)", gratis: true,
    paraQue: "Orientación y representación jurídica gratuita para quienes cumplen los requisitos (laboral, familia, civil, penal).",
    cuando: "Antes de que venza un plazo; piden hora y a veces hay lista de espera.",
    lleva: ["Cédula de identidad", "Documentos del caso", "Antecedentes de ingresos"],
    url: "https://www.chileatiende.gob.cl/fichas/17940",
  },
  defensoria_laboral: {
    id: "defensoria_laboral", nombre: "Defensoría Laboral (CAJ)", gratis: true,
    paraQue: "Representación gratuita en juicios laborales para personas que cumplan los requisitos.",
    cuando: "Si decides demandar por despido o por cobro de prestaciones.",
    lleva: ["Contrato y liquidaciones", "Carta de despido", "Certificado de cotizaciones"],
    url: "https://www.chileatiende.gob.cl/fichas/325-solicita-representacion-judicial-a-la-caj-para-una-demanda-por-despido-injustificado",
  },
  juzgado_trabajo: {
    id: "juzgado_trabajo", nombre: "Juzgado de Letras del Trabajo", gratis: true,
    paraQue: "Demandar por despido injustificado, nulidad del despido, tutela laboral o cobro de prestaciones.",
    cuando: "Dentro del plazo legal. Conviene ir con abogado o con la Defensoría Laboral.",
    lleva: ["Todos los respaldos del caso"],
    url: "https://www.pjud.cl",
  },
  sernac: {
    id: "sernac", nombre: "SERNAC", gratis: true,
    paraQue: "Presentar un reclamo de consumo; el SERNAC lo envía a la empresa y busca una solución voluntaria.",
    cuando: "Después de reclamar directamente al proveedor, o de inmediato si no responden.",
    lleva: ["Boleta o comprobante", "Datos de la empresa", "Capturas o mensajes del problema"],
    url: "https://www.sernac.cl", fono: "800 700 100",
  },
  jpl: {
    id: "jpl", nombre: "Juzgado de Policía Local", gratis: true,
    paraQue: "Demandar a un proveedor por infracción a la Ley del Consumidor o por conflictos de arriendo menores según el caso.",
    cuando: "Dentro de 6 meses desde la infracción (consumo).",
    lleva: ["Boleta o comprobante", "Pruebas del problema", "Copia del reclamo previo"],
    url: "https://www.pjud.cl",
  },
  mediacion: {
    id: "mediacion", nombre: "Mediación familiar", gratis: true,
    paraQue: "Paso previo y gratuito para pensión, cuidado y visitas antes de demandar en el Tribunal de Familia.",
    cuando: "Antes de presentar la demanda (hay excepciones, por ejemplo violencia).",
    lleva: ["Cédula de identidad", "Certificados de nacimiento de los hijos"],
    url: "https://www.mediacionchile.cl",
  },
  tribunal_familia: {
    id: "tribunal_familia", nombre: "Tribunal de Familia", gratis: true,
    paraQue: "Pensión de alimentos, cuidado personal, relación directa regular, divorcio y medidas de protección.",
    cuando: "Después de la mediación, cuando corresponde.",
    lleva: ["Certificado de mediación", "Certificados de nacimiento", "Antecedentes de gastos e ingresos"],
    url: "https://www.pjud.cl",
  },
  registro_civil: {
    id: "registro_civil", nombre: "Registro Civil", gratis: false,
    paraQue: "Certificados de nacimiento, matrimonio y otros documentos necesarios.",
    cuando: "Al reunir documentos.", lleva: ["Cédula de identidad"], url: "https://www.registrocivil.cl",
  },
  superir: {
    id: "superir", nombre: "Superintendencia de Insolvencia y Reemprendimiento", gratis: true,
    paraQue: "Orientación y procedimientos de renegociación para personas con deudas que no pueden pagar.",
    cuando: "Cuando las deudas superan tu capacidad de pago.",
    lleva: ["Lista de deudas", "Liquidaciones o ingresos"], url: "https://www.superir.gob.cl",
  },
  cmf: {
    id: "cmf", nombre: "Comisión para el Mercado Financiero (CMF)", gratis: true,
    paraQue: "Reclamos contra bancos, tarjetas y entidades financieras.",
    cuando: "Si el banco no resuelve tu reclamo.", lleva: ["Reclamo previo al banco", "Estados de cuenta"], url: "https://www.cmfchile.cl",
  },
  carabineros: {
    id: "carabineros", nombre: "Carabineros (133) / PDI (134)", gratis: true,
    paraQue: "Emergencias, denuncias de delitos, violencia y fraudes.",
    cuando: "Si hay peligro inmediato o delito.", lleva: ["Cédula de identidad", "Pruebas que tengas"], fono: "133 / 134",
  },
  violencia_mujer: {
    id: "violencia_mujer", nombre: "Orientación en violencia contra la mujer (1455)", gratis: true,
    paraQue: "Orientación, contención y derivación a centros y casas de acogida.",
    cuando: "En cualquier momento, también si solo tienes dudas.", lleva: [], fono: "1455",
  },
  fono_familia: {
    id: "fono_familia", nombre: "Fono Familia (149)", gratis: true,
    paraQue: "Orientación y apoyo en violencia intrafamiliar y situaciones familiares críticas.",
    cuando: "En cualquier momento.", lleva: [], fono: "149",
  },
  defensoria_penal: {
    id: "defensoria_penal", nombre: "Defensoría Penal Pública", gratis: true,
    paraQue: "Defensa gratuita para quien es imputado o detenido y no tiene abogado.",
    cuando: "Desde la detención o la citación.", lleva: ["Documentos de la citación"], url: "https://www.dpp.cl",
  },
  fiscalia: {
    id: "fiscalia", nombre: "Ministerio Público (Fiscalía)", gratis: true,
    paraQue: "Denunciar delitos y recibir orientación como víctima.",
    cuando: "Al sufrir un delito o estafa.", lleva: ["Pruebas", "Cédula de identidad"], url: "https://www.fiscaliadechile.cl",
  },
  abogado: {
    id: "abogado", nombre: "Abogado particular", gratis: false,
    paraQue: "Representación y estrategia en tu caso. Pide por escrito honorarios y alcance del servicio.",
    cuando: "Cuando hay una demanda, un plazo cercano o mucho dinero en juego.",
    lleva: ["Todos los respaldos", "Resumen de esta orientación"],
  },
};

export function viasDe(ids: string[]): Via[] {
  return ids.map((i) => VIAS[i]).filter(Boolean);
}
