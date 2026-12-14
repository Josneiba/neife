import type { Metadata } from "next";
import Link from "next/link";
import { AvisoCorto } from "@/components/inversion/AvisoInversion";
import { EstimadorRapido } from "@/components/motor/EstimadorRapido";
import { cargarContextoSii } from "@/lib/motor/estadisticas";
import { resolverPlantilla } from "@/lib/descubrimiento/resolver";
import { economiaDe } from "@/lib/oportunidades/economia";

export const metadata: Metadata = {
  title: "Estimación rápida de un negocio",
  description: "Cuenta tu idea con tus palabras y mira en segundos si los números cierran: punto de equilibrio, dinero necesario y tres escenarios. Incluye contexto oficial del SII sin confundirlo con utilidad. No necesitas cuenta.",
};

export default async function PaginaRapido({ searchParams }: { searchParams: Promise<{ oportunidad?: string }> }) {
  const p = await resolverPlantilla((await searchParams).oportunidad);
  const oportunidad = p ? { id: p.id, nombre: p.nombre, idea: p.idea, sugerencias: economiaDe(p).sugerencias } : undefined;
  const contextoSii = cargarContextoSii();
  return (
    <div className="inv-pagina mt-pagina">
      <header className="inv-hero inv-hero-land inv-hero-compacto">
        <div className="contenedor">
          <p className="sala-kicker">Inversión · Motor de negocios</p>
          <h1>Estimación rápida</h1>
          <p className="inv-bajada">Cuenta tu idea con tus palabras, pon tus números y ve el resultado al tiro. Tú decides cada dato; las referencias genéricas se muestran aparte del contexto oficial del SII, y no necesitas cuenta.</p>
        </div>
      </header>
      <div className="contenedor inv-land-cuerpo">
        <EstimadorRapido oportunidad={oportunidad} contextoSii={contextoSii} />
        <AvisoCorto />
        <p className="inv-volver"><Link href="/inversion/motor">← Volver al motor de negocios</Link></p>
      </div>
    </div>
  );
}
