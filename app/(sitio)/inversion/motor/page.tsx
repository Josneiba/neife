import type { Metadata } from "next";
import Link from "next/link";
import { Icono } from "@/components/Iconos";
import { AvisoCorto } from "@/components/inversion/AvisoInversion";
import { FormNegocio } from "@/components/motor/FormNegocio";
import { usuarioActual } from "@/lib/auth";
import { ESTADOS, MOTOR } from "@/lib/motor/contenido";
import { fechaCreado } from "@/lib/motor/formato";
import { cuentaPuedeUsarMotor } from "@/lib/motor/acceso";
import { MAX_NEGOCIOS, listarNegocios } from "@/lib/motor/servicio";

export const metadata: Metadata = {
  title: "Motor de negocios",
  description: "Evalúa un negocio con escenarios y punto de equilibrio, y compara lo que estimaste con lo que realmente pasó para mejorar cada estudio. Educativo: no promete resultados.",
};

export default async function PaginaMotor() {
  const u = await usuarioActual();
  const habilitado = !!u && cuentaPuedeUsarMotor(u.estado, u.emailVerificado);
  const negocios = habilitado ? await listarNegocios(u.id) : [];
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
        {!u ? (
          <section className="mt-tarjeta mt-acceso">
            <Icono nombre="escudo" tam={26} />
            <h2>Ingresa para guardar tus estudios</h2>
            <p>El motor compara lo que estimaste con lo que realmente pasó, así que necesita guardar tus datos en tu cuenta (cifrados y privados).</p>
            <div className="mt-acciones">
              <Link className="btn inv-btn inv-btn-auto" href="/ingresar?siguiente=/inversion/motor">Ingresar</Link>
              <Link className="btn inv-btn inv-btn-auto hub-sec" href="/registro">Crear cuenta</Link>
            </div>
          </section>
        ) : !habilitado ? (
          <section className="mt-tarjeta mt-acceso">
            <h2>Verifica tu correo para usar el motor</h2>
            <p>Para guardar datos de tu negocio necesitamos que tu cuenta esté activa y con el correo verificado.</p>
            <Link className="btn inv-btn inv-btn-auto" href="/cuenta">Ir a mi cuenta</Link>
          </section>
        ) : (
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
        <AvisoCorto />
        <p className="inv-volver"><Link href="/inversion">← Volver a Inversión</Link></p>
      </div>
    </div>
  );
}
