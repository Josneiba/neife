import type { LibroClave } from "./tipos";

export type InfoLibro = {
  clave: LibroClave;
  titulo: string;
  lema: string;
  /** Color de la tapa (de la paleta de la marca). */
  color: string;
  icono: "alerta" | "negocio" | "propiedad" | "comercio" | "usuarios" | "balanza" | "informe";
  tipo: "asistente" | "urgencia" | "documentos";
};

export const LIBROS: InfoLibro[] = [
  { clave: "urgencia", titulo: "Urgencia", lema: "Qué hacer ahora, en minutos", color: "#9c4a42", icono: "alerta", tipo: "urgencia" },
  { clave: "laboral", titulo: "Laboral", lema: "Despido, finiquito, sueldos", color: "#3b4848", icono: "negocio", tipo: "asistente" },
  { clave: "arriendo", titulo: "Arriendos", lema: "Garantía, desalojo, contrato", color: "#88584e", icono: "propiedad", tipo: "asistente" },
  { clave: "consumidor", titulo: "Consumidor", lema: "Compras, cobros y garantías", color: "#436977", icono: "comercio", tipo: "asistente" },
  { clave: "familia", titulo: "Familia", lema: "Pensión, visitas, divorcio", color: "#5d3a33", icono: "usuarios", tipo: "asistente" },
  { clave: "deudas", titulo: "Deudas y cobros", lema: "Cobranza, embargo, prescripción", color: "#2b3535", icono: "balanza", tipo: "asistente" },
  { clave: "documentos", titulo: "Modelos de documentos", lema: "Cartas listas para completar", color: "#74483f", icono: "informe", tipo: "documentos" },
];

export function infoLibro(clave: string): InfoLibro | undefined {
  return LIBROS.find((l) => l.clave === clave);
}
