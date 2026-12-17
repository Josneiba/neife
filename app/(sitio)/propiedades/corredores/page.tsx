import type { Metadata } from "next";
import Link from "next/link";
import { AvisoLegal } from "@/components/propiedades/herramientas/AvisoLegal";
import { MarcaEditor } from "@/components/propiedades/herramientas/MarcaEditor";
import { herramientasDeGrupo, URL_HERRAMIENTA } from "@/lib/propiedades/herramientas/catalogo";

export const metadata: Metadata = {
  title: "Para corredores de propiedades",
  description: "Propuesta de captación, informe de valor, contrato de corretaje, comisión compartida y protocolo de verificación, con tu marca en cada PDF.",
};

export default function PaginaCorredores() {
  const lista = herramientasDeGrupo("corredores");
  return (
    <div className="contenedor pr-pagina">
      <h1>Para corredores</h1>
      <p className="pr-seccion-bajada">Tu marca en cada PDF y las herramientas que más reclamos y dudas evitan: contratos claros, cifras con fuente y cuidado de los datos de tus clientes.</p>
      <MarcaEditor />
      <h2>Tus herramientas</h2>
      <ul className="pr-tarjetas">
        {lista.map((h) => (
          <li key={h.id}>
            <Link href={URL_HERRAMIENTA(h)} className="pr-tarjeta">
              <strong>{h.tituloEnGrupo}</strong>
              <span>{h.ayuda}</span>
            </Link>
          </li>
        ))}
      </ul>
      <AvisoLegal />
    </div>
  );
}
