import type { Metadata } from "next";
import { Hub } from "@/components/propiedades/herramientas/Hub";
import { AvisoLegal } from "@/components/propiedades/herramientas/AvisoLegal";
import { GRUPOS, HERRAMIENTAS } from "@/lib/propiedades/herramientas/catalogo";
import type { GrupoId } from "@/lib/propiedades/herramientas/tipos";

export const metadata: Metadata = {
  title: "Herramientas de Propiedades",
  description: "Calculadoras, listas, revisores y documentos para arrendar, comprar y vender una propiedad en Chile.",
};

export default async function PaginaHerramientas({ searchParams }: { searchParams: Promise<{ grupo?: string; q?: string }> }) {
  const sp = await searchParams;
  const grupo = (GRUPOS.some((g) => g.id === sp.grupo) ? sp.grupo : "") as GrupoId | "";
  return (
    <div className="contenedor pr-pagina">
      <h1>Herramientas</h1>
      <p className="pr-seccion-bajada">{HERRAMIENTAS.length} herramientas abiertas, ordenadas por lo que quieres hacer.</p>
      <Hub grupoInicial={grupo} qInicial={(sp.q ?? "").slice(0, 80)} />
      <AvisoLegal />
    </div>
  );
}
