import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Etiq } from "@/components/motor/Etiq";
import { GraficoCaja } from "@/components/motor/GraficoCaja";
import { ESTADOS, NOMBRE_TIPO, NOTA_ESTADOS } from "@/lib/motor/contenido";
import { clp, fechaCreado, numero, periodoCorto, porcentaje } from "@/lib/motor/formato";
import { requerirUsuarioMotor } from "@/lib/motor/acceso";
import { obtenerEstudio, obtenerNegocio } from "@/lib/motor/servicio";
import type { Etiqueta, NombreEscenario, ResumenEscenario } from "@/lib/motor/tipos";

export const metadata: Metadata = { title: "Estudio · Motor de negocios", robots: { index: false, follow: false } };

const ESC: { id: NombreEscenario; nombre: string }[] = [{ id: "adverso", nombre: "Adverso" }, { id: "central", nombre: "Central" }, { id: "favorable", nombre: "Favorable" }];

const FILAS: { titulo: string; e: Etiqueta; ver: (r: ResumenEscenario) => string }[] = [
  { titulo: "Unidades por mes cuando está estable", e: "FORECAST", ver: (r) => numero(r.unidadesMesEstable) },
  { titulo: "Margen por unidad", e: "DERIVED", ver: (r) => `${clp(r.mcUnitario)}${r.mcPct === null ? "" : ` (${porcentaje(r.mcPct, 0)})`}` },
  { titulo: "Punto de equilibrio: unidades por mes", e: "DERIVED", ver: (r) => (r.beUnidades === null ? "No existe (sin margen)" : numero(r.beUnidades)) },
  { titulo: "Punto de equilibrio: ventas por mes", e: "DERIVED", ver: (r) => (r.beVentas === null ? "No existe (sin margen)" : clp(r.beVentas)) },
  { titulo: "Resultado acumulado, antes de impuestos", e: "FORECAST", ver: (r) => clp(r.resultadoAcumulado) },
  { titulo: "Caja al final del horizonte", e: "FORECAST", ver: (r) => clp(r.cajaFinal) },
  { titulo: "Capital que se necesita (punto más bajo de caja)", e: "ESTIMATED", ver: (r) => clp(r.capitalRequerido) },
  { titulo: "Meses para recuperar la inversión", e: "FORECAST", ver: (r) => (r.mesesRecuperacion === null ? "No se recupera en el horizonte" : r.mesesRecuperacion === 0 ? "Sin inversión que recuperar" : `${r.mesesRecuperacion}`) },
];

export default async function PaginaEstudio({ params }: { params: Promise<{ id: string; version: string }> }) {
  const p = await params;
  const id = Number(p.id), version = Number(p.version);
  const u = await requerirUsuarioMotor(`/inversion/motor/${Number.isInteger(id) ? id : ""}/estudio/${Number.isInteger(version) ? version : ""}`);
  if (!Number.isInteger(id) || id < 1 || !Number.isInteger(version) || version < 1) notFound();
  const negocio = await obtenerNegocio(u.id, id);
  if (!negocio) notFound();
  const e = await obtenerEstudio(id, version);
  if (!e) notFound();
  const { supuestos: s, resultado: r } = e;
  const ev = r.evidencia;
  const estado = ESTADOS[ev.estado];
  const central = r.escenarios.central;
  const conVpn = s.tasaDescuentoAnual !== null;

  return (
    <div className="inv-pagina mt-pagina">
      <header className="inv-hero inv-hero-land inv-hero-compacto">
        <div className="contenedor">
          <p className="sala-kicker"><Link href={`/inversion/motor/${id}`}>{negocio.nombre}</Link> · Estudio {e.version}</p>
          <h1>Resultado del estudio {e.version}</h1>
          <p className="inv-bajada">{NOMBRE_TIPO[e.tipo]} · {s.horizonteMeses} meses desde {periodoCorto(s.inicioPeriodo)} · calculado el {fechaCreado(e.creadoEn)}</p>
        </div>
      </header>

      <div className="contenedor inv-land-cuerpo">
        <section className={`mt-veredicto mt-veredicto-${estado.tono}`} aria-labelledby="h-estado">
          <p className="mt-sobre">Estado de la evidencia</p>
          <h2 id="h-estado">{estado.titulo}</h2>
          <p>{estado.resumen}</p>
          <ul className="mt-vineta">{ev.motivos.map((m) => <li key={m}>{m}</li>)}</ul>
          {ev.condiciones.length ? (
            <>
              <h3>{ev.estado === "viable_condiciones" ? "Condiciones para que sea viable" : "Qué falta"}</h3>
              <ul className="mt-vineta">{ev.condiciones.map((c) => <li key={c}>{c}</li>)}</ul>
            </>
          ) : null}
          <p className="mt-ayuda">{NOTA_ESTADOS}</p>
        </section>

        {ev.advertencias.length ? (
          <section className="mt-tarjeta mt-advertencias" aria-labelledby="h-adv">
            <h2 id="h-adv">Antes de confiar en estos números</h2>
            <ul className="mt-vineta">{ev.advertencias.map((a) => <li key={a}>{a}</li>)}</ul>
          </section>
        ) : null}

        <section className="mt-tarjeta" aria-labelledby="h-esc">
          <h2 id="h-esc">Tres escenarios</h2>
          <div className="inv-tabla-caja">
            <table className="inv-tabla mt-tabla-esc">
              <thead><tr><th scope="col">Qué</th><th scope="col">Tipo de dato</th>{ESC.map((x) => <th key={x.id} scope="col">{x.nombre}</th>)}</tr></thead>
              <tbody>
                {FILAS.map((f) => (
                  <tr key={f.titulo}>
                    <th scope="row">{f.titulo}</th>
                    <td><Etiq e={f.e} /></td>
                    {ESC.map((x) => <td key={x.id} className="inv-cifra">{f.ver(r.escenarios[x.id].resumen)}</td>)}
                  </tr>
                ))}
                {conVpn ? (
                  <tr>
                    <th scope="row">Valor presente neto (tasa {numero(s.tasaDescuentoAnual!, 1)} % anual)</th>
                    <td><Etiq e="ESTIMATED" /></td>
                    {ESC.map((x) => <td key={x.id} className="inv-cifra">{r.escenarios[x.id].resumen.vpn === null ? "—" : clp(r.escenarios[x.id].resumen.vpn!)}</td>)}
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <p className="mt-ayuda">Los escenarios no son «lo que va a pasar»: son tres historias posibles con supuestos visibles (abajo). La inversión se recupera cuando la caja acumulada vuelve a $0.</p>
        </section>

        <section className="mt-tarjeta" aria-labelledby="h-caja">
          <h2 id="h-caja">Caja acumulada <Etiq e="FORECAST" /></h2>
          <GraficoCaja r={r} />
          <details className="inv-plegable">
            <summary>Ver el escenario central mes a mes</summary>
            <div className="inv-tabla-caja">
              <table className="inv-tabla">
                <thead><tr><th>Mes</th><th>Unidades</th><th>Ingresos</th><th>Costos variables</th><th>Costos fijos</th><th>Resultado</th><th>Impuesto</th><th>Caja acumulada</th></tr></thead>
                <tbody>
                  {central.filas.map((f) => (
                    <tr key={f.periodo}>
                      <th scope="row">{periodoCorto(f.periodo)}</th>
                      <td className="inv-cifra">{numero(f.unidades)}</td><td className="inv-cifra">{clp(f.ingresos)}</td><td className="inv-cifra">{clp(f.costosVariables)}</td>
                      <td className="inv-cifra">{clp(f.costosFijos)}</td><td className="inv-cifra">{clp(f.resultado)}</td><td className="inv-cifra">{clp(f.impuesto)}</td><td className="inv-cifra">{clp(f.cajaAcum)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>

        <section className="mt-tarjeta" aria-labelledby="h-sens">
          <h2 id="h-sens">Qué supuesto pesa más</h2>
          <p className="inv-sub">Empeoramos un factor a la vez en el escenario central. Lo de arriba es lo que más mueve la conclusión: ahí conviene validar primero.</p>
          <div className="inv-tabla-caja">
            <table className="inv-tabla">
              <thead><tr><th>Si pasa esto…</th><th>Cambio en el resultado acumulado</th><th>Cambio en el capital necesario</th><th>Recuperación</th></tr></thead>
              <tbody>
                {r.sensibilidad.map((x) => (
                  <tr key={x.id}>
                    <th scope="row">{x.texto}</th>
                    <td className="inv-cifra">{clp(x.deltaResultado)}</td>
                    <td className="inv-cifra">{x.deltaCapital === 0 ? "sin cambio" : `${x.deltaCapital > 0 ? "+" : ""}${clp(x.deltaCapital)}`}</td>
                    <td>{x.mesesRecuperacion === null ? "No se recupera" : `${x.mesesRecuperacion} meses`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-tarjeta" aria-labelledby="h-sup">
          <h2 id="h-sup">Supuestos y trazabilidad</h2>
          <details className="inv-plegable" open>
            <summary>Supuestos usados en este estudio</summary>
            <dl className="mt-supuestos">
              {([
                ["Inversión inicial", clp(s.inversionInicial), "USER_PROVIDED"], ["Capital disponible", clp(s.capitalDisponible), "USER_PROVIDED"],
                ["Precio por unidad", clp(s.precioUnitario), "USER_PROVIDED"], ["Costo variable por unidad", clp(s.costoVariableUnitario), "USER_PROVIDED"],
                ["Costos fijos por mes", clp(s.costosFijosMensuales), "USER_PROVIDED"], ["Unidades por mes estables", numero(s.unidadesMesCentral), "ASSUMPTION"],
                ["Capacidad máxima", s.capacidadUnidadesMes === null ? "No indicada" : `${numero(s.capacidadUnidadesMes)} unidades por mes`, "USER_PROVIDED"],
                ["Crecimiento inicial", `${s.mesesRampa} meses, partiendo en ${numero(s.rampaInicialPct)} %`, "ASSUMPTION"],
                ["Días de cobro / de pago", `${s.diasCobro} / ${s.diasPago}`, "USER_PROVIDED"], ["Impuesto sobre resultado positivo", `${numero(s.impuestoPct, 1)} %`, "USER_PROVIDED"],
                ["Factor de realismo", numero(s.factorRealismo, 2), "ASSUMPTION"],
                ["Escenario adverso", `volumen ${numero(s.adverso.volumen * 100)} %, precio ${numero(s.adverso.precio * 100)} %, costo variable ${numero(s.adverso.costoVariable * 100)} %, costos fijos ${numero(s.adverso.costosFijos * 100)} %, retraso ${s.adverso.retrasoMeses} meses`, "ASSUMPTION"],
                ["Escenario favorable", `volumen ${numero(s.favorable.volumen * 100)} %, precio ${numero(s.favorable.precio * 100)} %, costo variable ${numero(s.favorable.costoVariable * 100)} %, costos fijos ${numero(s.favorable.costosFijos * 100)} %, retraso ${s.favorable.retrasoMeses} meses`, "ASSUMPTION"],
              ] as [string, string, Etiqueta][]).map(([k, v, et]) => <div key={k}><dt>{k} <Etiq e={et} /></dt><dd>{v}</dd></div>)}
            </dl>
          </details>
          <p className="mt-ayuda">
            Algoritmo <code>{e.algoritmo}</code>. Fuente de los datos: lo que ingresaste tú; el motor no usa por ahora fuentes externas. Con los mismos supuestos y la misma versión del algoritmo, el resultado es idéntico.
            Este estudio guardó su estimación mes a mes: cuando cargues los resultados reales, se compararán con lo que realmente ocurrió.
          </p>
        </section>

        <div className="mt-acciones">
          <Link className="btn inv-btn inv-btn-auto" href={`/inversion/motor/${id}/estudio/nuevo?desde=${e.version}`}>Cambiar supuestos (crea un estudio nuevo)</Link>
          <Link className="btn inv-btn inv-btn-auto hub-sec" href={`/inversion/motor/${id}#reales`}>Cargar resultados reales</Link>
        </div>
        <p className="mt-ayuda">Herramienta educativa. No reemplaza a un contador ni a un asesor financiero y no garantiza ningún resultado.</p>
        <p className="inv-volver"><Link href={`/inversion/motor/${id}`}>← Volver al negocio</Link></p>
      </div>
    </div>
  );
}
