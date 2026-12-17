import type { Metadata } from "next";
import Link from "next/link";
import { Icono } from "@/components/Iconos";
import { LANDING_PROPIEDADES as L } from "@/lib/propiedades/contenido";

export const metadata: Metadata = {
  title: "Propiedades",
  description: "Administra un arriendo: pagos, contrato y mantenciones en un solo lugar, para propietarios, arrendatarios y corredores.",
};

/** Landing de la sección Propiedades. El panel vive en /propiedades/panel. */
export default function LandingPropiedades() {
  return (
    <>
      <header className="prop-hero">
        <div className="contenedor">
          <Icono nombre="edificio" tam={34} />
          <h1>{L.titulo}</h1>
          <p className="prop-bajada">{L.bajada}</p>
          <Link href="/propiedades/panel" className="btn btn-propiedades">Entrar a Propiedades</Link>
        </div>
      </header>

      <section className="contenedor prop-cuerpo" aria-labelledby="t-roles">
        <h2 id="t-roles">¿Cómo la usarías?</h2>
        <div className="prop-roles">
          {L.roles.map((r) => (
            <article key={r.titulo} className="prop-rol">
              <h3>{r.titulo}</h3>
              <p>{r.texto}</p>
              <ul className="lista-check">
                {r.puntos.map((t) => (
                  <li key={t}><Icono nombre="check" tam={16} />{t}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
        <aside className="pr-siguiente" aria-labelledby="t-herramientas">
          <h2 id="t-herramientas">¿Vas a arrendar, comprar o vender?</h2>
          <p>Explora 27 herramientas abiertas para calcular costos, revisar contratos, organizar visitas y mucho más.</p>
          <Link href="/propiedades/herramientas" className="pr-btn">Explorar herramientas</Link>
        </aside>
        <p className="prop-cierre">
          ¿Buscabas otra sección? <Link href="/casos">Casos legales</Link> · <Link href="/inversion">Inversión</Link>
        </p>
      </section>
    </>
  );
}
