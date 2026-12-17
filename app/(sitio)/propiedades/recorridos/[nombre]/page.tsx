import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AvisoLegal } from "@/components/propiedades/herramientas/AvisoLegal";
import { Recorrido } from "@/components/propiedades/herramientas/Recorrido";
import { RECORRIDOS, fichaPorId, recorridoPorNombre } from "@/lib/propiedades/herramientas/catalogo";
import { DEFS } from "@/lib/propiedades/herramientas/defs";

export function generateStaticParams() {
  return RECORRIDOS.map((r) => ({ nombre: r.nombre }));
}

export async function generateMetadata({ params }: { params: Promise<{ nombre: string }> }): Promise<Metadata> {
  const r = recorridoPorNombre((await params).nombre);
  return r ? { title: `Recorrido: ${r.titulo}`, description: r.bajada } : {};
}

export default async function PaginaRecorrido({ params }: { params: Promise<{ nombre: string }> }) {
  const r = recorridoPorNombre((await params).nombre);
  if (!r) notFound();
  const pasos = r.pasos.map((id) => {
    const f = fichaPorId(id)!;
    return { id, titulo: f.titulo, ayuda: f.ayuda, def: DEFS[id] };
  });
  return (
    <div className="contenedor pr-pagina">
      <nav aria-label="Ruta de navegación" className="pr-migas"><Link href="/propiedades">Propiedades</Link> › Recorridos</nav>
      <h1>{r.titulo}</h1>
      <p className="pr-seccion-bajada">{r.bajada}</p>
      <Recorrido titulo={r.titulo} pasos={pasos} archivo={`recorrido-${r.nombre}`} />
      <AvisoLegal />
    </div>
  );
}
