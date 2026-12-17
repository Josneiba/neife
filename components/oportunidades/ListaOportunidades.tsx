"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HaceTiempo } from "./HaceTiempo";
import { useAhora } from "@/components/inversion/useNoticias";
import { clp } from "@/lib/motor/formato";
import { filtrarOportunidades, mismoTemaDeNegocio } from "@/lib/oportunidades/filtros";
import { NOMBRE_FUERZA } from "@/lib/oportunidades/senales";
import type { FuerzaSenal } from "@/lib/oportunidades/senales";
import type { PanoramaOportunidades, ResumenOportunidad } from "@/lib/oportunidades/fuentes";

type Estado = { cargando: boolean; actualizando: boolean; datos: PanoramaOportunidades | null; fallo: boolean };

const VIGENTE_MS = 10 * 60_000;
const TANDA = 12;
let guardado: { datos: PanoramaOportunidades; en: number } | null = null;
let enVuelo: Promise<PanoramaOportunidades | null> | null = null;

function pedir(): Promise<PanoramaOportunidades | null> {
  if (enVuelo) return enVuelo;
  enVuelo = fetch("/api/inversion/oportunidades")
    .then((r) => r.json() as Promise<PanoramaOportunidades & { ok?: boolean }>)
    .then((j) => (Array.isArray(j.oportunidades) ? j : null))
    .then((d) => {
      if (d && d.conDatos > 0) guardado = { datos: d, en: Date.now() };
      return d;
    })
    .catch(() => null)
    .finally(() => {
      enVuelo = null;
    });
  return enVuelo;
}

const rango = (r: ResumenOportunidad) => `${clp(r.inversionBajo)} a ${clp(r.inversionAlto)}`;
function Tarjeta({ o, ahora }: { o: ResumenOportunidad; ahora: number }) {
  void ahora;
  return (
    <li className={`op-tarjeta op-fuerza-${o.fuerza}`}>
      <div className="op-cab">
        <span className="op-categoria">{o.categoria}</span>
        <span className={`op-fuerza op-fuerza-${o.fuerza}`}>{NOMBRE_FUERZA[o.fuerza]}</span>
      </div>
      <h3><Link href={`/inversion/oportunidades/${o.id}`} className="hub-total">{o.nombre}</Link></h3>
      <p>{o.resumen}</p>
      <div className="op-badges">
        {o.inicioSinCapital ? <span>Inicio sin capital</span> : null}
        {o.local ? <span className="op-badge-local">Negocio local: verifica tu zona</span> : null}
      </div>
      <ul className="op-habilidades" aria-label="Habilidades necesarias">
        {(o.habilidades ?? []).slice(0, 3).map((h) => <li key={h}>{h}</li>)}
      </ul>
      {o.nNoticias ? (
        <p className="op-evidencia">
          {o.nNoticias} {o.nNoticias === 1 ? "noticia" : "noticias"} de {o.nMedios} {o.nMedios === 1 ? "medio" : "medios"}
          {o.ultima ? <> · la última <HaceTiempo desde={o.ultima} /></> : null}
        </p>
      ) : (
        <p className="op-evidencia">No encontré noticias recientes que apunten a esto.</p>
      )}
      <dl className="op-cifras">
        <div><dt>Inversión inicial</dt><dd>{rango(o)}</dd></div>
        <div><dt>Dinero total necesario</dt><dd>{clp(o.capitalTotal)}</dd></div>
        <div><dt>Ganancia mensual estable*</dt><dd>{clp(o.gananciaMensual)}</dd></div>
        <div><dt>Recuperas en*</dt><dd>{o.mesesRecuperacion === null ? "Más de 2 años" : `${o.mesesRecuperacion} meses`}</dd></div>
      </dl>
      <span className="btn inv-btn inv-btn-auto op-ver" aria-hidden="true">Ver fundamento y cómo empezar</span>
    </li>
  );
}

/**
 * Lista de oportunidades de negocio en Chile según las noticias recientes. Muestra al instante lo que ya se había traído,
 * se renueva sola cada 10 minutos mientras la persona mira y los «hace X» avanzan solos cada minuto.
 */
export function ListaOportunidades() {
  const ahora = useAhora();
  const [estado, setEstado] = useState<Estado>(() => ({ cargando: !guardado, actualizando: false, datos: guardado?.datos ?? null, fallo: false }));
  const [categoria, setCategoria] = useState<string>("");
  const [presupuesto, setPresupuesto] = useState("");
  const [sinCapital, setSinCapital] = useState(false);
  const [habilidad, setHabilidad] = useState("");
  const [fuerza, setFuerza] = useState<FuerzaSenal | "">("");
  const [tipo, setTipo] = useState<"" | "local">("");
  const [cantidadVisible, setCantidadVisible] = useState(TANDA);
  const [buscandoMas, setBuscandoMas] = useState(false);
  const [resultadoBusqueda, setResultadoBusqueda] = useState("");
  const [idsNuevos, setIdsNuevos] = useState<string[]>([]);
  const listaRef = useRef<HTMLUListElement | null>(null);
  const vivo = useRef(true);
  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
    };
  }, []);

  const cargar = useCallback((forzar: boolean) => {
    if (guardado && !forzar && Date.now() - guardado.en < VIGENTE_MS) {
      setEstado({ cargando: false, actualizando: false, datos: guardado.datos, fallo: false });
      return;
    }
    setEstado((e) => ({ ...e, cargando: !e.datos, actualizando: true }));
    void pedir().then((d) => {
      if (!vivo.current) return;
      setEstado((e) => ({ cargando: false, actualizando: false, datos: d && (d.conDatos > 0 || !e.datos) ? d : e.datos, fallo: !d }));
    });
  }, []);

  useEffect(() => cargar(false), [cargar]);
  useEffect(() => {
    if (!ahora || document.visibilityState !== "visible") return;
    if (guardado && Date.now() - guardado.en >= VIGENTE_MS && !enVuelo) cargar(true);
  }, [ahora, cargar]);

  const todas = estado.datos?.oportunidades ?? [];
  const categorias = useMemo(() => [...new Set(todas.map((o) => o.categoria))].sort(), [todas]);
  const habilidades = useMemo(() => [...new Set(todas.flatMap((o) => o.habilidades))].sort(), [todas]);
  const numeroPresupuesto = Number(presupuesto);
  const presupuestoMax = presupuesto.trim() === "" || !Number.isFinite(numeroPresupuesto) ? null : numeroPresupuesto;
  const visibles = filtrarOportunidades(todas, { categoria, presupuestoMax, sinCapital, habilidad, fuerza, tipo });
  // Solo se muestra lo que tiene respaldo en noticias recientes: sin respaldo no hay una necesidad demostrada.
  const conSenal = visibles.filter((o) => o.fuerza !== "ninguna");
  const idsPrioritarios = new Set(idsNuevos);
  const conSenalOrdenadas = idsNuevos.length
    ? [...conSenal.filter((o) => idsPrioritarios.has(o.id)), ...conSenal.filter((o) => !idsPrioritarios.has(o.id))]
    : conSenal;
  const ocultas = todas.filter((o) => o.fuerza === "ninguna").length;
  const sinFuente = !!estado.datos && estado.datos.conDatos === 0;
  const filtrosActivos = !!categoria || !!presupuesto || sinCapital || !!habilidad || !!fuerza || !!tipo;
  const limpiarFiltros = () => {
    setCategoria("");
    setPresupuesto("");
    setSinCapital(false);
    setHabilidad("");
    setFuerza("");
    setTipo("");
  };
  useEffect(() => setCantidadVisible(TANDA), [categoria, presupuesto, sinCapital, habilidad, fuerza, tipo]);
  useEffect(() => {
    if (idsNuevos.length) listaRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [idsNuevos]);

  const mostrarMas = async () => {
    if (cantidadVisible < conSenalOrdenadas.length) {
      setCantidadVisible((cantidad) => cantidad + TANDA);
      return;
    }
    if (buscandoMas) return;
    setBuscandoMas(true);
    setResultadoBusqueda("");
    try {
      const respuesta = await fetch("/api/inversion/descubrimiento", { method: "POST", signal: AbortSignal.timeout(55_000) });
      const resultado = await respuesta.json() as {
        ok?: boolean;
        error?: string;
        omitida?: boolean;
        motivo?: string | null;
        consultas?: number;
        nuevas?: number;
        actualizadas?: number;
        fuentesCaidas?: number;
        oportunidadesNuevas?: ResumenOportunidad[];
      };
      if (!respuesta.ok || !resultado.ok) throw new Error(resultado.error || "No pude buscar oportunidades ahora.");
      if (resultado.omitida) {
        setIdsNuevos([]);
        setResultadoBusqueda(resultado.motivo || "Ya hay una búsqueda reciente en curso. Espera un momento antes de volver a intentarlo.");
        return;
      }
      const actuales = estado.datos?.oportunidades ?? [];
      const conocidas = [...actuales.filter((o) => o.fuerza !== "ninguna")];
      const nuevas = (resultado.oportunidadesNuevas ?? []).filter((o) => {
        if (o.fuerza === "ninguna" || actuales.some((x) => x.id === o.id)) return false;
        if (conocidas.some((x) => x.categoria === o.categoria && mismoTemaDeNegocio(x.temaClave ?? x.nombre, o.temaClave ?? o.nombre))) return false;
        conocidas.push(o);
        return true;
      }).sort((a, b) => b.puntaje - a.puntaje);
      setIdsNuevos(nuevas.map((o) => o.id));
      if (estado.datos && nuevas.length) {
        const datos = {
          ...estado.datos,
          oportunidades: [...nuevas, ...actuales],
          conDatos: estado.datos.conDatos + nuevas.length,
          actualizado: Date.now(),
        };
        guardado = { datos, en: Date.now() };
        if (vivo.current) {
          setEstado((e) => ({ ...e, cargando: false, actualizando: false, datos, fallo: false }));
          setCantidadVisible((cantidad) => Math.max(cantidad, TANDA + nuevas.length));
        }
      }
      const resumen = nuevas.length
        ? `Encontré ${nuevas.length} ${nuevas.length === 1 ? "oportunidad nueva" : "oportunidades nuevas"}; las añadí al inicio de la lista.`
        : (resultado.nuevas ?? 0) > 0
          ? "La búsqueda detectó hallazgos parecidos a oportunidades ya mostradas; no repetí sus tarjetas."
          : (resultado.actualizadas ?? 0) > 0
            ? "No aparecieron oportunidades distintas. La búsqueda encontró evidencia para ideas ya registradas y evitó duplicarlas."
            : `No encontré nuevas oportunidades verificables en ${resultado.consultas ?? 0} consultas. Mantengo los resultados con evidencia que ya estaban cargados.`;
      const fuentes = (resultado.fuentesCaidas ?? 0) > 0 ? ` ${resultado.fuentesCaidas} fuentes no respondieron.` : "";
      setResultadoBusqueda(`${resumen}${fuentes}`);
    } catch (error) {
      const mensaje = error instanceof DOMException && error.name === "TimeoutError"
        ? "La búsqueda tardó demasiado y se canceló la espera. Puedes volver a intentarlo; no se mostrarán ideas sin evidencia."
        : error instanceof Error ? error.message : "No pude buscar oportunidades ahora.";
      console.error("[oportunidades] Falló la búsqueda de más oportunidades.", error);
      if (vivo.current) setResultadoBusqueda(mensaje);
    } finally {
      if (vivo.current) setBuscandoMas(false);
    }
  };

  const actualizarSenales = () => {
    // Cuando ya están visibles todas las oportunidades actuales, actualizar también debe avanzar la búsqueda.
    if (cantidadVisible >= conSenalOrdenadas.length) {
      void mostrarMas();
      return;
    }
    cargar(true);
  };

  return (
    <div className="op-lista-caja">
      {estado.cargando ? <p className="pan-estado" role="status">Buscando señales en las noticias de Chile…</p> : null}
      {estado.fallo && !estado.datos ? <p className="pan-estado" role="status">No pude cargar las oportunidades ahora. Prueba de nuevo en unos minutos.</p> : null}
      {sinFuente ? <p className="pan-estado" role="status">No pude consultar las noticias ahora, así que no puedo decirte qué se necesita hoy y no muestro ideas sin respaldo. Vuelve a intentar en unos minutos.</p> : null}

      {todas.length ? (
        <section className="op-filtros-panel" aria-labelledby="op-filtros-titulo">
          <h2 id="op-filtros-titulo" className="mt-sr">Filtros de oportunidades</h2>
          <div className="op-filtros-campos">
            <label className="op-filtro">
              <span>Presupuesto máximo</span>
              <input type="number" min="0" step="100000" inputMode="numeric" value={presupuesto} onChange={(e) => setPresupuesto(e.target.value)} placeholder="Ej. 5000000" />
            </label>
            <label className="op-filtro">
              <span>Habilidad que tengo</span>
              <select value={habilidad} onChange={(e) => setHabilidad(e.target.value)}>
                <option value="">Cualquier habilidad</option>
                {habilidades.map((h) => <option key={h} value={h}>{h}</option>)}
              </select>
            </label>
            <label className="op-filtro">
              <span>Fuerza de la señal</span>
              <select value={fuerza} onChange={(e) => setFuerza(e.target.value as FuerzaSenal | "")}>
                <option value="">Todas las señales</option>
                <option value="alta">Señal fuerte</option>
                <option value="media">Señal moderada</option>
                <option value="baja">Señal débil</option>
              </select>
            </label>
            <button type="button" className="pan-chip op-sin-capital" aria-pressed={sinCapital} onClick={() => setSinCapital((v) => !v)}>Sin capital inicial</button>
          </div>
          {filtrosActivos ? <button type="button" className="pan-boton" onClick={limpiarFiltros}>Limpiar filtros</button> : null}
          {sinCapital ? (
            <p className="op-recomendacion" role="status">
              Recomendación: <Link href="/inversion/oportunidades/fondos-postulacion">Servicio de postulación a fondos y concursos</Link>. Puedes empezar con herramientas propias, pero habrá costos de constitución, permisos y formación.
            </p>
          ) : null}
        </section>
      ) : null}

      {todas.length ? (
        <section className="op-local-aviso" aria-labelledby="op-local-titulo">
          <h2 id="op-local-titulo">¿Ya tienes en mente un local, un taller o un servicio?</h2>
          <p>Aunque una noticia muestre que algo se necesita, tu zona puede tener ya demasiados negocios iguales. Antes de abrir, comprueba cuántos hay y qué falta. Este verificador no demuestra que haya demanda: solo evita que abras uno igual a los que ya existen.</p>
          <Link className="btn inv-btn inv-btn-auto" href="/inversion/oportunidades/local">Verificar si mi zona está saturada</Link>
        </section>
      ) : null}

      {todas.length ? (
        <div className="pan-subtabs op-filtros" role="group" aria-label="Filtrar por tipo de negocio">
          <button type="button" className="pan-chip" aria-pressed={tipo === ""} onClick={() => setTipo("")}>Todos los tipos</button>
          <button type="button" className="pan-chip" aria-pressed={tipo === "local"} onClick={() => setTipo("local")}>Negocio local o de zona</button>
        </div>
      ) : null}

      {categorias.length > 1 ? (
        <div className="pan-subtabs op-filtros" role="group" aria-label="Filtrar por rubro">
          <button type="button" className="pan-chip" aria-pressed={categoria === ""} onClick={() => setCategoria("")}>Todas</button>
          {categorias.map((c) => <button key={c} type="button" className="pan-chip" aria-pressed={categoria === c} onClick={() => setCategoria(c)}>{c}</button>)}
        </div>
      ) : null}

      {estado.datos && filtrosActivos && visibles.length === 0 ? (
        <p className="pan-estado" role="status">No encontré oportunidades con esos filtros. Sube el presupuesto, cambia la habilidad o señal, elimina “sin capital” o limpia los filtros.</p>
      ) : conSenalOrdenadas.length ? (
        <ul ref={listaRef} id="op-resultados" className="op-lista" aria-label="Oportunidades con señal reciente">{conSenalOrdenadas.slice(0, cantidadVisible).map((o) => <Tarjeta key={o.id} o={o} ahora={ahora} />)}</ul>
      ) : estado.datos && !sinFuente && !estado.cargando ? (
        <p className="pan-estado" role="status">Hoy no encontré noticias que apunten a una necesidad nueva{categoria ? " en este rubro" : ""}. Eso también es información: no fuerces una oportunidad que el mercado no está mostrando.</p>
      ) : null}
      {estado.datos ? (
        <section className="op-mas-panel" aria-label="Más oportunidades">
          <div className="op-mas-mensajes">
            <p className="op-mas-cuenta">
              Mostrando {Math.min(cantidadVisible, conSenalOrdenadas.length)} de {conSenalOrdenadas.length} oportunidades con señal.
            </p>
            {ocultas > 0 ? <p className="op-mas-ayuda">{ocultas} {ocultas === 1 ? "idea no tiene" : "ideas no tienen"} noticias recientes verificables; no se muestran como oportunidades.</p> : null}
            {buscandoMas ? (
              <p className="op-mas-estado" role="status" aria-live="polite">Consultando hasta 16 búsquedas en Google Noticias, Bing Noticias y medios chilenos como Cooperativa Economía, Diario Financiero y CIPER; puede tardar hasta 50 segundos. Solo se agregarán ideas con evidencia verificable.</p>
            ) : resultadoBusqueda ? (
              <p className="op-mas-estado" role="status" aria-live="polite">{resultadoBusqueda}</p>
            ) : null}
          </div>
          <div className="op-mas-acciones">
            <button type="button" className="pan-boton op-mas-principal" onClick={() => void mostrarMas()} disabled={buscandoMas}>
              {buscandoMas ? "Buscando oportunidades…" : cantidadVisible < conSenalOrdenadas.length ? "Mostrar más oportunidades" : "Buscar nuevas oportunidades"}
            </button>
            <button type="button" className="pan-boton op-mas-secundario" onClick={actualizarSenales} disabled={estado.actualizando || buscandoMas}>
              {estado.actualizando ? "Actualizando…" : cantidadVisible >= conSenalOrdenadas.length ? "Actualizar señales y buscar nuevas" : "Actualizar señales"}
            </button>
          </div>
          <p className="op-mas-actualizado" role="status">
            {estado.datos.actualizado ? <>Consulta más antigua del listado: <HaceTiempo desde={estado.datos.actualizado} /></> : "Sin actualización reciente"}
          </p>
        </section>
      ) : null}
      <p className="pan-pie">* Cifras de referencia del motor para tener un orden de magnitud, con la demanda como supuesto. Son estimaciones genéricas, no cotizaciones ni promesas de resultado. Las noticias son de medios públicos; Neife no es autor ni respalda su contenido.</p>
    </div>
  );
}
