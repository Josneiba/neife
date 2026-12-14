import type { Metadata } from "next";
import Link from "next/link";
import { CabeceraEspacio } from "@/components/cuenta/Cabecera";
import { FormMes } from "@/components/cuenta/FormMes";
import { requerirArea } from "@/lib/cuenta/areas";
import { clp, periodoLargo } from "@/lib/motor/formato";
import { periodoDe, sumarMeses } from "@/lib/motor/periodos";
import { aprendizajeDe, listarNegocios, listarReales, obtenerNegocio } from "@/lib/motor/servicio";

export const metadata: Metadata = { title: "Seguimiento mensual · Mi espacio", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Seguimiento({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const u = await requerirArea("inversion", "/inversion/cuenta/seguimiento");
  const negocios = await listarNegocios(u.id);
  const elegido = Number(sp.negocio) || negocios[0]?.id || 0;
  const negocio = elegido ? await obtenerNegocio(u.id, elegido) : null;

  let tabla: { periodo: string; ventas: number | null; est: { bajo: number; central: number; alto: number } | null; dentro: boolean | null }[] = [];
  let sugerir = periodoDe(new Date());
  if (negocio) {
    const [ap, reales] = await Promise.all([aprendizajeDe(negocio.id), listarReales(negocio.id)]);
    const ventas = new Map(reales.filter((r) => r.metrica === "ventas").map((r) => [r.periodo, r.valor]));
    const periodos = [...ventas.keys()].sort().slice(-12).reverse();
    tabla = periodos.map((periodo) => {
      const c = ap.comparaciones.filter((x) => x.metrica === "ventas" && x.periodo === periodo).sort((a, b) => b.estudioVersion - a.estudioVersion)[0];
      return { periodo, ventas: ventas.get(periodo) ?? null, est: c ? { bajo: c.bajo, central: c.central, alto: c.alto } : null, dentro: c ? c.dentro : null };
    });
    const ultimo = [...ventas.keys()].sort().pop();
    if (ultimo) sugerir = sumarMeses(ultimo, 1);
  }
  const conEst = tabla.filter((t) => t.est);
  const dentro = conEst.filter((t) => t.dentro).length;

  return (
    <div className="inv-pagina mt-pagina">
      <CabeceraEspacio
        kicker="Mi espacio"
        titulo="Seguimiento mensual"
        bajada="Anota lo que realmente vendiste cada mes y compáralo con lo que estimaste. Así sabes si tus supuestos eran buenos y los puedes corregir."
        volver={{ href: "/inversion/cuenta", texto: "Mi espacio" }}
      />
      <div className="contenedor inv-land-cuerpo">
        {!negocios.length ? (
          <section className="mt-tarjeta">
            <h2>Primero necesitas un estudio</h2>
            <p>El seguimiento compara lo real con lo estimado, así que parte por estimar tu negocio. Hazlo con la <Link href="/inversion/motor/rapido">estimación rápida</Link> estando con tu cuenta ingresada, y quedará aquí.</p>
            <p className="mt-ayuda">Los negocios que guardaste sin cuenta quedan en ese navegador y no aparecen aquí.</p>
          </section>
        ) : (
          <>
            <form method="get" className="mt-form mt-form-ancho">
              <label className="mt-campo">
                <span>Negocio</span>
                <select name="negocio" defaultValue={String(elegido)}>
                  {negocios.map((n) => <option key={n.id} value={n.id}>{n.nombre}</option>)}
                </select>
              </label>
              <button className="inv-btn inv-btn-sec mt-btn" type="submit">Ver</button>
            </form>
            {negocio ? (
              <>
                <FormMes key={negocio.id} negocioId={negocio.id} sugerirPeriodo={sugerir} />
                <section className="mt-tarjeta" aria-labelledby="se-tab">
                  <h2 id="se-tab">Lo real contra lo estimado</h2>
                  {tabla.length ? (
                    <>
                      <p>{conEst.length ? `En ${dentro} de ${conEst.length} ${conEst.length === 1 ? "mes comparable" : "meses comparables"} las ventas cayeron dentro del rango que estimaste.` : "Todavía no hay meses que se puedan comparar con una estimación anterior."}</p>
                      <div className="inv-tabla-caja">
                        <table className="inv-tabla">
                          <thead><tr><th scope="col">Mes</th><th scope="col">Ventas reales</th><th scope="col">Estimado (rango)</th><th scope="col">Cómo vas</th></tr></thead>
                          <tbody>
                            {tabla.map((t) => (
                              <tr key={t.periodo}>
                                <th scope="row">{periodoLargo(t.periodo)}</th>
                                <td>{t.ventas === null ? "—" : clp(t.ventas)}</td>
                                <td>{t.est ? `${clp(t.est.central)} (${clp(t.est.bajo)} a ${clp(t.est.alto)})` : "Sin estimación previa"}</td>
                                <td>{t.dentro === null ? "—" : t.dentro ? "Dentro del rango" : t.ventas !== null && t.est && t.ventas < t.est.bajo ? "Por debajo" : "Por encima"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  ) : <p>Aún no anotas ningún mes. Con el primero empieza la comparación.</p>}
                  <p className="mt-ayuda">Cada mes que anotas afina el motor: si te equivocas siempre en el mismo sentido, te sugiere ajustar los supuestos. <Link href={`/inversion/motor/${negocio.id}`}>Ver el negocio completo</Link></p>
                </section>
              </>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
