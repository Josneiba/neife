import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AvisoCorto } from "@/components/inversion/AvisoInversion";
import { PlanEmprender } from "@/components/oportunidades/PlanEmprender";
import { economiaDe } from "@/lib/oportunidades/economia";
import { insumoPlanDe } from "@/lib/oportunidades/plan";
import { PLANTILLAS, plantillaPorId } from "@/lib/oportunidades/plantillas";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const p = plantillaPorId((await params).id);
  return p
    ? { title: `Plan para emprender · ${p.nombre}`, description: `Cinco decisiones para validar y empezar ${p.nombre}.` }
    : { title: "Plan de emprendedor no encontrado" };
}

export function generateStaticParams() {
  return PLANTILLAS.map((p) => ({ id: p.id }));
}

export default async function PaginaEmprender({ params }: { params: Promise<{ id: string }> }) {
  const p = plantillaPorId((await params).id);
  if (!p) notFound();
  const insumo = insumoPlanDe(p, economiaDe(p));

  return (
    <div className="inv-pagina mt-pagina">
      <header className="inv-hero inv-hero-land inv-hero-compacto">
        <div className="contenedor">
          <p className="sala-kicker">Plan de emprendedor · {p.categoria}</p>
          <h1>Tu camino para empezar: {p.nombre}</h1>
          <p className="inv-bajada">Cinco decisiones claras. Primero valida a personas reales; constituye solo cuando la demanda, el precio y el capital sí cierran.</p>
        </div>
      </header>
      <div className="contenedor inv-land-cuerpo">
        <PlanEmprender insumo={insumo} />
        <AvisoCorto />
        <p className="inv-volver"><Link href={`/inversion/oportunidades/${p.id}`}>← Volver al fundamento de esta oportunidad</Link></p>
      </div>
    </div>
  );
}
