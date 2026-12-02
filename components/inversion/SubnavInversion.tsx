import Link from "next/link";

const ITEMS = [
  { id: "inicio", href: "/inversion", texto: "Inicio" },
  { id: "analizar", href: "/inversion/analizar", texto: "Analizar mercado" },
  { id: "fundamentos", href: "/inversion/fundamentos", texto: "Fundamentos" },
  { id: "meta", href: "/inversion/simulador", texto: "Mi meta" },
  { id: "tratados", href: "/inversion/tratados", texto: "Tratados" },
] as const;

export type SeccionInversion = (typeof ITEMS)[number]["id"];

/**
 * La barra de pestañas de Inversión (Inicio · Analizar · Fundamentos · Mi meta · Tratados) ya no forma parte del diseño:
 * cada herramienta se llega desde la portada de Inversión. El componente se deja como no-op para no tocar las páginas
 * que aún lo importan; para volver a mostrarla basta restaurar el contenido anterior.
 */
export function SubnavInversion(_props: { actual: SeccionInversion }) {
  void ITEMS;
  return null;
}
