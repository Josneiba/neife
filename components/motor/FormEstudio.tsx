"use client";

import Link from "next/link";
import { useActionState } from "react";
import { guardarEstudioAccion, type EstadoForm } from "@/lib/acciones/motor";
import { NOMBRE_TIPO } from "@/lib/motor/contenido";
import { SENALES } from "@/lib/motor/entrada";
import { Etiq } from "./Etiq";
import { Mensajes } from "./Mensajes";

const INICIAL: EstadoForm = { errores: [], valores: {} };

type Props = {
  negocioId: number;
  /** Valores con los que parte el formulario (vacíos en el primer estudio; los del estudio anterior después). */
  inicial: Record<string, string>;
  /** Ejemplos que se ven como texto de ayuda dentro de los campos vacíos. */
  ejemplos: Record<string, string>;
  /** Frases de ayuda según el historial real (por ejemplo, «tus últimas ventas promediaron…»). */
  pistas?: Partial<Record<string, string>>;
};

function Campo({ nombre, etiqueta, unidad, ayuda, pista, v, ej, tipo = "decimal" }: { nombre: string; etiqueta: string; unidad?: string; ayuda?: string; pista?: string; v: Record<string, string>; ej: Record<string, string>; tipo?: "decimal" | "numeric" | "text" }) {
  return (
    <label className="mt-campo">
      <span>{etiqueta}{unidad ? <small> ({unidad})</small> : null}</span>
      <input name={nombre} defaultValue={v[nombre] ?? ""} placeholder={ej[nombre] ?? ""} inputMode={tipo === "text" ? undefined : tipo} autoComplete="off" />
      {ayuda ? <em className="mt-ayuda">{ayuda}</em> : null}
      {pista ? <em className="mt-pista">{pista}</em> : null}
    </label>
  );
}

export function FormEstudio({ negocioId, inicial, ejemplos, pistas = {} }: Props) {
  const [estado, accion, pendiente] = useActionState(guardarEstudioAccion, INICIAL);
  const v = Object.keys(estado.valores).length ? estado.valores : inicial;
  const c = { v, ej: ejemplos };
  return (
    <form action={accion} className="mt-form mt-form-ancho" noValidate>
      <input type="hidden" name="negocioId" value={negocioId} />
      <Mensajes errores={estado.errores} />
      <p className="mt-sugerencia">¿Poco tiempo? Solo <b>necesitas llenar las secciones 1 a 4</b>: lo demás ya viene con valores razonables y está en «Opciones avanzadas». También puedes hacer una <Link href="/inversion/motor/rapido">estimación rápida</Link> partiendo de un tipo de negocio.</p>

      <fieldset className="mt-grupo">
        <legend>1 · Qué estás evaluando</legend>
        <label className="mt-campo">
          <span>Tipo de estudio</span>
          <select name="tipo" defaultValue={v.tipo ?? "desde_cero"}>
            {Object.entries(NOMBRE_TIPO).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
        </label>
        <Campo nombre="inicioPeriodo" etiqueta="Primer mes del estudio" ayuda="Formato 2027-03. Es el mes en que empieza a correr el estudio (para un negocio nuevo, cuando abriría)." tipo="text" {...c} />
        <Campo nombre="horizonteMeses" etiqueta="Horizonte" unidad="meses" ayuda="De 3 a 60. Con menos de 12 no se ve un año completo." tipo="numeric" {...c} />
        <fieldset className="mt-opciones mt-opciones-col">
          <legend>¿Qué respalda tu estimación de ventas? <Etiq e="USER_PROVIDED" /></legend>
          {SENALES.map((s) => (
            <label key={s.id}>
              <input type="radio" name="senalDemanda" value={s.id} defaultChecked={v.senalDemanda === s.id} />
              <span><b>{s.texto}</b> <small>{s.ayuda}</small></span>
            </label>
          ))}
          <em className="mt-ayuda">Ser honesto aquí es lo más importante: «hay pocos competidores» no cuenta como señal de demanda. Sin una señal propia, el estudio no puede pasar de «requiere validación».</em>
        </fieldset>
      </fieldset>

      <fieldset className="mt-grupo">
        <legend>2 · Dinero disponible y necesario</legend>
        <Campo nombre="inversionInicial" etiqueta="Inversión inicial" unidad="$" ayuda="Equipamiento, habilitación, permisos, inventario inicial y garantías: lo que pagas antes de vender." {...c} />
        <Campo nombre="capitalDisponible" etiqueta="Capital disponible" unidad="$" ayuda="Todo lo que puedes poner, sin contar plata que necesitas para vivir." {...c} />
      </fieldset>

      <fieldset className="mt-grupo">
        <legend>3 · Cada unidad que vendes</legend>
        <Campo nombre="precioUnitario" etiqueta="Precio de venta" unidad="$ por unidad" ayuda="Sin IVA si tu negocio lo recupera." {...c} />
        <Campo nombre="costoVariableUnitario" etiqueta="Costo variable" unidad="$ por unidad" ayuda="Lo que cuesta producir o comprar una unidad: materiales, mercadería, comisiones, envase." {...c} />
      </fieldset>

      <fieldset className="mt-grupo">
        <legend>4 · Cada mes</legend>
        <Campo nombre="costosFijosMensuales" etiqueta="Costos fijos" unidad="$ por mes" ayuda="Arriendo, sueldos, cuentas, marketing fijo, contador… lo que pagas aunque no vendas." {...c} />
        <Campo nombre="unidadesMesCentral" etiqueta="Unidades por mes cuando ya esté estable" unidad="unidades" pista={pistas.unidadesMesCentral} {...c} />
        <Campo nombre="capacidadUnidadesMes" etiqueta="Capacidad máxima" unidad="unidades por mes, opcional" ayuda="Lo máximo que puedes atender. Sirve para avisarte si supones vender casi todo lo que puedes." {...c} />
        <Campo nombre="mesesRampa" etiqueta="Meses para llegar al volumen estable" unidad="meses" ayuda="Los negocios nuevos rara vez parten a ritmo completo. 0 = desde el primer mes." tipo="numeric" {...c} />
        <Campo nombre="rampaInicialPct" etiqueta="Ventas del primer mes" unidad="% del volumen estable" tipo="numeric" {...c} />
      </fieldset>

      <details className="mt-avanzado mt-avanzado-grande" open={estado.errores.length > 0}>
        <summary>Opciones avanzadas <small>(cobros, impuestos, escenarios y factor de realismo; ya vienen con valores de partida)</small></summary>
        <fieldset className="mt-grupo">
          <legend>5 · Cobros, pagos e impuestos</legend>
          <Campo nombre="diasCobro" etiqueta="Días que tardas en cobrar" unidad="días" ayuda="0 si cobras al contado. Si vendes a crédito, necesitas más capital." tipo="numeric" {...c} />
          <Campo nombre="diasPago" etiqueta="Días que tardas en pagar a proveedores" unidad="días" tipo="numeric" {...c} />
          <Campo nombre="impuestoPct" etiqueta="Impuesto sobre el resultado positivo" unidad="%" ayuda="Si lo dejas en 0 el estudio no incluye impuestos y te lo advierte. Consulta con un contador qué corresponde." {...c} />
          <Campo nombre="tasaDescuentoAnual" etiqueta="Tasa de descuento anual" unidad="%, opcional" ayuda="Solo si quieres el valor presente neto. Si la dejas vacía no se calcula." {...c} />
        </fieldset>

        <fieldset className="mt-grupo">
          <legend>6 · Escenarios <Etiq e="ASSUMPTION" /></legend>
          <p className="mt-ayuda">El central usa tus datos tal cual. Aquí defines qué pasa si sale peor o mejor. Los valores de partida son supuestos genéricos, no datos de tu mercado: ajústalos si tienes información. Cada número es un porcentaje del valor central (100 = igual).</p>
          <div className="mt-esc">
            <div>
              <h3>Adverso</h3>
              <Campo nombre="advVolumen" etiqueta="Volumen de ventas" unidad="%" tipo="numeric" {...c} />
              <Campo nombre="advPrecio" etiqueta="Precio" unidad="%" tipo="numeric" {...c} />
              <Campo nombre="advCostoVariable" etiqueta="Costo variable" unidad="%" tipo="numeric" {...c} />
              <Campo nombre="advCostosFijos" etiqueta="Costos fijos" unidad="%" tipo="numeric" {...c} />
              <Campo nombre="advRetraso" etiqueta="Retraso de apertura" unidad="meses" tipo="numeric" {...c} />
            </div>
            <div>
              <h3>Favorable</h3>
              <Campo nombre="favVolumen" etiqueta="Volumen de ventas" unidad="%" tipo="numeric" {...c} />
              <Campo nombre="favPrecio" etiqueta="Precio" unidad="%" tipo="numeric" {...c} />
              <Campo nombre="favCostoVariable" etiqueta="Costo variable" unidad="%" tipo="numeric" {...c} />
              <Campo nombre="favCostosFijos" etiqueta="Costos fijos" unidad="%" tipo="numeric" {...c} />
              <Campo nombre="favRetraso" etiqueta="Retraso de apertura" unidad="meses" tipo="numeric" {...c} />
            </div>
          </div>
        </fieldset>

        <fieldset className="mt-grupo">
          <legend>7 · Factor de realismo <Etiq e="ASSUMPTION" /></legend>
          <Campo nombre="factorRealismo" etiqueta="Multiplicador del volumen en todos los escenarios" unidad="1 = sin cambio" ayuda="Entre 0,3 y 1,5. Si en estudios anteriores vendiste menos de lo estimado, puedes bajarlo para ser más realista." pista={pistas.factorRealismo} {...c} />
        </fieldset>

      </details>

      <button className="btn inv-btn mt-btn" type="submit" disabled={pendiente}>{pendiente ? "Calculando…" : "Calcular y guardar estudio"}</button>
      <p className="mt-ayuda">Guardar crea una versión nueva: los estudios anteriores no se modifican. El cálculo se hace en el servidor y queda registrada la versión del algoritmo.</p>
    </form>
  );
}
