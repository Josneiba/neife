import type { Metadata } from "next";
import Link from "next/link";
import { AvisoCorto, AvisoLargo } from "@/components/inversion/AvisoInversion";
import { CintaMercado } from "@/components/inversion/CintaMercado";
import { SimuladorMeta } from "@/components/inversion/SimuladorMeta";
import { COMO_SE_CALCULA, INVERSION } from "@/lib/inversion/contenido";
import { DIAS_AVISO, DIAS_OCULTAR_MERCADO, cargarSnapshot } from "@/lib/inversion/datos";
import { conSigno, fechaDMA } from "@/lib/inversion/formato";
import { diasDeAntiguedad, normalizarEntrada, type Entrada } from "@/lib/inversion/simulador";
import { SubnavInversion } from "@/components/inversion/SubnavInversion";
import { cargarTratados } from "@/lib/tratados/datos";
import { contextoTratados } from "@/lib/tratados/consulta";

export const metadata: Metadata = {
  title: "Simulador de metas de inversión",
  description: "Simulador educativo: qué tan realista es tu meta de inversión según datos históricos y un escenario prudente. Sin comisiones y sin guardar lo que escribes.",
};

type Params = Record<string, string | string[] | undefined>;
const primero = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function PaginaInversion({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const carga = cargarSnapshot();

  if (!carga.ok) {
    return (
      <div className="inv-pagina">
        <div className="contenedor inv-no-disponible">
          <h1>Esta sección no está disponible por ahora</h1>
          <p>Estamos revisando los datos del simulador. Vuelve más tarde.</p>
          <Link href="/" className="btn inv-btn">Volver al inicio</Link>
        </div>
      </div>
    );
  }

  const { snapshot } = carga;
  const tratadosCarga = cargarTratados();
  const tratados = tratadosCarga.ok ? contextoTratados(tratadosCarga.datos, primero(sp.pais)) : null;
  const dias = diasDeAntiguedad(snapshot.datos_hasta, new Date());
  const inicial: Entrada = normalizarEntrada({
    capital: primero(sp.capital),
    metaPct: primero(sp.metaPct),
    meses: primero(sp.meses),
    perdidaMaxPct: primero(sp.perdidaMaxPct),
    caidaMaxPct: primero(sp.caidaMaxPct),
  });
  const mostrarCinta = dias <= DIAS_OCULTAR_MERCADO;
  const nombres = new Map(snapshot.estilos.map((e) => [e.id, e.nombre]));
  const papel = snapshot.papel.filter((p) => nombres.has(p.id));

  return (
    <div className="inv-pagina">
      {snapshot.demo ? (
        <p className="inv-franja inv-franja-demo" role="status">
          Datos de demostración: no reflejan el mercado real. Sirven para ver cómo funciona el simulador.
        </p>
      ) : null}
      {!snapshot.demo && dias > DIAS_AVISO ? (
        <p className="inv-franja" role="status">
          Los datos tienen {dias} días de antigüedad (hasta el {fechaDMA(snapshot.datos_hasta)}). Las distribuciones históricas siguen valiendo, pero el mercado de hoy puede ser otro.
        </p>
      ) : null}
      {!snapshot.demo && mostrarCinta ? <CintaMercado snapshot={snapshot} /> : null}

      <SubnavInversion actual="meta" />
      <header className="inv-hero">
        <div className="contenedor">
          <h1>{INVERSION.titulo}</h1>
          <p className="inv-bajada">{INVERSION.bajada}</p>
          <AvisoCorto />
        </div>
      </header>

      <div className="contenedor inv-cuerpo">
        <SimuladorMeta snapshot={snapshot} inicial={inicial} tratados={tratados} />

        <details className="inv-plegable inv-como">
          <summary>Cómo se calcula</summary>
          <ul>
            {COMO_SE_CALCULA.map((c) => (
              <li key={c.titulo}>
                <h3>{c.titulo}</h3>
                <p>{c.texto}</p>
              </li>
            ))}
          </ul>
          <p className="inv-nota">
            Datos hasta el {fechaDMA(snapshot.datos_hasta)} · fuente: {snapshot.fuente} · costo de operar supuesto: {snapshot.costo_bps} pb por operación · todo en dólares.
          </p>
        </details>

        {papel.length ? (
          <section className="inv-papel" aria-labelledby="inv-papel-t">
            <h2 id="inv-papel-t">Seguimiento con dinero virtual</h2>
            <p className="inv-sub">Cada estilo parte con dinero de mentira y se actualiza solo. Lo registrado nunca se reescribe. Es corto plazo: no dice nada del largo.</p>
            <div className="inv-tabla-caja">
              <table className="inv-tabla inv-tabla-chica">
                <thead>
                  <tr><th scope="col">Estilo</th><th scope="col">Desde</th><th scope="col">Días</th><th scope="col">Resultado</th></tr>
                </thead>
                <tbody>
                  {papel.map((p) => (
                    <tr key={p.id}>
                      <th scope="row" data-etq="Estilo">{nombres.get(p.id)}</th>
                      <td data-etq="Desde">{fechaDMA(p.inicio)}</td>
                      <td data-etq="Días">{p.dias}</td>
                      <td data-etq="Resultado" className={p.retorno < 0 ? "inv-baja" : "inv-sube"}><span className="inv-cifra">{conSigno(p.retorno, 1)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        <AvisoLargo plegable />
        <p className="inv-volver">
          ¿Buscabas orientación legal? <Link href="/casos">Ir a casos legales</Link>. <Link href="/inversion">Volver a inversión</Link>.
        </p>
      </div>
    </div>
  );
}
