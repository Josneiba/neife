import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Etiq } from "@/components/motor/Etiq";
import { FormReales } from "@/components/motor/FormReales";
import { GraficoComparacion } from "@/components/motor/GraficoComparacion";
import { eliminarNegocioAccion } from "@/lib/acciones/motor";
import { ESTADOS, NOMBRE_METRICA, NOMBRE_TIPO } from "@/lib/motor/contenido";
import { diagnosticar } from "@/lib/motor/diagnostico";
import { clp, conSigno, fechaCreado, numero, periodoCorto, porcentaje } from "@/lib/motor/formato";
import { periodoDe, sumarMeses } from "@/lib/motor/periodos";
import { requerirUsuarioMotor } from "@/lib/motor/acceso";
import { aprendizajeDe, listarEstudios, listarReales, obtenerNegocio } from "@/lib/motor/servicio";
import type { MetricaPrediccion } from "@/lib/motor/tipos";

export const metadata: Metadata = { title: "Negocio · Motor de negocios", robots: { index: false, follow: false } };

const NIVEL = { insuficiente: "Insuficiente", preliminar: "Preliminar", con_base: "Con base" } as const;
const fmtMetrica = (m: MetricaPrediccion, v: number) => (m === "unidades" ? numero(v) : clp(v));

export default async function PaginaNegocio({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const id = Number((await params).id);
  const u = await requerirUsuarioMotor(`/inversion/motor/${Number.isInteger(id) ? id : ""}`);
  if (!Number.isInteger(id) || id < 1) notFound();
  const negocio = await obtenerNegocio(u.id, id);
  if (!negocio) notFound();
  const [estudios, reales, ap, sp] = await Promise.all([listarEstudios(id), listarReales(id), aprendizajeDe(id), searchParams]);
  const diag = diagnosticar(reales);
  const periodosReales = [...new Set(reales.map((r) => r.periodo))].sort();
  const ultimoReal = periodosReales.at(-1);
  const sugerir = ultimoReal ? sumarMeses(ultimoReal, 1) : periodoDe(new Date());
  const porPeriodo = new Map<string, Partial<Record<string, number>>>();
  for (const r of reales) porPeriodo.set(r.periodo, { ...(porPeriodo.get(r.periodo) ?? {}), [r.metrica]: r.valor });
  const ventas = ap.comparaciones.filter((c) => c.metrica === "ventas");
  const unidades = ap.comparaciones.filter((c) => c.metrica === "unidades");

  return (
    <div className="inv-pagina mt-pagina">
      <header className="inv-hero inv-hero-land inv-hero-compacto">
        <div className="contenedor">
          <p className="sala-kicker"><Link href="/inversion/motor">Motor de negocios</Link> · {negocio.modo === "existente" ? "Ya opera" : "Aún no abre"}</p>
          <h1>{negocio.nombre}</h1>
          {negocio.rubro ? <p className="inv-bajada">{negocio.rubro}</p> : null}
          <nav className="mt-nav" aria-label="Secciones del negocio">
            <a href="#estudios">Estudios</a><a href="#reales">Resultados reales</a><a href="#aprendizaje">Qué aprendió el motor</a><a href="#diagnostico">Diagnóstico</a><a href="#datos">Tus datos</a>
          </nav>
        </div>
      </header>

      <div className="contenedor inv-land-cuerpo">
        {sp.error ? <div className="mt-error" role="alert">{sp.error}</div> : null}

        <section className="mt-tarjeta" id="estudios" aria-labelledby="h-estudios">
          <div className="mt-cabeza"><h2 id="h-estudios">Estudios</h2><Link className="btn inv-btn inv-btn-auto" href={`/inversion/motor/${id}/estudio/nuevo`}>{estudios.length ? "Nuevo estudio" : "Hacer el primer estudio"}</Link></div>
          {estudios.length === 0 ? (
            <p className="inv-sub">Un estudio calcula tres escenarios, tu punto de equilibrio y el capital que necesitas. Cada vez que cambies un supuesto se guarda una versión nueva y las anteriores se conservan.</p>
          ) : (
            <div className="inv-tabla-caja">
              <table className="inv-tabla">
                <thead><tr><th>Versión</th><th>Fecha</th><th>Tipo</th><th>Estado de la evidencia</th></tr></thead>
                <tbody>
                  {estudios.map((e) => (
                    <tr key={e.version}>
                      <th scope="row"><Link href={`/inversion/motor/${id}/estudio/${e.version}`}>Estudio {e.version}</Link></th>
                      <td>{fechaCreado(e.creadoEn)}</td>
                      <td>{NOMBRE_TIPO[e.tipo]}</td>
                      <td><span className={`mt-estado mt-estado-${ESTADOS[e.estado].tono}`}>{ESTADOS[e.estado].titulo}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="mt-tarjeta" id="reales" aria-labelledby="h-reales">
          <h2 id="h-reales">Resultados reales</h2>
          <p className="inv-sub">Esto es lo que alimenta el aprendizaje: carga lo que realmente vendiste y gastaste cada mes. Si corriges un mes, la versión anterior se conserva.</p>
          <FormReales negocioId={id} sugerirPeriodo={sugerir} />
          {periodosReales.length ? (
            <div className="inv-tabla-caja">
              <table className="inv-tabla">
                <caption className="mt-caption">Últimos {Math.min(12, periodosReales.length)} meses cargados (los vacíos son datos que faltan, no ceros)</caption>
                <thead><tr><th>Mes</th><th>Ventas</th><th>Costos variables</th><th>Costos fijos</th><th>Unidades</th></tr></thead>
                <tbody>
                  {periodosReales.slice(-12).reverse().map((p) => {
                    const f = porPeriodo.get(p)!;
                    const c = (k: string, u = false) => (f[k] === undefined ? "—" : u ? numero(f[k]!) : clp(f[k]!));
                    return <tr key={p}><th scope="row">{periodoCorto(p)}</th><td className="inv-cifra">{c("ventas")}</td><td className="inv-cifra">{c("costos_variables")}</td><td className="inv-cifra">{c("costos_fijos")}</td><td className="inv-cifra">{c("unidades", true)}</td></tr>;
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>

        <section className="mt-tarjeta" id="aprendizaje" aria-labelledby="h-aprendizaje">
          <h2 id="h-aprendizaje">Qué aprendió el motor</h2>
          {ap.comparaciones.length === 0 ? (
            <p className="inv-sub">
              Todavía no hay nada que comparar. El motor compara lo que un estudio estimó <b>antes de que empezara un mes</b> con lo que cargues de ese mes.
              {estudios.length === 0 ? " Haz un estudio primero." : " Cuando pase el primer mes del estudio, carga lo que realmente ocurrió."}
              {ap.descartadas > 0 ? ` (${ap.descartadas} estimaciones se hicieron con el mes ya empezado y no cuentan como predicción.)` : ""}
            </p>
          ) : (
            <>
              <ul className="mt-lectura">{ap.lectura.map((t) => <li key={t}>{t}</li>)}</ul>
              {ap.factor ? (
                <p className="mt-sugerencia">
                  <b>Sugerencia para tu próximo estudio:</b> factor de realismo <b>{numero(ap.factor.factor, 2)}</b> sobre el volumen, según la mediana de {ap.factor.n} meses de {ap.factor.base} <Etiq e="ESTIMATED" />. Aparecerá precargado en el estudio nuevo, y tú decides si lo mantienes.
                </p>
              ) : null}
              <div className="inv-tabla-caja">
                <table className="inv-tabla">
                  <caption className="mt-caption">Error de las estimaciones (real − estimado central)</caption>
                  <thead><tr><th>Métrica</th><th>Meses</th><th>Error medio</th><th>Sesgo</th><th>Real dentro del rango</th><th>Lectura</th></tr></thead>
                  <tbody>
                    {ap.resumenes.map((r) => (
                      <tr key={r.metrica}>
                        <th scope="row">{NOMBRE_METRICA[r.metrica]}</th>
                        <td className="inv-cifra">{r.n}</td>
                        <td className="inv-cifra">{fmtMetrica(r.metrica, r.mae)}</td>
                        <td className="inv-cifra">{r.sesgoPct === null ? "—" : conSigno(r.sesgoPct, 0)}</td>
                        <td className="inv-cifra">{porcentaje(r.cobertura)}</td>
                        <td>{NIVEL[r.nivel]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {unidades.length ? <><h3>Unidades: estimado y real</h3><GraficoComparacion datos={unidades} unidad="unidades" /></> : null}
              {ventas.length ? <><h3>Ventas: estimado y real</h3><GraficoComparacion datos={ventas} unidad="pesos" /></> : null}
              <p className="mt-ayuda">
                «Sesgo» negativo = lo real quedó por debajo de lo estimado. Los rangos son escenarios, no intervalos de confianza. Con menos de 3 meses el motor no saca conclusiones; entre 3 y 5 la lectura es preliminar.
                {ap.descartadas > 0 ? ` ${ap.descartadas} estimaciones hechas con el mes ya empezado no se cuentan.` : ""}
              </p>
            </>
          )}
        </section>

        <section className="mt-tarjeta" id="diagnostico" aria-labelledby="h-diag">
          <h2 id="h-diag">Diagnóstico con tus datos reales</h2>
          {diag.suficiencia === "insuficiente" ? (
            <p className="inv-sub">Hacen falta al menos 3 meses con ventas cargadas para diagnosticar. Hoy hay {diag.meses.length}.</p>
          ) : (
            <>
              {diag.suficiencia === "limitada" ? <p className="mt-aviso">Con menos de 6 meses la evidencia es limitada: no se puede separar la estacionalidad de un cambio real.</p> : null}
              {diag.faltantes.length ? <p className="mt-aviso">Faltan estos meses entre los que cargaste: {diag.faltantes.map(periodoCorto).join(", ")}. Los promedios solo usan los meses con datos.</p> : null}
              <dl className="mt-cifras">
                <div><dt>Ventas mensuales (últimos 3 meses) <Etiq e="DERIVED" /></dt><dd className="inv-cifra">{clp(diag.promedio3!.ventas)}</dd></div>
                <div><dt>Margen de contribución <Etiq e="DERIVED" /></dt><dd className="inv-cifra">{diag.promedio3!.mcPct === null ? "—" : porcentaje(diag.promedio3!.mcPct, 1)}</dd></div>
                <div><dt>Punto de equilibrio mensual <Etiq e="DERIVED" /></dt><dd className="inv-cifra">{diag.beVentas === null ? "—" : clp(diag.beVentas)}</dd></div>
                <div><dt>Margen de seguridad <Etiq e="DERIVED" /></dt><dd className="inv-cifra">{diag.margenSeguridad === null ? "—" : conSigno(diag.margenSeguridad, 0)}</dd></div>
                <div><dt>Ventas vs 3 meses anteriores <Etiq e="DERIVED" /></dt><dd className="inv-cifra">{diag.tendenciaVentas === null ? "—" : conSigno(diag.tendenciaVentas, 0)}</dd></div>
              </dl>
              {diag.hipotesis.length === 0 ? (
                <p className="inv-sub">Con estos datos las reglas del motor no detectaron señales que merezcan una hipótesis. Eso no significa que todo esté bien: solo que estas reglas no encontraron nada.</p>
              ) : (
                <ul className="mt-hipotesis">
                  {diag.hipotesis.map((h) => (
                    <li key={h.id}>
                      <h3>{h.senal}</h3>
                      <dl>
                        <dt>Posible explicación</dt><dd>{h.explicacion}</dd>
                        <dt>Acción a evaluar</dt><dd>{h.accion}</dd>
                        <dt>Impacto calculable</dt><dd>{h.impacto}</dd>
                        <dt>Riesgo</dt><dd>{h.riesgo}</dd>
                        <dt>Cómo probarlo</dt><dd>{h.prueba}</dd>
                      </dl>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-ayuda">Son hipótesis para comprobar, no conclusiones. El motor no dirá que una funcionó hasta que cargues los resultados del período de prueba.</p>
            </>
          )}
        </section>

        <section className="mt-tarjeta" id="datos" aria-labelledby="h-datos">
          <h2 id="h-datos">Tus datos</h2>
          <p className="inv-sub">Se guardan cifrados y solo tú los ves. No se comparten ni se usan para otras personas.</p>
          <div className="mt-acciones">
            <a className="btn inv-btn inv-btn-auto hub-sec" href={`/api/inversion/motor/${id}/exportar`}>Descargar mis datos (JSON)</a>
          </div>
          <form action={eliminarNegocioAccion} className="mt-peligro">
            <input type="hidden" name="negocioId" value={id} />
            <label><input type="checkbox" name="confirmo" value="si" /> Entiendo que se borrará este negocio con todos sus estudios y resultados, y que no se puede deshacer.</label>
            <button type="submit" className="btn mt-btn-peligro">Borrar este negocio</button>
          </form>
        </section>
        <p className="inv-volver"><Link href="/inversion/motor">← Volver al motor</Link></p>
      </div>
    </div>
  );
}
