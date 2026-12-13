"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HaceTiempo } from "./HaceTiempo";
import { useAhora } from "@/components/inversion/useNoticias";
import { clp } from "@/lib/motor/formato";
import { filtrarOportunidades } from "@/lib/oportunidades/filtros";
import { NOMBRE_FUERZA } from "@/lib/oportunidades/senales";
import type { FuerzaSenal } from "@/lib/oportunidades/senales";
import type { PanoramaOportunidades, ResumenOportunidad } from "@/lib/oportunidades/fuentes";

type Estado = { cargando: boolean; actualizando: boolean; datos: PanoramaOportunidades | null; fallo: boolean };

const VIGENTE_MS = 10 * 60_000;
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
  const visibles = filtrarOportunidades(todas, { categoria, presupuestoMax, sinCapital, habilidad, fuerza });
  const conSenal = visibles.filter((o) => o.fuerza !== "ninguna");
  const sinSenal = visibles.filter((o) => o.fuerza === "ninguna");
  const sinFuente = !!estado.datos && estado.datos.conDatos === 0;
  const filtrosActivos = !!categoria || !!presupuesto || sinCapital || !!habilidad || !!fuerza;
  const limpiarFiltros = () => {
    setCategoria("");
    setPresupuesto("");
    setSinCapital(false);
    setHabilidad("");
    setFuerza("");
  };

  return (
    <div className="op-lista-caja">
      {estado.cargando ? <p className="pan-estado" role="status">Buscando señales en las noticias de Chile…</p> : null}
      {estado.fallo && !estado.datos ? <p className="pan-estado" role="status">No pude cargar las oportunidades ahora. Prueba de nuevo en unos minutos.</p> : null}
      {sinFuente ? <p className="pan-estado" role="status">No pude consultar las noticias ahora, así que no puedo decirte qué señales hay hoy. Abajo están las ideas de referencia; vuelve a intentar en unos minutos.</p> : null}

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

      {categorias.length > 1 ? (
        <div className="pan-subtabs op-filtros" role="group" aria-label="Filtrar por rubro">
          <button type="button" className="pan-chip" aria-pressed={categoria === ""} onClick={() => setCategoria("")}>Todas</button>
          {categorias.map((c) => <button key={c} type="button" className="pan-chip" aria-pressed={categoria === c} onClick={() => setCategoria(c)}>{c}</button>)}
        </div>
      ) : null}

      {estado.datos && filtrosActivos && visibles.length === 0 ? (
        <p className="pan-estado" role="status">No encontré oportunidades con esos filtros. Sube el presupuesto, cambia la habilidad o señal, elimina “sin capital” o limpia los filtros.</p>
      ) : conSenal.length ? (
        <ul className="op-lista" aria-label="Oportunidades con señal reciente">{conSenal.map((o) => <Tarjeta key={o.id} o={o} ahora={ahora} />)}</ul>
      ) : estado.datos && !sinFuente && !estado.cargando ? (
        <p className="pan-estado" role="status">Hoy no encontré noticias que apunten a una necesidad nueva{categoria ? " en este rubro" : ""}. Eso también es información: no fuerces una oportunidad que el mercado no está mostrando.</p>
      ) : null}

      {sinSenal.length ? (
        <details className="mt-avanzado op-sin-senal">
          <summary>{sinFuente ? "Ideas de referencia" : "Otras ideas sin noticias recientes"} ({sinSenal.length})</summary>
          <ul className="op-lista">{sinSenal.map((o) => <Tarjeta key={o.id} o={o} ahora={ahora} />)}</ul>
        </details>
      ) : null}

      {estado.datos ? (
        <div className="pan-controles">
          <span className="pan-actualizado" role="status" aria-live="polite">
            {estado.actualizando ? "Actualizando…" : estado.datos.actualizado ? <>Noticias consultadas <HaceTiempo desde={estado.datos.actualizado} /></> : ""}
          </span>
          <button type="button" className="pan-boton" onClick={() => cargar(true)} disabled={estado.actualizando}>Actualizar</button>
        </div>
      ) : null}
      <p className="pan-pie">* Cifras de referencia del motor para tener un orden de magnitud, con la demanda como supuesto. Son estimaciones genéricas, no cotizaciones ni promesas de resultado. Las noticias son de medios públicos; Neife no es autor ni respalda su contenido.</p>
    </div>
  );
}
