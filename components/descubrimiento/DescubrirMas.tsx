"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { HaceTiempo } from "@/components/oportunidades/HaceTiempo";
import { NOMBRE_PATRON } from "@/lib/descubrimiento/lexico";
import { NOMBRE_FUERZA } from "@/lib/oportunidades/senales";
import type { Estadisticas, Orden, ResumenHallazgo, TipoEvidencia } from "@/lib/descubrimiento/tipos";
import "./descubrimiento.css";

type Estado = Estadisticas & { categorias: string[] };
type Pagina = { ok: boolean; items: ResumenHallazgo[]; total: number; siguiente: number | null; estado: Estado };

const TIPO_TXT: Record<TipoEvidencia, string> = { noticia: "Noticia", oficial: "Fuente oficial", informe: "Informe o estudio", norma: "Norma" };
const CLAVE_VISTAS = "neife-desc-vistas";
const POR_PAGINA = 12;

function leerVistas(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE_VISTAS) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(-200) : [];
  } catch {
    return [];
  }
}
function guardarVistas(v: string[]) {
  try {
    localStorage.setItem(CLAVE_VISTAS, JSON.stringify(v.slice(-200)));
  } catch {
    /* sin almacenamiento: no pasa nada */
  }
}

function Tarjeta({ h }: { h: ResumenHallazgo }) {
  return (
    <li className={`op-tarjeta op-fuerza-${h.fuerza}`}>
      <div className="op-cab">
        <span className="op-categoria">{h.categoria}</span>
        {h.puntaje > 0 ? <span className={`op-fuerza op-fuerza-${h.fuerza}`}>{NOMBRE_FUERZA[h.fuerza]} · {Math.round(h.puntaje)}/100</span> : <span className="op-fuerza">Idea de referencia</span>}
      </div>
      <div className="ds-acciones">
        {h.nuevo ? <span className="ds-nueva">Nueva</span> : null}
        {h.patron ? <span className="ds-chip">{NOMBRE_PATRON[h.patron]}</span> : null}
        {h.origen === "emergente" ? <span className="ds-chip">Detectada automáticamente</span> : <span className="ds-chip">Catálogo</span>}
      </div>
      <h3><Link href={`/inversion/oportunidades/${h.slug}`} className="hub-total">{h.titulo}</Link></h3>
      <p>{h.resumen}</p>
      <p className="ds-sub">Por qué existiría la necesidad</p>
      <p>{h.mecanismo}</p>
      {h.angulos.length ? (
        <>
          <p className="ds-sub">Ángulos de negocio para explorar</p>
          <ul className="ds-angulos">{h.angulos.slice(0, 3).map((a) => <li key={a}>{a}</li>)}</ul>
        </>
      ) : null}
      {h.evidencias.length ? (
        <>
          <p className="ds-sub">Evidencia ({h.nMedios} {h.nMedios === 1 ? "medio" : "medios"})</p>
          <ul className="ds-fuentes">
            {h.evidencias.slice(0, 3).map((e) => (
              <li key={e.url}>
                <a href={e.url} target="_blank" rel="noopener noreferrer" className="hub-enlace">{e.titulo}</a>
                <small>{TIPO_TXT[e.tipo]} · {e.fuente}{e.fecha ? <> · <HaceTiempo desde={e.fecha} /></> : null}</small>
              </li>
            ))}
          </ul>
        </>
      ) : <p className="op-evidencia">Sin noticias recientes que la respalden hoy: es una idea de referencia, no una señal.</p>}
      <span className="btn inv-btn inv-btn-auto op-ver" aria-hidden="true">Ver fundamento y cómo empezar</span>
    </li>
  );
}

/**
 * Motor de descubrimiento: lista casi ilimitada de oportunidades detectadas en fuentes públicas. Se pagina con
 * «Cargar más» y la persona puede pedir una búsqueda nueva con «Buscar nuevas oportunidades ahora».
 */
export function DescubrirMas() {
  const [items, setItems] = useState<ResumenHallazgo[]>([]);
  const [total, setTotal] = useState(0);
  const [siguiente, setSiguiente] = useState<number | null>(0);
  const [estado, setEstado] = useState<Estado | null>(null);
  const [cargando, setCargando] = useState(true);
  const [buscando, setBuscando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [categoria, setCategoria] = useState("");
  const [tipo, setTipo] = useState("");
  const [orden, setOrden] = useState<Orden>("respaldo");
  const [q, setQ] = useState("");
  const [qAplicada, setQAplicada] = useState("");
  const [debiles, setDebiles] = useState(false);
  const [sinSenal, setSinSenal] = useState(false);
  const [ocultarVistas, setOcultarVistas] = useState(false);
  const gen = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setQAplicada(q.trim()), 350);
    return () => clearTimeout(t);
  }, [q]);

  const url = useCallback((desde: number) => {
    const p = new URLSearchParams({ limite: String(POR_PAGINA), desde: String(desde), orden, debiles: debiles ? "1" : "0", sinsenal: sinSenal ? "1" : "0" });
    if (categoria) p.set("categoria", categoria);
    if (tipo) p.set("tipo", tipo);
    if (qAplicada) p.set("q", qAplicada);
    if (ocultarVistas) p.set("vistas", leerVistas().slice(-60).join(","));
    return `/api/inversion/descubrimiento?${p}`;
  }, [categoria, tipo, orden, qAplicada, debiles, sinSenal, ocultarVistas]);

  const cargar = useCallback(async (desde: number, reemplazar: boolean) => {
    const mi = ++gen.current;
    setCargando(true);
    setError(null);
    let mensajeError = "No pude cargar las oportunidades ahora. Prueba de nuevo en unos minutos.";
    try {
      const response = await fetch(url(desde));
      const r = (await response.json()) as Pagina & { error?: string };
      if (mi !== gen.current) return;
      if (!response.ok || !r.ok) {
        if (typeof r.error === "string") mensajeError = r.error;
        throw new Error("fallo");
      }
      setItems((prev) => (reemplazar ? r.items : [...prev, ...r.items.filter((n) => !prev.some((p) => p.slug === n.slug))]));
      setTotal(r.total);
      setSiguiente(r.siguiente);
      setEstado(r.estado);
      guardarVistas([...leerVistas(), ...r.items.map((i) => i.slug)]);
    } catch {
      if (mi === gen.current) setError(mensajeError);
    } finally {
      if (mi === gen.current) setCargando(false);
    }
  }, [url]);

  useEffect(() => {
    void cargar(0, true);
  }, [cargar]);

  const buscarAhora = async () => {
    setBuscando(true);
    setMensaje("");
    try {
      const r = await fetch("/api/inversion/descubrimiento", { method: "POST" });
      const j = (await r.json()) as { ok: boolean; omitida?: boolean; motivo?: string | null; nuevas?: number; actualizadas?: number; fuentesCaidas?: number; error?: string };
      if (!j.ok) setMensaje(j.error ?? "No pude buscar ahora.");
      else if (j.omitida) setMensaje(j.motivo ?? "Ya hay una búsqueda reciente.");
      else setMensaje(j.nuevas ? `Encontré ${j.nuevas} oportunidades nuevas y actualicé ${j.actualizadas ?? 0}.` : `No aparecieron oportunidades nuevas esta vez (actualicé ${j.actualizadas ?? 0}). Cada búsqueda revisa temas distintos: vuelve a intentar.`);
      if (j.ok && !j.omitida) {
        setOrden("nuevas");
        await cargar(0, true);
      }
    } catch {
      setMensaje("No pude buscar ahora. Prueba de nuevo en unos minutos.");
    } finally {
      setBuscando(false);
    }
  };

  return (
    <section className="ds-caja" aria-labelledby="ds-titulo">
      <header>
        <h2 id="ds-titulo">Más oportunidades, descubiertas en fuentes públicas</h2>
        <p>Un motor revisa de forma rotativa noticias, fuentes oficiales, informes y estudios de muchos rubros, y detecta escasez, alzas de costos, normas nuevas, demanda creciente, riesgos y apoyos públicos. Cada oportunidad muestra su evidencia para que la verifiques. La lista crece con cada búsqueda.</p>
      </header>

      {estado ? (
        <ul className="ds-stats" aria-label="Estado del motor">
          <li><b>{estado.total}</b> oportunidades</li>
          <li><b>{estado.conSenal}</b> con señal reciente</li>
          <li><b>{estado.nuevas24h}</b> nuevas en 24 h</li>
          <li>{estado.ultimaCorrida ? <>Última búsqueda <HaceTiempo desde={estado.ultimaCorrida} /></> : "Aún sin búsquedas"}</li>
        </ul>
      ) : null}

      <div className="ds-panel">
        <label>Buscar
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ej. energía, adultos mayores" maxLength={80} />
        </label>
        <label>Rubro
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            <option value="">Todos</option>
            {(estado?.categorias ?? []).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label>Tipo de evidencia
          <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="">Cualquiera</option>
            <option value="noticia">Noticias</option>
            <option value="oficial">Fuentes oficiales</option>
            <option value="informe">Informes y estudios</option>
            <option value="norma">Normas</option>
          </select>
        </label>
        <label>Orden
          <select value={orden} onChange={(e) => setOrden(e.target.value as Orden)}>
            <option value="respaldo">Mejor respaldadas</option>
            <option value="nuevas">Más nuevas</option>
            <option value="recientes">Evidencia más reciente</option>
          </select>
        </label>
      </div>
      <div className="ds-acciones">
        <button type="button" className="pan-chip" aria-pressed={debiles} onClick={() => setDebiles((v) => !v)}>Incluir hipótesis con una sola fuente</button>
        <button type="button" className="pan-chip" aria-pressed={sinSenal} onClick={() => setSinSenal((v) => !v)}>Incluir ideas sin noticias hoy</button>
        <button type="button" className="pan-chip" aria-pressed={ocultarVistas} onClick={() => setOcultarVistas((v) => !v)}>Ocultar las que ya vi</button>
      </div>

      <div className="ds-acciones">
        <button type="button" className="btn inv-btn inv-btn-auto" onClick={buscarAhora} disabled={buscando}>{buscando ? "Buscando en las fuentes…" : "Buscar nuevas oportunidades ahora"}</button>
        {mensaje ? <span role="status" aria-live="polite">{mensaje}</span> : null}
      </div>

      {error ? <p className="pan-estado" role="status">{error}</p> : null}
      {cargando && !items.length ? <p className="pan-estado" role="status">Cargando oportunidades…</p> : null}
      {!cargando && !error && !items.length ? <p className="pan-estado" role="status">No hay oportunidades con esos filtros. Prueba con otro rubro, incluye las hipótesis con una sola fuente o pulsa «Buscar nuevas oportunidades ahora».</p> : null}

      {items.length ? <ul className="op-lista" aria-label="Oportunidades descubiertas">{items.map((h) => <Tarjeta key={h.slug} h={h} />)}</ul> : null}

      {items.length ? (
        <div className="ds-acciones">
          <span role="status" aria-live="polite">Mostrando {items.length} de {total}</span>
          {siguiente !== null ? <button type="button" className="pan-boton" onClick={() => void cargar(siguiente, false)} disabled={cargando}>{cargando ? "Cargando…" : "Cargar más"}</button> : null}
        </div>
      ) : null}

      <p className="ds-pie">Las oportunidades «detectadas automáticamente» son hipótesis: una regla encuentra titulares que apuntan a una necesidad y las agrupa. Una noticia muestra qué pasa, no que alguien te vaya a comprar. Las cifras de cada ficha son órdenes de magnitud por tipo de negocio, no cotizaciones. Neife no es autor ni respalda el contenido de las fuentes enlazadas. Educativo: no promete resultados.</p>
    </section>
  );
}
