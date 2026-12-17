import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AvisoLegal } from "@/components/propiedades/herramientas/AvisoLegal";
import { PanelDatos } from "@/components/propiedades/herramientas/PanelDatos";
import { VistaHerramienta } from "@/components/propiedades/herramientas/VistaHerramienta";
import { DondePedir } from "@/components/propiedades/herramientas/DondePedir";
import { MarcaEditor } from "@/components/propiedades/herramientas/MarcaEditor";
import { HERRAMIENTAS, RECORRIDOS, fichaPorSlug, grupoPorId } from "@/lib/propiedades/herramientas/catalogo";
import { DEFS } from "@/lib/propiedades/herramientas/defs";
import type { Campo, DefHerramienta } from "@/lib/propiedades/herramientas/tipos";

export function generateStaticParams() {
  return HERRAMIENTAS.map((h) => ({ slug: h.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const h = fichaPorSlug((await params).slug);
  if (!h) return {};
  return { title: h.titulo, description: `${h.entrega}. ${h.ayuda}` };
}

function usaCompartidos(def: DefHerramienta): boolean {
  const tiene = (campos: Campo[]): boolean => campos.some((c) => ("compartido" in c && !!c.compartido) || (c.tipo === "filas" && tiene(c.columnas)));
  if (def.motor === "calculadora") return tiene(def.campos);
  if (def.motor === "compuesta") return def.partes.some((p) => usaCompartidos(p.def));
  return false;
}
function usaPdf(def: DefHerramienta): boolean {
  if (def.motor === "calculadora") return !!def.textoPdf;
  if (def.motor === "checklist") return !!def.pdf;
  if (def.motor === "reglas") return def.modo !== "guia";
  if (def.motor === "compuesta") return def.partes.some((p) => usaPdf(p.def));
  return false;
}

export default async function PaginaHerramienta({ params }: { params: Promise<{ slug: string }> }) {
  const h = fichaPorSlug((await params).slug);
  if (!h) notFound();
  const def = DEFS[h.id];
  const grupo = grupoPorId(h.grupo);
  const recorridos = RECORRIDOS.filter((r) => r.pasos.includes(h.id));
  return (
    <div className="contenedor pr-pagina">
      <nav aria-label="Ruta de navegación" className="pr-migas">
        <Link href="/propiedades">Propiedades</Link> › <Link href="/propiedades/herramientas">Herramientas</Link> › <Link href={`/propiedades/herramientas?grupo=${h.grupo}`}>{grupo?.nombre}</Link>
      </nav>
      <h1>{h.titulo}</h1>
      <p className="pr-seccion-bajada">{h.ayuda}</p>
      {usaCompartidos(def) || h.id === "P11" ? <PanelDatos /> : null}
      <VistaHerramienta def={def} id={h.id} titulo={h.titulo} />
      {h.id === "P11" ? <DondePedir /> : null}
      {usaPdf(def) && h.grupo === "corredores" ? (
        <details className="pr-plegable pr-no-imprimir">
          <summary>Poner mi marca en los PDF</summary>
          <MarcaEditor />
        </details>
      ) : null}
      {recorridos.length ? (
        <aside className="pr-siguiente" aria-label="Recorridos relacionados">
          <h2>Sigue con un recorrido</h2>
          <ul>
            {recorridos.map((r) => (
              <li key={r.nombre}><Link href={`/propiedades/recorridos/${r.nombre}`}>{r.titulo}</Link> <small>({r.pasos.length} pasos)</small></li>
            ))}
          </ul>
        </aside>
      ) : null}
      <AvisoLegal />
    </div>
  );
}
