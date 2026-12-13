import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AvisoCorto } from "@/components/inversion/AvisoInversion";
import { Etiq } from "@/components/motor/Etiq";
import { HaceTiempo } from "@/components/oportunidades/HaceTiempo";
import { ESTADOS, NOTA_ESTADOS } from "@/lib/motor/contenido";
import { clp, numero } from "@/lib/motor/formato";
import { canalesCaptacion, clientesObjetivo } from "@/lib/oportunidades/captacion";
import { economiaDe } from "@/lib/oportunidades/economia";
import { senalDe } from "@/lib/oportunidades/fuentes";
import { insumoPlanDe, textoUmbral } from "@/lib/oportunidades/plan";
import { PLANTILLAS, plantillaPorId } from "@/lib/oportunidades/plantillas";
import { NOMBRE_FUERZA } from "@/lib/oportunidades/senales";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const p = plantillaPorId((await params).id);
  return p ? { title: `${p.nombre} · Oportunidades`, description: p.resumen } : { title: "Oportunidad no encontrada" };
}

export function generateStaticParams() {
  return PLANTILLAS.map((p) => ({ id: p.id }));
}

const ESC = [
  { id: "adverso", nombre: "Si sale peor" },
  { id: "central", nombre: "Lo esperado" },
  { id: "favorable", nombre: "Si sale mejor" },
] as const;

const meses = (n: number | null, h: number) => (n === null ? `No en ${h} meses` : n === 0 ? "—" : `${n} meses`);
const SERVICIOS_GRATUITOS = [
  {
    nombre: "Mi Empresa en un Día / portal emprendedor SII",
    texto: "Orientación gratuita para formalizar, iniciar actividades y conocer obligaciones. Revisa qué trámites tienen costo.",
    href: "https://www.sii.cl/portales/emprendedor/",
  },
  {
    nombre: "SENCE",
    texto: "Consulta cursos y capacitación disponibles; no todos son gratuitos y la oferta cambia.",
    href: "https://www.sence.gob.cl",
  },
] as const;

export default async function PaginaOportunidad({ params }: { params: Promise<{ id: string }> }) {
  const p = plantillaPorId((await params).id);
  if (!p) notFound();
  const [{ senal, actualizado, fuenteDisponible }, e] = [await senalDe(p), economiaDe(p)];
  const r = e.resultado;
  const s = e.supuestos;
  const central = r.escenarios.central.resumen;
  const est = ESTADOS[r.evidencia.estado];
  const extra = Math.max(0, e.capitalTotal - e.inversion.tipico);
  const idea = `/inversion/motor/rapido?oportunidad=${p.id}`;
  const objetivos = clientesObjetivo(p.quienCompra);
  const canales = canalesCaptacion(p);
  const equilibrio = central.beUnidades === null ? null : Math.ceil(central.beUnidades);
  const insumo = insumoPlanDe(p, e);
  const emprender = `/inversion/oportunidades/${p.id}/emprender`;

  return (
    <div className="inv-pagina mt-pagina">
      <header className="inv-hero inv-hero-land inv-hero-compacto">
        <div className="contenedor">
          <p className="sala-kicker">Oportunidades · {p.categoria}</p>
          <h1>{p.nombre}</h1>
          <p className="inv-bajada">{p.resumen}</p>
        </div>
      </header>

      <div className="contenedor inv-land-cuerpo op-detalle">
        <div className="op-emprender-inicio">
          <Link className="btn inv-btn inv-btn-auto op-emprender-btn" href={emprender}>Voy a emprender con este negocio</Link>
          <p className="mt-ayuda">Abre una página separada con cinco decisiones, seguimiento y descarga PDF.</p>
        </div>
        <section className="mt-tarjeta" aria-labelledby="op-1">
          <h2 id="op-1">1 · Por qué se necesita ahora <span className={`op-fuerza op-fuerza-${senal.fuerza}`}>{NOMBRE_FUERZA[senal.fuerza]}</span></h2>
          {senal.noticias.length ? (
            <>
              <p><Etiq e="OBSERVED" /> {senal.noticias.length} {senal.noticias.length === 1 ? "noticia reciente" : "noticias recientes"} de {senal.nMedios} {senal.nMedios === 1 ? "medio" : "medios"} apuntan en esta dirección:</p>
              <ul className="pan-lista op-noticias">
                {senal.noticias.map((n) => (
                  <li key={n.url}>
                    <a href={n.url} target="_blank" rel="noopener noreferrer">
                      <span className="pan-titulo">{n.titulo}</span>
                      <small>{n.fuente}{n.fecha ? <> · <HaceTiempo desde={n.fecha} /></> : null}</small>
                    </a>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mt-aviso">{fuenteDisponible ? "No encontré noticias recientes que apunten a esta necesidad. Aparece como idea de referencia, sin señal actual: antes de avanzar, verifica por tu cuenta si hoy existe la demanda." : "No pude consultar las noticias ahora, así que no sé si hoy hay señal. Aparece como idea de referencia; vuelve a intentar en unos minutos."}</p>
          )}
          <p><Etiq e="DERIVED" /> <b>Cómo se conecta con una necesidad:</b> {p.porQue}</p>
          <p className="mt-ayuda">Las noticias muestran qué está pasando. La conexión con una oportunidad es una inferencia para comprobar con personas reales, en el plan de emprender. Los titulares los encuentra una regla automática; léelos completos antes de decidir.{actualizado ? <> Noticias consultadas <HaceTiempo desde={actualizado} />.</> : null}</p>
        </section>

        <section className="mt-tarjeta" aria-labelledby="op-2">
          <h2 id="op-2">2 · A quién vas a buscar</h2>
          <p className="op-clientes-intro">Estos son los clientes a los que puedes llamar o escribir, antes de constituir la empresa:</p>
          <ul className="op-clientes">{objetivos.map((x) => <li key={x}>{x}</li>)}</ul>
          <p><b>Primera prueba:</b> {p.captacion}</p>
          {senal.noticias[0] ? (
            <p className="op-evidencia-cliente">
              <b>Señal reciente que respalda la necesidad:</b>{" "}
              <a href={senal.noticias[0].url} target="_blank" rel="noopener noreferrer">{senal.noticias[0].titulo}</a>{" "}
              <small>({senal.noticias[0].fuente})</small>
            </p>
          ) : (
            <p className="mt-ayuda">No encontré una noticia reciente que identifique al cliente: esta lista es una estimación basada en el tipo de negocio. Valida por tu cuenta antes de contactar.</p>
          )}
          <details className="mt-avanzado op-plan-detalle">
            <summary>Ver dónde buscar, cómo contactar y validar</summary>
            <div className="op-plan-captacion">
              <div>
                <small>Dónde buscar</small>
                <ul className="mt-vineta">
                  {p.fuentes.slice(0, 3).map((f) => (
                    <li key={f.href}>{f.href.startsWith("/") ? <Link href={f.href}>{f.texto}</Link> : <a href={f.href} target="_blank" rel="noopener noreferrer">{f.texto}</a>}</li>
                  ))}
                </ul>
              </div>
              <div>
                <small>Cómo contactar</small>
                <ul className="mt-vineta">{canales.map((x) => <li key={x}>{x}</li>)}</ul>
              </div>
              <div>
                <small>Prueba de captación</small>
                <p>{p.captacion}</p>
              </div>
            </div>
            <p className="mt-ayuda">No mostramos nombres ni correos no verificados. Usa los contactos oficiales de las fuentes, confirma identidad y vigencia, y evita enviar mensajes masivos.</p>
          </details>
        </section>

        <section className="mt-tarjeta" aria-labelledby="op-3">
          <h2 id="op-3">3 · Qué le ofrecerías</h2>
          <p>{p.queHacer}</p>
          <p className="mt-ayuda">Esta es la primera oferta, la que puedes probar con un cliente. La empresa completa viene después, si alguien la quiere y los números cierran.</p>
          <h3 className="mt-subtitulo">Habilidades que necesitas</h3>
          <ul className="mt-vineta">{p.habilidades.map((h) => <li key={h}>{h}</li>)}</ul>
          {p.inicioSinCapital ? <p className="mt-ayuda"><b>Inicio sin capital:</b> puedes empezar usando herramientas propias; todavía hay costos de constitución, permisos, formación o materiales.</p> : null}
        </section>

        <section className="mt-tarjeta" aria-labelledby="op-4">
          <h2 id="op-4">4 · Qué tendrías que invertir</h2>
          <p className="mt-ayuda">Son cifras de referencia para saber qué preguntar: cuánto pagarían y cuántos te comprarían. Reemplázalas con presupuestos de tu zona. Si las respuestas no alcanzan el punto de equilibrio del paso 5, todavía no corresponde constituir.</p>
          <div className="mt-tabla-scroll">
            <table className="mt-tabla">
              <caption className="mt-sr">Desglose de la inversión inicial</caption>
              <thead><tr><th scope="col">En qué se gasta</th><th scope="col">Mínimo</th><th scope="col">Típico</th><th scope="col">Alto</th></tr></thead>
              <tbody>
                {p.inversion.map((i) => (
                  <tr key={i.item}>
                    <th scope="row">{i.item}{i.nota ? <small className="op-nota">{i.nota}</small> : null}</th>
                    <td>{clp(i.bajo)}</td><td>{clp(i.tipico)}</td><td>{clp(i.alto)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><th scope="row">Inversión inicial total</th><td>{clp(e.inversion.bajo)}</td><td>{clp(e.inversion.tipico)}</td><td>{clp(e.inversion.alto)}</td></tr></tfoot>
            </table>
          </div>
          <ul className="mt-fichas" aria-label="Dinero necesario">
            <li><small>Inversión inicial típica</small><b>{clp(e.inversion.tipico)}</b></li>
            <li><small>Para sostener los primeros meses <Etiq e="DERIVED" /></small><b>{clp(extra)}</b></li>
            <li><small>Dinero total necesario</small><b>{clp(e.capitalTotal)}</b></li>
          </ul>
          <p className="mt-ayuda">«Para sostener los primeros meses» lo calcula el motor: gastos fijos, cobros y pagos a crédito y un arranque gradual de las ventas, hasta que el negocio se sostiene solo.</p>
          <details className="mt-avanzado">
            <summary>Qué necesitas para operar</summary>
            <ul className="mt-vineta">{p.permisos.map((x) => <li key={x}>{x}</li>)}</ul>
            <h3 className="mt-subtitulo">Riesgos a tener presentes</h3>
            <ul className="mt-vineta">{p.riesgos.map((x) => <li key={x}>{x}</li>)}</ul>
          </details>
          <details className="mt-avanzado">
            <summary>Comprobaciones extra y fuentes oficiales</summary>
            <p className="mt-ayuda">El orden para empezar está en el plan de emprender. Aquí queda material de apoyo.</p>
            <ol className="mt-vineta op-pasos">{p.validar.map((x) => <li key={x}>{x}</li>)}</ol>
            <h3 className="mt-subtitulo">Fuentes oficiales</h3>
            <ul className="mt-vineta">
              {p.fuentes.map((f) => (
                <li key={f.href}>{f.href.startsWith("/") ? <Link href={f.href}>{f.texto}</Link> : <a href={f.href} target="_blank" rel="noopener noreferrer">{f.texto}</a>}</li>
              ))}
            </ul>
          </details>
          <details className="mt-avanzado">
            <summary>Servicios estatales gratuitos para empezar</summary>
            <p className="mt-ayuda">La orientación puede ser gratuita, pero no todos los trámites, cursos o permisos lo son. Revisa requisitos, vigencia y costos en la fuente oficial.</p>
            <ul className="mt-vineta">
              {SERVICIOS_GRATUITOS.map((s) => (
                <li key={s.href}><a href={s.href} target="_blank" rel="noopener noreferrer"><b>{s.nombre}</b>: {s.texto}</a></li>
              ))}
            </ul>
          </details>
        </section>

        <section className="mt-tarjeta op-cta" aria-labelledby="op-5">
          <h2 id="op-5">5 · ¿Es rentable para ti?</h2>
          <p>La noticia no decide la rentabilidad. Estos números sirven para decidir si sigues, cuando los compares con lo que te digan los clientes del paso 2.</p>
          <p><Etiq e="ASSUMPTION" /> {textoUmbral(insumo)} {equilibrio === null ? "Mientras tus costos reales no dejen margen para los gastos fijos, constituir la empresa puede esperar." : "Si en las conversaciones nadie pagaría cerca de ese precio, o no aparece ese volumen, los números no cierran y constituir la empresa puede esperar."}</p>
          <ul className="op-cta-resumen">
            <li><small>Ganancia mensual de referencia</small><b>{clp(e.gananciaMensual)}</b></li>
            <li><small>Dinero total necesario</small><b>{clp(e.capitalTotal)}</b></li>
            <li><small>Recuperas la inversión</small><b>{meses(e.mesesRecuperacion, s.horizonteMeses)}</b></li>
          </ul>
          <div className="op-emprender-acciones">
            <Link className="btn inv-btn inv-btn-auto op-emprender-btn" href={emprender}>Voy a emprender con este negocio</Link>
            <Link className="btn inv-btn inv-btn-auto" href={idea}>Evaluar mi rentabilidad con mis números</Link>
          </div>
          <details className="mt-avanzado">
            <summary>Ver los fundamentos de estos números <Etiq e="FORECAST" /></summary>
            <div className={`mt-veredicto mt-veredicto-${est.tono}`}>
              <p className="mt-sobre">Estado de la evidencia</p>
              <h3>{est.titulo}</h3>
              <p>Las noticias muestran una necesidad, pero ninguna prueba que alguien vaya a comprarte a este precio. Por eso la demanda se trata como un supuesto y el estado no pasa de «requiere validación». {NOTA_ESTADOS}</p>
            </div>
            <ul className="mt-fichas" aria-label="Cifras clave del caso esperado">
              <li><small>Punto de equilibrio</small><b>{central.beUnidades === null ? "No existe" : `${numero(Math.ceil(central.beUnidades))} ${p.modelo.unidadPlural} al mes`}</b></li>
              <li><small>Ventas supuestas, cuando esté andando</small><b>{numero(p.modelo.unidadesMes)} {p.modelo.unidadPlural} al mes</b></li>
              <li><small>Ganancia mensual estable, antes de impuestos</small><b className={e.gananciaMensual < 0 ? "mt-falta" : undefined}>{clp(e.gananciaMensual)}</b></li>
              <li><small>Recuperas la inversión en</small><b>{meses(e.mesesRecuperacion, s.horizonteMeses)}</b></li>
            </ul>
            <div className="mt-tabla-scroll">
              <table className="mt-tabla">
                <caption className="mt-caption">Tres caminos posibles a {s.horizonteMeses} meses <Etiq e="FORECAST" /> · «peor» y «mejor» son porcentajes de ventas de partida <Etiq e="ASSUMPTION" /></caption>
                <thead><tr><th scope="col">Caso</th><th scope="col">Dinero que necesitas</th><th scope="col">Recuperas en</th><th scope="col">Caja al final</th></tr></thead>
                <tbody>
                  {ESC.map((x) => {
                    const m = r.escenarios[x.id].resumen;
                    return <tr key={x.id}><th scope="row">{x.nombre}</th><td>{clp(m.capitalRequerido)}</td><td>{meses(m.mesesRecuperacion, s.horizonteMeses)}</td><td>{clp(m.cajaFinal)}</td></tr>;
                  })}
                </tbody>
              </table>
            </div>
            {r.evidencia.condiciones.length ? (
              <div>
                <h3 className="mt-subtitulo">Qué tendría que pasar</h3>
                <ul className="mt-vineta">{r.evidencia.condiciones.map((c) => <li key={c}>{c}</li>)}</ul>
              </div>
            ) : null}
            <details className="mt-avanzado">
              <summary>Los supuestos detrás de estas cifras <Etiq e="ASSUMPTION" /></summary>
              <ul className="mt-vineta">
                <li>Precio de cada {p.modelo.unidad}: {clp(p.modelo.precio)}.</li>
                <li>Costo de producir o comprar lo que vendes: {p.modelo.costoVariablePct} % del precio.</li>
                <li>Gastos fijos al mes: {clp(p.modelo.costosFijos)}.</li>
                <li>Meses hasta vender al ritmo normal: {p.modelo.mesesRampa}.</li>
                <li>Cobras a {p.modelo.diasCobro} días y pagas a proveedores a {p.modelo.diasPago} días.</li>
                <li>Impuestos: no incluidos (consulta a un contador).</li>
              </ul>
              <p className="mt-ayuda">Son valores genéricos para este tipo de negocio. Los tuyos serán distintos: cámbialos en «Evaluar con mis números».</p>
            </details>
          </details>
          <p className="mt-ayuda">La estimación es educativa y no garantiza resultado.</p>
        </section>

        <AvisoCorto />
        <p className="inv-volver"><Link href="/inversion/oportunidades">← Todas las oportunidades</Link></p>
      </div>
    </div>
  );
}
