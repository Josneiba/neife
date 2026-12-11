import { ETIQUETAS } from "@/lib/motor/contenido";
import type { Etiqueta } from "@/lib/motor/tipos";

/** Etiqueta de procedencia de una cifra: dato tuyo, calculado, proyección o supuesto. */
export function Etiq({ e }: { e: Etiqueta }) {
  const x = ETIQUETAS[e];
  return <abbr className={`mt-etiq mt-etiq-${e.toLowerCase().replace("_", "-")}`} title={`${e}: ${x.ayuda}`}>{x.texto}</abbr>;
}
