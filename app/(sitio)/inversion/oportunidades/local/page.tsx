import type { Metadata } from "next";
import Link from "next/link";
import { AvisoCorto } from "@/components/inversion/AvisoInversion";
import { VerificadorLocal } from "@/components/oportunidades/VerificadorLocal";

export const metadata: Metadata = {
  title: "¿Está saturada tu zona? · Oportunidades",
  description: "Busca negocios cercanos registrados en OpenStreetMap y evalúa un escenario con tus propias cifras. Los datos pueden ser incompletos y no prometen resultados.",
};

export default function PaginaLocal() {
  return (
    <div className="inv-pagina mt-pagina">
      <header className="inv-hero inv-hero-land inv-hero-compacto">
        <div className="contenedor">
          <p className="sala-kicker">Inversión · Oportunidades</p>
          <h1>¿Está saturada tu zona?</h1>
          <p className="inv-bajada">Escribe el negocio y la zona para revisar registros cercanos en OpenStreetMap. Compara la oferta visible y, si ya tienes cifras propias, prueba un escenario de rentabilidad antes de arrendar o comprar.</p>
        </div>
      </header>
      <div className="contenedor inv-land-cuerpo op-detalle">
        <section className="mt-tarjeta" aria-labelledby="op-local-1">
          <h2 id="op-local-1">Verificador de saturación local</h2>
          <VerificadorLocal />
        </section>
        <section className="mt-tarjeta" aria-labelledby="op-local-2">
          <h2 id="op-local-2">Qué puede y qué no puede decirte</h2>
          <ul className="mt-vineta">
            <li><b>Negocios encontrados:</b> registros que coinciden con la categoría y radio elegidos en OpenStreetMap; no es un censo y puede faltar competencia.</li>
            <li><b>Sin resultados:</b> significa que no aparecieron registros coincidentes, no que la zona esté vacía ni que exista demanda.</li>
            <li><b>Rentabilidad:</b> el escenario se calcula solo con las cifras que ingreses; no son las ganancias de los competidores.</li>
          </ul>
          <p className="mt-ayuda">OpenStreetMap puede estar incompleto o desactualizado y no contiene reseñas ni utilidades de cada local. Confirma la vigencia con los negocios y la demanda con clientes reales. Para revisar oportunidades respaldadas por señales recientes, visita las <Link href="/inversion/oportunidades">oportunidades</Link>.</p>
        </section>
        <AvisoCorto />
        <p className="inv-volver"><Link href="/inversion/oportunidades">← Todas las oportunidades</Link></p>
      </div>
    </div>
  );
}
