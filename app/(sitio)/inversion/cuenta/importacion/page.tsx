import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Aviso, CabeceraEspacio } from "@/components/cuenta/Cabecera";
import { eliminarCalculoAccion, guardarCalculoAccion } from "@/lib/acciones/mi-espacio";
import { calcularExportacion, calcularImportacion, IVA_PCT, leerExportacion, leerImportacion } from "@/lib/comercio/costos";
import { requerirArea } from "@/lib/cuenta/areas";
import { clp, numero, porcentaje } from "@/lib/motor/formato";
import { listarCalculos, listarProyectos } from "@/lib/ruta/servicio";

export const metadata: Metadata = { title: "Calculadora de importación y exportación · Mi espacio", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type SP = Record<string, string | undefined>;

function Campo({ nombre, etiqueta, ayuda, sp, placeholder, inputMode = "decimal" }: { nombre: string; etiqueta: string; ayuda?: ReactNode; sp: SP; placeholder?: string; inputMode?: "decimal" | "numeric" }) {
  return (
    <label className="mt-campo">
      <span>{etiqueta}</span>
      <input name={nombre} defaultValue={sp[nombre] ?? ""} inputMode={inputMode} autoComplete="off" placeholder={placeholder} />
      {ayuda ? <small>{ayuda}</small> : null}
    </label>
  );
}

function Si({ nombre, sp, opciones, leyenda }: { nombre: string; sp: SP; leyenda: string; opciones: [string, string][] }) {
  return (
    <fieldset className="mt-opciones">
      <legend>{leyenda}</legend>
      {opciones.map(([v, t]) => (
        <label key={v}><input type="radio" name={nombre} value={v} defaultChecked={sp[nombre] === v} /> {t}</label>
      ))}
    </fieldset>
  );
}

const Fila = ({ t, m, fuerte }: { t: string; m: string; fuerte?: boolean }) => (
  <tr className={fuerte ? "ce-fila-fuerte" : undefined}><th scope="row">{t}</th><td>{m}</td></tr>
);

export default async function Calculadora({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const tipo = sp.tipo === "exportacion" ? "exportacion" : "importacion";
  const u = await requerirArea("inversion", `/inversion/cuenta/importacion${tipo === "exportacion" ? "?tipo=exportacion" : ""}`);
  const [proyectos, guardados] = await Promise.all([listarProyectos(u.id), listarCalculos(u.id)]);
  const calcula = Object.keys(sp).some((k) => k !== "tipo" && k !== "error" && k !== "guardado" && (sp[k] ?? "") !== "");
  const imp = calcula && tipo === "importacion" ? leerImportacion(sp as Record<string, string>) : null;
  const exp = calcula && tipo === "exportacion" ? leerExportacion(sp as Record<string, string>) : null;
  const lectura = imp ?? exp;
  const ri = imp?.ok ? calcularImportacion(imp.entrada) : null;
  const re = exp?.ok ? calcularExportacion(exp.entrada) : null;

  // Para guardar, los mismos datos viajan como campos ocultos.
  const ocultos = Object.entries(sp).filter(([k, v]) => !["error", "guardado", "tipo"].includes(k) && typeof v === "string");

  return (
    <div className="inv-pagina mt-pagina">
      <CabeceraEspacio
        kicker="Mi espacio"
        titulo="Calculadora de importación y exportación"
        bajada="Cuánto cuesta realmente traer algo a tu bodega, o cuánto te queda al exportar. Tú escribes cada número; la calculadora no inventa precios."
        volver={{ href: "/inversion/cuenta", texto: "Mi espacio" }}
      />
      <div className="contenedor inv-land-cuerpo">
        <Aviso error={sp.error} ok={sp.guardado ? "Cálculo guardado. Lo encuentras abajo, en «Mis cálculos»." : undefined} />
        <nav className="ce-pestanas" aria-label="Tipo de cálculo">
          <Link href="/inversion/cuenta/importacion" aria-current={tipo === "importacion" ? "page" : undefined}>Importar</Link>
          <Link href="/inversion/cuenta/importacion?tipo=exportacion" aria-current={tipo === "exportacion" ? "page" : undefined}>Exportar</Link>
        </nav>

        <form method="get" className="mt-form mt-form-ancho">
          <input type="hidden" name="tipo" value={tipo} />
          {tipo === "importacion" ? (
            <>
              <fieldset className="mt-grupo">
                <legend>La compra</legend>
                <Campo nombre="unidades" etiqueta="Unidades del lote" sp={sp} inputMode="numeric" />
                <Campo nombre="fobUsd" etiqueta="Valor de la mercadería (USD, FOB)" sp={sp} ayuda="Lo que le pagas al proveedor por todo el lote." />
                <Campo nombre="fleteUsd" etiqueta="Flete internacional (USD)" sp={sp} />
                <Campo nombre="seguroUsd" etiqueta="Seguro (USD)" sp={sp} ayuda="Escribe 0 si no lo contratas." />
                <Campo nombre="tipoCambio" etiqueta="Tipo de cambio ($ por dólar)" sp={sp} ayuda="Pon el de hoy o el que esperas pagar. Cámbialo abajo para ver el efecto." />
              </fieldset>
              <fieldset className="mt-grupo">
                <legend>Impuestos de aduana</legend>
                <Campo nombre="arancelPct" etiqueta="Arancel (%)" sp={sp} ayuda="La tarifa general suele ser 6 %; con un tratado y certificado de origen puede ser 0 %. Confírmalo para tu producto con tu agente de aduana." />
                <Campo nombre="otrosImpuestosPct" etiqueta="Otros impuestos de aduana (%)" sp={sp} ayuda="Solo si tu producto tiene impuestos adicionales. Si no, déjalo vacío." />
                <Si leyenda={`¿Recuperas el IVA (${IVA_PCT} %)? Si eres contribuyente de IVA, es crédito fiscal.`} nombre="recuperaIva" sp={sp} opciones={[["si", "Sí, lo recupero"], ["no", "No lo recupero"]]} />
              </fieldset>
              <fieldset className="mt-grupo">
                <legend>Gastos en Chile ($, sin IVA)</legend>
                <Campo nombre="agenteAduana" etiqueta="Agente de aduana" sp={sp} />
                <Campo nombre="puertoAlmacenaje" etiqueta="Puerto y almacenaje" sp={sp} />
                <Campo nombre="transporteInterno" etiqueta="Transporte hasta tu bodega" sp={sp} />
                <Campo nombre="otrosGastos" etiqueta="Otros gastos" sp={sp} ayuda="Opcional." />
              </fieldset>
              <fieldset className="mt-grupo">
                <legend>Si lo vendes (opcional)</legend>
                <Campo nombre="precioVentaUnidad" etiqueta="Precio de venta por unidad ($, sin IVA)" sp={sp} ayuda="Con esto se calcula tu margen." />
              </fieldset>
            </>
          ) : (
            <>
              <fieldset className="mt-grupo">
                <legend>La venta</legend>
                <Campo nombre="unidades" etiqueta="Unidades" sp={sp} inputMode="numeric" />
                <Campo nombre="precioUsdUnidad" etiqueta="Precio por unidad (USD)" sp={sp} />
                <Campo nombre="tipoCambio" etiqueta="Tipo de cambio ($ por dólar)" sp={sp} />
                <Campo nombre="diasCobro" etiqueta="Días hasta cobrar" sp={sp} inputMode="numeric" ayuda="Mientras esperas el pago, tu plata está puesta en la mercadería." />
                <Si leyenda="¿Cómo vendes?" nombre="incoterm" sp={sp} opciones={[["FOB", "FOB: el comprador paga el flete"], ["CIF", "CIF: yo pago flete y seguro"]]} />
                <Campo nombre="fleteUsd" etiqueta="Flete internacional (USD)" sp={sp} ayuda="Solo si vendes CIF." />
                <Campo nombre="seguroUsd" etiqueta="Seguro (USD)" sp={sp} ayuda="Solo si vendes CIF; 0 si no hay." />
              </fieldset>
              <fieldset className="mt-grupo">
                <legend>Costos ($)</legend>
                <Campo nombre="costoProduccionUnidad" etiqueta="Costo de producir o comprar cada unidad" sp={sp} />
                <Campo nombre="transporteInterno" etiqueta="Transporte hasta el puerto" sp={sp} />
                <Campo nombre="agenteExportador" etiqueta="Agente de aduana" sp={sp} />
                <Campo nombre="documentos" etiqueta="Documentos y certificados" sp={sp} ayuda="Origen, fitosanitario, etc. 0 si no aplica." />
                <Campo nombre="embalaje" etiqueta="Embalaje" sp={sp} ayuda="0 si no aplica." />
                <Campo nombre="otrosGastos" etiqueta="Otros gastos" sp={sp} ayuda="Opcional." />
                <Campo nombre="comisionPct" etiqueta="Comisión del intermediario (%)" sp={sp} ayuda="Opcional." />
              </fieldset>
            </>
          )}
          <button className="inv-btn mt-btn" type="submit">Calcular</button>
        </form>

        {lectura && !lectura.ok ? (
          <div className="mt-error" role="alert">
            <p>Falta revisar:</p>
            <ul>{lectura.errores.map((e) => <li key={e}>{e}</li>)}</ul>
          </div>
        ) : null}

        {ri ? (
          <section className="mt-tarjeta" aria-labelledby="r-imp">
            <h2 id="r-imp">Resultado de importar</h2>
            <p className="ce-cifra">Cada unidad te cuesta <b>{clp(ri.costoUnidad)}</b>{imp?.ok && imp.entrada.recuperaIva ? " (sin IVA, porque lo recuperas)" : " (con IVA, porque no lo recuperas)"}.</p>
            {ri.margenUnidad !== null ? (
              <p className="ce-cifra">Vendiendo a {clp(imp?.ok ? imp.entrada.precioVentaUnidad ?? 0 : 0)} te quedan <b>{clp(ri.margenUnidad)}</b> por unidad ({ri.margenPct === null ? "—" : porcentaje(ri.margenPct)}); en el lote, <b>{clp(ri.gananciaLote ?? 0)}</b>, antes de tus otros costos fijos.</p>
            ) : (
              <p className="mt-ayuda">Para saber tu margen, agrega el precio de venta arriba. Para no perder necesitas vender sobre {clp(ri.precioMinimo)} por unidad.</p>
            )}
            <div className="inv-tabla-caja">
              <table className="inv-tabla">
                <caption>De dónde sale el costo</caption>
                <tbody>
                  {ri.lineas.map((l) => <Fila key={l.etiqueta} t={l.etiqueta} m={clp(l.monto)} />)}
                  <Fila t="Costo del lote, sin IVA" m={clp(ri.costoNeto)} fuerte />
                  <Fila t={`IVA de importación (${IVA_PCT} %, sobre CIF + aranceles)`} m={clp(ri.iva)} />
                  <Fila t="Plata que necesitas tener al sacar la carga de aduana" m={clp(ri.cajaNecesaria)} fuerte />
                </tbody>
              </table>
            </div>
            <p className="mt-ayuda">Aunque recuperes el IVA después como crédito fiscal, debes tenerlo disponible al pagar en aduana. El valor CIF fue USD {numero(ri.cifUsd, 2)}.</p>
            <div className="inv-tabla-caja">
              <table className="inv-tabla">
                <caption>¿Y si cambian las condiciones?</caption>
                <thead><tr><th scope="col">Escenario</th><th scope="col">Costo por unidad</th><th scope="col">Margen por unidad</th></tr></thead>
                <tbody>
                  {ri.sensibilidad.map((s) => (
                    <tr key={s.etiqueta}><th scope="row">{s.etiqueta}</th><td>{clp(s.costoUnidad)}</td><td>{s.margenUnidad === null ? "—" : `${clp(s.margenUnidad)} (${s.margenPct === null ? "—" : porcentaje(s.margenPct)})`}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {re ? (
          <section className="mt-tarjeta" aria-labelledby="r-exp">
            <h2 id="r-exp">Resultado de exportar</h2>
            <p className="ce-cifra">Ingresas {clp(re.ingresos)} y gastas {clp(re.costoTotal)}: te quedan <b>{clp(re.margen)}</b>{re.margenPct === null ? "" : ` (${porcentaje(re.margenPct)} de lo que vendes)`}, o {clp(re.margenUnidad)} por unidad.</p>
            <div className="inv-tabla-caja">
              <table className="inv-tabla">
                <caption>De dónde sale el costo</caption>
                <tbody>
                  <Fila t="Ingresos por la venta" m={clp(re.ingresos)} />
                  {re.lineas.map((l) => <Fila key={l.etiqueta} t={l.etiqueta} m={clp(l.monto)} />)}
                  <Fila t="Margen" m={clp(re.margen)} fuerte />
                </tbody>
              </table>
            </div>
            <p className="mt-ayuda">Tendrás {clp(re.dineroInmovilizado)} puestos en el negocio por {re.diasCobro} días hasta cobrar. Las exportaciones no pagan IVA, y el IVA de tus compras puede recuperarse: consulta cómo en el SII.</p>
            <div className="inv-tabla-caja">
              <table className="inv-tabla">
                <caption>¿Y si cambian las condiciones?</caption>
                <thead><tr><th scope="col">Escenario</th><th scope="col">Margen</th></tr></thead>
                <tbody>
                  {re.sensibilidad.map((s) => (
                    <tr key={s.etiqueta}><th scope="row">{s.etiqueta}</th><td>{clp(s.margen)} ({s.margenPct === null ? "—" : porcentaje(s.margenPct)})</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {(ri || re) ? (
          <form action={guardarCalculoAccion} className="mt-form mt-form-ancho">
            <h3>Guardar este cálculo</h3>
            <input type="hidden" name="tipo" value={tipo} />
            {ocultos.map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
            <label className="mt-campo"><span>Nombre del cálculo</span><input name="titulo" required minLength={2} maxLength={80} autoComplete="off" /></label>
            {proyectos.length ? (
              <label className="mt-campo">
                <span>Vincular a un proyecto (opcional)</span>
                <select name="proyecto" defaultValue="">
                  <option value="">Ninguno</option>
                  {proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                </select>
              </label>
            ) : null}
            <button className="inv-btn inv-btn-sec mt-btn" type="submit">Guardar</button>
          </form>
        ) : null}

        <section className="mt-tarjeta" aria-labelledby="mis-calc">
          <h2 id="mis-calc">Mis cálculos</h2>
          {guardados.length ? (
            <ul className="ce-lista">
              {guardados.map((c) => {
                const q = new URLSearchParams({ tipo: c.tipo, ...c.datos }).toString();
                return (
                  <li key={c.id} className="ce-fila-guardada">
                    <Link href={`/inversion/cuenta/importacion?${q}`}>{c.titulo}</Link> <span className="mt-ayuda">· {c.tipo === "importacion" ? "importación" : "exportación"}</span>
                    <form action={eliminarCalculoAccion}><input type="hidden" name="id" value={c.id} /><button type="submit" className="ce-quitar">Eliminar</button></form>
                  </li>
                );
              })}
            </ul>
          ) : <p>Aún no guardas ninguno.</p>}
        </section>

        <p className="mt-ayuda">
          Referencia, no asesoría: aranceles, tratados y permisos dependen de tu producto. Confírmalos con un agente de aduana y en el{" "}
          <a href="https://www.aduana.cl" target="_blank" rel="noopener noreferrer">Servicio Nacional de Aduanas ↗</a> y el <a href="https://www.sii.cl" target="_blank" rel="noopener noreferrer">SII ↗</a>.
        </p>
      </div>
    </div>
  );
}
