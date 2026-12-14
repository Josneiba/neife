"use client";

import { useId, useMemo, useState, type FormEvent } from "react";
import {
  calcularRentabilidadLocal,
  clasificarNegocio,
} from "@/lib/oportunidades/competencia";
import type { ResultadoCompetencia } from "@/lib/oportunidades/osm";
import { rubroLocalPorId } from "@/lib/oportunidades/local";
import type { InfoLocal } from "@/lib/oportunidades/plantillas";

const moneda = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });
const aNumero = (texto: string) => texto.trim() === "" ? Number.NaN : Number(texto);

function resultadoValido(valor: unknown): valor is ResultadoCompetencia {
  if (typeof valor !== "object" || valor === null || Array.isArray(valor)) return false;
  const resultado = valor as Record<string, unknown>;
  return typeof resultado.localidad === "string"
    && typeof resultado.radioM === "number" && Number.isFinite(resultado.radioM)
    && typeof resultado.total === "number" && Number.isInteger(resultado.total) && resultado.total >= 0
    && typeof resultado.masDe100 === "boolean"
    && Array.isArray(resultado.categorias)
    && resultado.categorias.every((categoria) => typeof categoria === "string")
    && Array.isArray(resultado.negocios)
    && resultado.negocios.every((negocio) => {
      if (typeof negocio !== "object" || negocio === null || Array.isArray(negocio)) return false;
      const datos = negocio as Record<string, unknown>;
      return typeof datos.id === "string" && typeof datos.nombre === "string"
        && typeof datos.categoria === "string" && typeof datos.osmUrl === "string"
        && (datos.direccion === null || typeof datos.direccion === "string")
        && (datos.distanciaM === null || (typeof datos.distanciaM === "number" && Number.isFinite(datos.distanciaM)))
        && (datos.horario === null || typeof datos.horario === "string")
        && (datos.sitioWeb === null || typeof datos.sitioWeb === "string");
    });
}

function errorDeRespuesta(valor: unknown): string | null {
  if (typeof valor !== "object" || valor === null || Array.isArray(valor)) return null;
  const error = (valor as Record<string, unknown>).error;
  return typeof error === "string" ? error : null;
}

function resultadoApi(valor: unknown): ResultadoCompetencia | null {
  if (typeof valor !== "object" || valor === null || Array.isArray(valor)) return null;
  const resultado = (valor as Record<string, unknown>).resultado;
  return resultadoValido(resultado) ? resultado : null;
}

function datosDelRubro(info: InfoLocal | undefined, categorias: ReturnType<typeof clasificarNegocio>, rubroInicial?: string): InfoLocal {
  return info
    ?? rubroLocalPorId(categorias[0]?.id)?.info
    ?? rubroLocalPorId(rubroInicial)?.info
    ?? rubroLocalPorId("otro")!.info;
}

export function VerificadorLocal({ info, nombre, rubroInicial }: { info?: InfoLocal; nombre?: string; rubroInicial?: string }) {
  const id = useId();
  const [idea, setIdea] = useState(nombre ?? rubroLocalPorId(rubroInicial)?.nombre ?? "");
  const [localidad, setLocalidad] = useState("");
  const [resultado, setResultado] = useState<ResultadoCompetencia | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [precio, setPrecio] = useState("");
  const [clientes, setClientes] = useState("");
  const [margen, setMargen] = useState("");
  const [costosFijos, setCostosFijos] = useState("");

  const categorias = useMemo(() => clasificarNegocio(idea), [idea]);
  const datos = datosDelRubro(info, categorias, rubroInicial);
  const radioM = info?.radioM ?? categorias[0]?.radioM ?? 1000;
  const estimacion = useMemo(() => {
    if ([precio, clientes, margen, costosFijos].some((valor) => valor.trim() === "")) return null;
    return calcularRentabilidadLocal({
      precioPromedio: aNumero(precio),
      clientesMes: aNumero(clientes),
      margenBrutoPct: aNumero(margen),
      costosFijos: aNumero(costosFijos),
    });
  }, [precio, clientes, margen, costosFijos]);

  async function buscar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setError("");
    setResultado(null);
    if (categorias.length === 0) {
      setError("No reconocí una categoría de OpenStreetMap con suficiente confianza. Prueba con un tipo concreto, como cafetería, ferretería, taller mecánico o peluquería.");
      return;
    }

    setCargando(true);
    try {
      const respuesta = await fetch("/api/inversion/oportunidades/competencia", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ idea, localidad, radioM }),
      });
      const payload: unknown = await respuesta.json();
      if (!respuesta.ok) {
        setError(errorDeRespuesta(payload) ?? "No se pudo completar la búsqueda. Inténtalo más tarde.");
        return;
      }
      const encontrado = resultadoApi(payload);
      if (!encontrado) {
        setError("La búsqueda respondió con datos no válidos. Inténtalo más tarde.");
        return;
      }
      setResultado(encontrado);
    } catch (fallo) {
      setError(fallo instanceof Error ? fallo.message : "No se pudo conectar con OpenStreetMap. Revisa tu conexión e inténtalo otra vez.");
    } finally {
      setCargando(false);
    }
  }

  const etiquetaOferta = resultado === null
    ? null
    : resultado.total === 0 && !resultado.masDe100
      ? "Sin registros encontrados"
      : resultado.masDe100
        ? "100+ registros"
      : resultado.total < datos.pocos
        ? "Pocos registros encontrados"
        : resultado.total >= datos.muchos
          ? "Muchos registros encontrados"
          : "Oferta intermedia en el mapa";
  const idNegocio = `${id}-idea`;
  const idLocalidad = `${id}-localidad`;

  return (
    <div className="op-verificador">
      <form className="op-verificador-busqueda" onSubmit={buscar}>
        <div className="op-verificador-campos">
          <label className="op-filtro" htmlFor={idNegocio}>
            <span>¿Qué negocio quieres abrir?</span>
            <input
              id={idNegocio}
              type="text"
              maxLength={120}
              required
              value={idea}
              onChange={(evento) => {
                setIdea(evento.target.value);
                setResultado(null);
                setError("");
              }}
              placeholder="Ej. cafetería de especialidad"
              autoComplete="off"
            />
          </label>
          <label className="op-filtro" htmlFor={idLocalidad}>
            <span>¿En qué barrio o comuna?</span>
            <input
              id={idLocalidad}
              type="text"
              maxLength={120}
              required
              value={localidad}
              onChange={(evento) => {
                setLocalidad(evento.target.value);
                setResultado(null);
                setError("");
              }}
              placeholder="Ej. Barrio Italia, Ñuñoa"
              autoComplete="address-level2"
            />
          </label>
        </div>
        {categorias.length > 0 ? (
          <p className="mt-ayuda">
            Buscaré {categorias.map((categoria) => categoria.nombre.toLocaleLowerCase("es-CL")).join(" y ")} en un radio de {radioM.toLocaleString("es-CL")} m.
          </p>
        ) : idea.trim() ? (
          <p className="mt-ayuda">Escribe una actividad concreta que pueda aparecer como categoría en un mapa.</p>
        ) : null}
        <button className="mt-btn" type="submit" disabled={cargando || !idea.trim() || !localidad.trim()}>
          {cargando ? "Buscando negocios…" : "Buscar negocios cercanos"}
        </button>
        <p className="mt-ayuda">La idea se clasifica en Neife. Solo la zona aproximada se envía al geocodificador de OpenStreetMap; el texto de tu proyecto no se comparte.</p>
        <p className="mt-ayuda">OpenStreetMap sirve para lugares y servicios mapeados; no es un registro completo de productores, fabricantes, importadores o exportadores.</p>
      </form>

      <div className="op-verificador-resultado" aria-live="polite">
        {cargando ? <p role="status">Consultando OpenStreetMap. Puede tardar unos segundos.</p> : null}
        {error ? (
          <div className="op-local-error" role="alert">
            <p>{error}</p>
            <a href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(localidad)}`} target="_blank" rel="noopener noreferrer">
              Abrir la zona en OpenStreetMap para buscar manualmente
            </a>
          </div>
        ) : null}
        {resultado ? (
          <section className="op-local-resultados" aria-labelledby={`${id}-resultado-titulo`}>
            <div className="op-local-resultados-cabecera">
              <div>
                <h3 id={`${id}-resultado-titulo`}>{resultado.masDe100 ? "100+ negocios encontrados" : `${resultado.total} ${resultado.total === 1 ? "negocio encontrado" : "negocios encontrados"}`}</h3>
                <p>{resultado.localidad} · radio aproximado de {resultado.radioM.toLocaleString("es-CL")} m</p>
              </div>
              {etiquetaOferta ? <span className="op-badge-local">{etiquetaOferta}</span> : null}
            </div>
            <p className="mt-ayuda">
              Es el número de registros que coinciden en OpenStreetMap, no un censo: puede faltar competencia o haber datos desactualizados. La etiqueta de oferta es una regla práctica del rubro, no una medida de demanda ni una recomendación para invertir.
            </p>
            {resultado.total === 0 && !resultado.masDe100 ? (
              <p className="op-local-aviso">No encontramos registros coincidentes en el mapa. Eso no significa que no existan negocios ni que haya clientes suficientes.</p>
            ) : (
              <>
              {resultado.masDe100 ? <p className="mt-ayuda">Mostrando los primeros 100 registros. El total supera el límite de resultados mostrados.</p> : null}
              <ul className="op-local-lista" tabIndex={0} aria-label="Negocios cercanos encontrados en OpenStreetMap">
                {resultado.negocios.map((negocio) => (
                  <li key={negocio.id}>
                    <div className="op-local-negocio">
                      <div>
                        <a href={negocio.osmUrl} target="_blank" rel="noopener noreferrer">{negocio.nombre}</a>
                        <span>{negocio.categoria}{negocio.direccion ? ` · ${negocio.direccion}` : ""}</span>
                        {negocio.horario ? <small>Horario registrado: {negocio.horario}</small> : null}
                      </div>
                      <span>{negocio.distanciaM === null ? "Distancia no disponible" : `≈ ${negocio.distanciaM.toLocaleString("es-CL")} m`}</span>
                    </div>
                    {negocio.sitioWeb ? <a className="op-local-web" href={negocio.sitioWeb} target="_blank" rel="noopener noreferrer">Sitio publicado</a> : null}
                  </li>
                ))}
              </ul>
              </>
            )}
            <p className="op-local-atribucion">
              Datos de OpenStreetMap, © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">colaboradores de OpenStreetMap</a>, licencia ODbL.
              {resultado.datosActualizados ? ` Base consultada: ${new Date(resultado.datosActualizados).toLocaleString("es-CL")}.` : ""}
            </p>
          </section>
        ) : null}
      </div>

      <details className="mt-avanzado">
        <summary>Estimar si tus números podrían sostener el negocio</summary>
        <p className="mt-ayuda">Este escenario usa solo tus supuestos; no estima ni revela las ganancias de los negocios listados. Deja un campo vacío si todavía no tienes un dato confiable.</p>
        <div className="op-verificador-campos op-local-rentabilidad">
          <label className="op-filtro" htmlFor={`${id}-precio`}>
            <span>Venta promedio por cliente (CLP)</span>
            <input id={`${id}-precio`} type="number" min="1" step="1" inputMode="numeric" value={precio} onChange={(evento) => setPrecio(evento.target.value)} placeholder="Sin dato" />
          </label>
          <label className="op-filtro" htmlFor={`${id}-clientes`}>
            <span>Clientes estimados al mes</span>
            <input id={`${id}-clientes`} type="number" min="0" step="1" inputMode="numeric" value={clientes} onChange={(evento) => setClientes(evento.target.value)} placeholder="Sin dato" />
          </label>
          <label className="op-filtro" htmlFor={`${id}-margen`}>
            <span>Margen bruto después del costo variable (%)</span>
            <input id={`${id}-margen`} type="number" min="0" max="100" step="0.1" inputMode="decimal" value={margen} onChange={(evento) => setMargen(evento.target.value)} placeholder="Sin dato" />
          </label>
          <label className="op-filtro" htmlFor={`${id}-fijos`}>
            <span>Costos fijos mensuales (CLP)</span>
            <input id={`${id}-fijos`} type="number" min="0" step="1" inputMode="numeric" value={costosFijos} onChange={(evento) => setCostosFijos(evento.target.value)} placeholder="Sin dato" />
          </label>
        </div>
        {estimacion ? (
          <div className="op-veredicto op-veredicto-medio" role="status">
            <h3>Escenario mensual según tus cifras</h3>
            <dl className="op-local-cifras">
              <div><dt>Ventas brutas</dt><dd>{moneda.format(estimacion.ventasMes)}</dd></div>
              <div><dt>Margen bruto</dt><dd>{moneda.format(estimacion.margenBrutoMes)}</dd></div>
              <div><dt>Resultado operativo antes de impuestos y costos no incluidos</dt><dd>{moneda.format(estimacion.resultadoOperativoMes)}</dd></div>
              <div><dt>Clientes para cubrir los costos fijos</dt><dd>{estimacion.clientesEquilibrio === null ? "No se alcanza con margen 0 %" : estimacion.clientesEquilibrio.toLocaleString("es-CL")}</dd></div>
            </dl>
          </div>
        ) : [precio, clientes, margen, costosFijos].every((valor) => valor.trim() !== "") ? (
          <p className="op-local-error" role="status">Revisa tus cifras: la venta promedio debe ser mayor que cero y el margen debe estar entre 0 % y 100 %.</p>
        ) : null}
        <p className="mt-ayuda">El cálculo no incluye impuestos, remuneración propia, financiamiento ni gastos que no ingresaste. No es una proyección garantizada.</p>
      </details>

      <details className="mt-avanzado">
        <summary>Señales y huecos que conviene comprobar en este rubro</summary>
        {datos.advertencia ? <p className="mt-aviso">{datos.advertencia}</p> : null}
        <h3 className="mt-subtitulo">Ángulos que podrías investigar</h3>
        <ul className="mt-vineta">{datos.huecos.map((hueco) => <li key={hueco}>{hueco}</li>)}</ul>
        <h3 className="mt-subtitulo">Qué revisar en cada negocio</h3>
        <ul className="mt-vineta">{datos.senalesDeHueco.map((senal) => <li key={senal}>{senal}</li>)}</ul>
        <p className="mt-ayuda">Estas son comprobaciones generales; OpenStreetMap no entrega reseñas ni verifica si los locales siguen abiertos. Confirma la información con cada negocio y con potenciales clientes.</p>
      </details>
    </div>
  );
}
