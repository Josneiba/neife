import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AvisoCorto } from "@/components/inversion/AvisoInversion";
import { PlanEmprender } from "@/components/oportunidades/PlanEmprender";
import { resolverPlantilla } from "@/lib/descubrimiento/resolver";
import { senalDe } from "@/lib/oportunidades/fuentes";
import { economiaDe } from "@/lib/oportunidades/economia";
import { insumoPlanDe } from "@/lib/oportunidades/plan";
import { PLANTILLAS } from "@/lib/oportunidades/plantillas";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const p = await resolverPlantilla((await params).id);
  return p
    ? { title: `Plan para emprender · ${p.nombre}`, description: `Cinco decisiones para validar y empezar ${p.nombre}.` }
    : { title: "Plan de emprendedor no encontrado" };
}

export function generateStaticParams() {
  return PLANTILLAS.map((p) => ({ id: p.id }));
}

export default async function PaginaEmprender({ params }: { params: Promise<{ id: string }> }) {
  const p = await resolverPlantilla((await params).id);
  if (!p) notFound();
  const insumo = insumoPlanDe(p, economiaDe(p));
  const { senal } = await senalDe(p);

  return (
    <div className="inv-pagina mt-pagina">
      <header className="inv-hero inv-hero-land inv-hero-compacto">
        <div className="contenedor">
          <p className="sala-kicker">Plan de emprendedor · {p.categoria}</p>
          <h1>Tu camino para empezar: {p.nombre}</h1>
          <p className="inv-bajada">Si hoy buscas trabajo, emprender también es un camino, y no tienes que lanzarte a ciegas. Estos cinco pasos te ayudan a saber, antes de gastar, si habría personas que te compren y si tú puedes cumplir lo que necesitan. No tienes que vender nada para saberlo.</p>
        </div>
      </header>
      <div className="contenedor inv-land-cuerpo">
        {senal.fuerza === "ninguna" ? <p className="mt-aviso">Hoy no hay noticias recientes que respalden esta necesidad. Puedes usar el plan para explorar, pero no hay evidencia de que haga falta.</p> : null}
        <PlanEmprender insumo={insumo} />
        <AvisoCorto />
        <p className="inv-volver"><Link href={`/inversion/oportunidades/${p.id}`}>← Volver al fundamento de esta oportunidad</Link></p>
      </div>
    </div>
  );
}
