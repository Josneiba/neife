import type { Metadata } from "next";
import Link from "next/link";
import { AvisoCorto } from "@/components/inversion/AvisoInversion";
import { ListaOportunidades } from "@/components/oportunidades/ListaOportunidades";

export const metadata: Metadata = {
  title: "Oportunidades de negocio en Chile",
  description: "Negocios y servicios que se necesitan ahora en Chile, detectados en noticias recientes, con su fundamento, la inversión inicial de referencia y la rentabilidad estimada. Educativo: no promete resultados.",
};

export default function PaginaOportunidades() {
  return (
    <div className="inv-pagina mt-pagina">
      <header className="inv-hero inv-hero-land inv-hero-compacto">
        <div className="contenedor">
          <p className="sala-kicker">Inversión · Oportunidades</p>
          <h1>Qué se necesita ahora en Chile</h1>
          <p className="inv-bajada">Leemos noticias recientes y detectamos qué negocios o servicios se están haciendo necesarios. Toca una para ver a quién le venderías, si los números de referencia cierran y cómo empezar a comprobarlo.</p>
        </div>
      </header>
      <div className="contenedor inv-land-cuerpo">
        <ListaOportunidades />
        <AvisoCorto />
        <p className="inv-volver"><Link href="/inversion">← Volver a Inversión</Link></p>
      </div>
    </div>
  );
}
