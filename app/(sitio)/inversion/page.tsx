import type { Metadata } from "next";
import Link from "next/link";
import { Icono } from "@/components/Iconos";
import { AvisoCorto } from "@/components/inversion/AvisoInversion";
import { LANDING_INVERSION as L } from "@/lib/inversion/contenido";

export const metadata: Metadata = {
  title: "Inversión",
  description: "Mide si tu meta de inversión es realista con datos históricos y un escenario prudente. Herramienta educativa, sin comisiones y sin guardar lo que escribes.",
};

export default function LandingInversion() {
  return (
    <div className="inv-pagina">
      <header className="inv-hero inv-hero-land">
        <div className="contenedor">
          <Icono nombre="tendencia" tam={34} />
          <h1>{L.titulo}</h1>
          <p className="inv-bajada">{L.bajada}</p>
          <Link href="/inversion/simulador" className="btn inv-btn inv-btn-auto">Abrir el simulador</Link>
        </div>
      </header>

      <div className="contenedor inv-land-cuerpo">
        <section aria-labelledby="inv-land-como">
          <h2 id="inv-land-como">Cómo funciona</h2>
          <ol className="inv-land-pasos">
            {L.pasos.map((p, i) => (
              <li key={p.titulo}>
                <span className="inv-land-num">{i + 1}</span>
                <h3>{p.titulo}</h3>
                <p>{p.texto}</p>
              </li>
            ))}
          </ol>
        </section>

        <ul className="inv-land-puntos" aria-label="Qué incluye">
          {L.puntos.map((t) => (
            <li key={t}><Icono nombre="check" tam={16} />{t}</li>
          ))}
        </ul>

        <AvisoCorto />
        <p className="inv-volver">
          ¿Buscabas orientación legal? <Link href="/casos">Ir a casos legales</Link>.
        </p>
      </div>
    </div>
  );
}
