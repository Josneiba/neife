import type { Metadata } from "next";
import Link from "next/link";
import { AvisoCorto } from "@/components/inversion/AvisoInversion";
import { FormNegocio } from "@/components/motor/FormNegocio";
import { duenoActual } from "@/lib/motor/dueno";
import { ESTADOS, MOTOR } from "@/lib/motor/contenido";
import { fechaCreado } from "@/lib/motor/formato";
import { MAX_NEGOCIOS, listarNegocios } from "@/lib/motor/servicio";

export const metadata: Metadata = {
  title: "Motor de negocios",
  description: "Evalúa un negocio con escenarios y punto de equilibrio, y compara lo que estimaste con lo que realmente pasó para mejorar cada estudio. Educativo: no promete resultados.",
};

export default async function PaginaMotor() {
  const dueno = await duenoActual();
  const negocios = dueno !== null ? await listarNegocios(dueno) : [];
  return (
    <div className="inv-pagina mt-pagina">
      <header className="inv-hero inv-hero-land inv-hero-compacto">
        <div className="contenedor">
          <p className="sala-kicker">Inversión · Motor de negocios</p>
          <h1>{MOTOR.titulo}</h1>
          <p className="inv-bajada">{MOTOR.bajada}</p>
        </div>
      </header>

      <div className="contenedor inv-land-cuerpo">
        <ul className="mt-caminos" aria-label="Cómo quieres empezar">
          <li className="mt-camino mt-camino-principal">
            <h2><Link href="/inversion/motor/rapido" className="hub-total">Estimación rápida</Link></h2>
            <p>Cuenta tu idea con tus palabras, pon tus números y mira el resultado en segundos. No necesitas cuenta; muestra contexto oficial del SII separado de las referencias genéricas.</p>
            <span className="btn inv-btn inv-btn-auto" aria-hidden="true">Empezar ahora</span>
          </li>
          <li className="mt-camino">
            <h2><a href="#mt-completo" className="hub-total">Estudio completo y seguimiento</a></h2>
            <p>Todos los datos uno por uno, escenarios editables y comparación con lo que realmente vendes. Se guarda en este navegador, sin cuenta.</p>
            <span className="btn inv-btn inv-btn-auto hub-sec" aria-hidden="true">Ver mis negocios</span>
          </li>
        </ul>
        <div id="mt-completo" />
        {(
          <div className="mt-doble">
            <section className="mt-tarjeta" aria-labelledby="mt-mis">
              <h2 id="mt-mis">Tus negocios</h2>
              {negocios.length === 0 ? (
                <p className="inv-sub">Todavía no tienes ninguno. Crea el primero para hacer un estudio.</p>
              ) : (
                <ul className="mt-lista">
                  {negocios.map((n) => (
                    <li key={n.id}>
                      <Link href={`/inversion/motor/${n.id}`} className="mt-lista-enlace">
                        <b>{n.nombre}</b>
                        <small>
                          {n.rubro ? `${n.rubro} · ` : ""}{n.modo === "existente" ? "ya opera" : "aún no abre"} · creado {fechaCreado(n.creadoEn)}
                        </small>
                        <small>
                          {n.estudios} {n.estudios === 1 ? "estudio" : "estudios"}
                          {n.ultimoEstado ? ` · último: ${ESTADOS[n.ultimoEstado].titulo}` : ""}
                          {n.mesesReales ? ` · ${n.mesesReales} ${n.mesesReales === 1 ? "mes real cargado" : "meses reales cargados"}` : ""}
                        </small>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {negocios.length >= MAX_NEGOCIOS ? <p className="mt-ayuda">Llegaste al máximo de {MAX_NEGOCIOS} negocios.</p> : null}
            </section>
            {negocios.length < MAX_NEGOCIOS ? (
              <section className="mt-tarjeta" aria-labelledby="mt-nuevo">
                <h2 id="mt-nuevo">Crear un negocio</h2>
                <FormNegocio />
              </section>
            ) : null}
          </div>
        )}
        <p className="mt-ayuda">No necesitas cuenta. Tus negocios quedan guardados (cifrados) y atados a este navegador: si borras las cookies, no podrás reabrirlos. Dentro de cada negocio puedes descargar una copia (JSON).</p>

        <details className="mt-plegable">
          <summary>Cómo funciona, principios y lo que el motor no hace</summary>
          <section className="mt-tarjeta" aria-labelledby="mt-como">
            <h2 id="mt-como">Cómo funciona</h2>
            <ol className="mt-pasos">
              <li><b>Estudia.</b> Ingresas precio, costos, inversión y cuánto crees vender. El motor calcula tres escenarios, tu punto de equilibrio y qué supuesto pesa más.</li>
              <li><b>Opera y registra.</b> Cada mes cargas lo que realmente vendiste y gastaste.</li>
              <li><b>Compara y aprende.</b> El motor mide cuánto se alejó cada estimación de la realidad y te sugiere cómo corregir el próximo estudio. Tú decides si aplicarlo.</li>
            </ol>
          </section>

          <ul className="mt-principios" aria-label="Principios del motor">
            {MOTOR.principios.map((p) => (
              <li key={p.titulo}><h3>{p.titulo}</h3><p>{p.texto}</p></li>
            ))}
          </ul>

          <section className="mt-tarjeta" aria-labelledby="mt-lim">
            <h2 id="mt-lim">Lo que el motor no hace</h2>
            <ul className="mt-vineta">{MOTOR.limites.map((l) => <li key={l}>{l}</li>)}</ul>
          </section>
        </details>
        <AvisoCorto />
        <p className="inv-volver"><Link href="/inversion">← Volver a Inversión</Link></p>
      </div>
    </div>
  );
}
