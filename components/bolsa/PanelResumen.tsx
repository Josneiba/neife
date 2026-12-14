"use client";

import { useMemo } from "react";
import type { Candle } from "@/lib/bolsa/motor/types";
import type { Horizonte, Mercado } from "@/lib/bolsa/tipos";
import type { LecturaCorto, LecturaLargo } from "@/lib/bolsa/lectura";
import { fPrecio, resumirMercado, type Resumen } from "@/lib/bolsa/resumen";
import type { EstadoEmpresa } from "@/components/bolsa/useEmpresa";
import type { EstadoValoracion } from "@/components/bolsa/useValoracion";
import type { Noticia } from "@/lib/bolsa/empresa";

const pct = (x: number, d = 1) => `${x > 0 ? "+" : ""}${x.toLocaleString("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d })} %`;
const dia = (t: number) => new Date(t).toLocaleDateString("es-CL", { day: "numeric", month: "short", timeZone: "UTC" });
const fechaHora = (t: number | null) => (t ? new Date(t).toLocaleDateString("es-CL", { day: "numeric", month: "short" }) : "");
const ETQ_ENTRADA: Record<Resumen["entrada"]["estado"], string> = { en_zona: "Precio dentro de zona técnica", esperar: "Zona técnica bajo el precio", evitar: "Tendencia bajista observada", sin_zona: "Sin zona técnica clara" };
const ICONO_TONO = { positivo: "▲", negativo: "▼", neutral: "●" } as const;
const ETQ_TONO = { positivo: "Positivo", mixto: "Mezclado", negativo: "Negativo", sin_datos: "Sin datos" } as const;

function Medidor({ valor }: { valor: number }) {
  return (
    <div className="res-medidor" role="img" aria-label={`Índice heurístico de contexto: ${valor} de 100; no representa un precio objetivo`}>
      <span className="res-medidor-barra"><i style={{ left: `${Math.min(98, Math.max(2, valor))}%` }} /></span>
      <span className="res-medidor-eje" aria-hidden="true"><span>Bajo</span><span>Intermedio</span><span>Alto</span></span>
    </div>
  );
}

function Titulares({ items, vacio }: { items: Noticia[]; vacio: string }) {
  if (!items.length) return vacio ? <p className="res-nota">{vacio}</p> : null;
  return (
    <ul className="res-noticias">
      {items.map((n) => (
        <li key={n.url} data-tono={n.tono ?? "neutral"}>
          <span className="res-tono" aria-hidden="true">{ICONO_TONO[n.tono ?? "neutral"]}</span>
          <span>
            <a href={n.url} target="_blank" rel="noopener noreferrer">{n.titulo}</a>
            <small>{[n.fuente, fechaHora(n.fecha)].filter(Boolean).join(" · ")}<span className="ana-sr"> · {n.tono ?? "neutral"}</span></small>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Noticias({ estado }: { estado: EstadoEmpresa }) {
  if (estado.cargando) return <p className="res-nota" role="status">Buscando noticias…</p>;
  if (!estado.empresa) return <p className="res-nota" role="status">{estado.error ?? "No hay noticias disponibles ahora."}</p>;
  const { noticias, tono, proximos } = estado.empresa;
  return (
    <>
      <p className="res-tono-gral" data-tono={tono.tono}>
        <b>{ETQ_TONO[tono.tono]}</b>
        <span>{tono.texto}{tono.positivas + tono.negativas + tono.neutras ? ` (${tono.positivas} ▲ · ${tono.negativas} ▼ · ${tono.neutras} ●)` : ""}</span>
      </p>
      <Titulares items={noticias.slice(0, 5)} vacio="Sin noticias recientes en este momento." />

      <h4 className="res-sub">Lo que viene</h4>
      {proximos.fechas.length ? (
        <>
          <ul className="res-fechas">
            {proximos.fechas.map((f) => (
              <li key={f.tipo}><b>{dia(f.fecha)}{f.hasta ? ` – ${dia(f.hasta)}` : ""}</b><span>{f.texto}</span></li>
            ))}
          </ul>
          <p className="res-nota">Fechas publicadas por Yahoo Finance; pueden cambiar, confirma con la empresa o la bolsa.</p>
        </>
      ) : null}
      {proximos.aviso ? <p className="res-nota" role="status">{proximos.aviso}</p> : null}
      <Titulares items={proximos.titulares} vacio={proximos.fechas.length ? "" : "No encontré anuncios próximos en las noticias. Revisa los calendarios."} />
      <ul className="emp-enlaces res-enlaces">
        {proximos.calendarios.map((c) => <li key={c.url}><a href={c.url} target="_blank" rel="noopener noreferrer">{c.nombre} ↗</a></li>)}
      </ul>
    </>
  );
}

/**
 * Pestaña «Resumen»: la lectura completa en una pantalla. Tendencia, contexto del precio, historial, niveles técnicos,
 * últimos movimientos y noticias. El detalle técnico sigue en la pestaña «Detalle».
 */
export function PanelResumen({ simbolo, mercado, horizonte, velas, precio, corto, largo, valoracion, empresa, demo, irA }: {
  simbolo: string; mercado: Mercado; horizonte: Horizonte; velas: Candle[]; precio: number;
  corto?: LecturaCorto; largo?: LecturaLargo; valoracion: EstadoValoracion; empresa: EstadoEmpresa; demo: boolean;
  irA: (pestana: "motores" | "fundamentos") => void;
}) {
  const r = useMemo(() => resumirMercado({ velas, horizonte, mercado, precio, corto, largo, fund: valoracion.fund }), [velas, horizonte, mercado, precio, corto, largo, valoracion.fund]);
  if (!r) return <p className="emp-estado" role="status">Hacen falta al menos 30 velas para resumir {simbolo}.</p>;
  const { tendencia: t, valoracion: v, proyeccion: p, entrada: e, movimientos: m } = r;
  const decs = precio < 1 ? 5 : precio < 10 ? 4 : 2;
  const posRango = p ? Math.min(100, Math.max(0, ((precio - p.bajo) / (p.alto - p.bajo || 1)) * 100)) : 0;
  const posBase = p ? Math.min(100, Math.max(0, ((p.base - p.bajo) / (p.alto - p.bajo || 1)) * 100)) : 0;
  const esAccion = mercado === "accion" && !demo;

  return (
    <div className="res">
      {demo ? <p className="res-demo">Demostración: las velas son ficticias.</p> : null}

      <section className="res-veredicto" data-tono={r.accion.tono} aria-label="Resumen técnico">
        <p className="res-accion">{r.accion.etiqueta}</p>
        <ul className="res-chips">
          <li data-tono={t.sentido}><small>Tendencia</small><b>{t.titulo}</b></li>
          <li data-tono={v.etiqueta}><small>Contexto</small><b>{v.etiqueta === "sin_datos" ? "Sin datos" : `Posición ${v.etiqueta}`}</b></li>
          <li data-tono={e.estado}><small>Zona técnica</small><b>{e.zona ? `${fPrecio(e.zona.desde)} – ${fPrecio(e.zona.hasta)}` : ETQ_ENTRADA[e.estado]}</b></li>
        </ul>
      </section>

      <section aria-label="Tendencia" className="res-bloque">
        <h3 className="mot-tit">Tendencia <small>{t.marco}</small></h3>
        <p>{t.frase}</p>
        <details className="res-mas"><summary>Por qué</summary><ul className="res-lista">{t.razones.map((x) => <li key={x}>{x}</li>)}</ul></details>
      </section>

      <section aria-label="Contexto del precio" className="res-bloque">
        <h3 className="mot-tit">Contexto del precio <small>{v.base === "sin datos" ? "" : `según ${v.base}`}</small></h3>
        {v.puntaje !== null ? <Medidor valor={v.puntaje} /> : null}
        <p className="res-frase">{v.frase}</p>
        {v.fuenteFundamental ? <p className="res-nota">Fuente de métricas fundamentales: {v.fuenteFundamental}.</p> : null}
        {v.pe || v.graham ? (
          <dl className="res-cifras">
            {v.pe ? <div data-banda={v.pe.banda}><dt>P/E (precio ÷ utilidad)</dt><dd>{v.pe.texto}</dd></div> : null}
            {v.graham ? <div data-banda={v.graham.difPct <= 0 ? "bien" : v.graham.difPct <= 50 ? "medio" : "mal"}><dt>Referencia del modelo de Graham</dt><dd>US$ {fPrecio(v.graham.precio)} <small>{pct(v.graham.difPct)} respecto del precio</small></dd></div> : null}
            {v.crecimientoDescontado ? <div><dt>Crecimiento que ya descuenta el precio</dt><dd>{v.crecimientoDescontado}</dd></div> : null}
          </dl>
        ) : null}
        {v.evidencias.length ? <ul className="res-lista res-evidencias">{v.evidencias.map((x) => <li key={x.texto} data-tono={x.tono}>{x.texto}</li>)}</ul> : null}
        {esAccion && valoracion.estado === "cargando" ? <p className="res-nota" role="status">Buscando las cifras de la empresa…</p> : null}
        {esAccion && valoracion.estado === "sin_datos" ? (
          <p className="res-nota">No hay cifras fundamentales disponibles: el contexto usa solo el historial del precio. <button type="button" className="res-enlace" onClick={() => irA("fundamentos")}>Ingresar cifras</button> para consultar métricas adicionales.</p>
        ) : null}
        <p className="res-nota">Los indicadores y su escala son aproximaciones; no son un precio justo ni una recomendación de inversión.</p>
      </section>

      {p ? (
        <section aria-label="Proyección" className="res-bloque">
          <h3 className="mot-tit">{p.metodo === "historial" ? "Rango histórico" : "Escenario por volatilidad"} a {p.horizonte} <small>{p.metodo === "historial" ? `${p.muestra.toLocaleString("es-CL")} ventanas superpuestas` : "historial corto"}</small></h3>
          <div className="res-proy" role="group" aria-label="Rango proyectado">
            <div data-lado="bajo"><small>Bajo</small><b>{p.bajo.toLocaleString("es-CL", { minimumFractionDigits: decs, maximumFractionDigits: decs })}</b><span>{pct(p.bajoPct, 1)}</span></div>
            <div data-lado="base"><small>Típico</small><b>{p.base.toLocaleString("es-CL", { minimumFractionDigits: decs, maximumFractionDigits: decs })}</b><span>{pct(p.basePct, 1)}</span></div>
            <div data-lado="alto"><small>Alto</small><b>{p.alto.toLocaleString("es-CL", { minimumFractionDigits: decs, maximumFractionDigits: decs })}</b><span>{pct(p.altoPct, 1)}</span></div>
          </div>
          <span className="res-rango" aria-hidden="true"><i data-r="base" style={{ left: `${posBase}%` }} /><i data-r="hoy" style={{ left: `${posRango}%` }} /></span>
          <p className="res-nota">{p.metodo === "historial" ? `En ventanas históricas superpuestas, cerca del 80 % de los cambios quedó dentro del rango${p.probSube !== null ? `; el precio subió en el ${Math.round(p.probSube * 100)} % de esas ventanas` : ""}.` : "Rango orientativo calculado con la volatilidad reciente y un supuesto estadístico."} El historial no predice ni garantiza resultados futuros.</p>
        </section>
      ) : null}

      <section aria-label="Niveles técnicos cercanos" className="res-bloque">
        <h3 className="mot-tit">Niveles técnicos cercanos <small>{e.fuerza ? `coincidencia ${e.fuerza}` : ""}</small></h3>
        <div className="res-zona" data-estado={e.estado}>
          <span className="res-zona-estado">{ETQ_ENTRADA[e.estado]}</span>
          {e.zona ? <b className="res-zona-precio">{fPrecio(e.zona.desde)} – {fPrecio(e.zona.hasta)}</b> : null}
        </div>
        <p className="res-frase">{e.frase}</p>
        {e.zona ? (
          <dl className="res-niveles">
            <div><dt>Centro de zona</dt><dd>{fPrecio(e.zona.ideal)}</dd></div>
            {e.invalida !== null ? <div data-n="no"><dt>Nivel que cambia la lectura</dt><dd>{fPrecio(e.invalida)}</dd></div> : null}
            {e.objetivos.map((o, i) => <div key={o.precio}><dt>Resistencia {i + 1}</dt><dd>{fPrecio(o.precio)}<small>{o.etiqueta}</small></dd></div>)}
          </dl>
        ) : null}
        {e.cambiaria ? <p className="res-nota">{e.cambiaria}</p> : null}
        <p className="res-nota">Son niveles técnicos estimados a partir de las velas disponibles; no representan una instrucción para operar.</p>
      </section>

      <section aria-label="Últimos movimientos" className="res-bloque">
        <h3 className="mot-tit">Últimos movimientos</h3>
        {m.retornos.length ? (
          <ul className="res-retornos">
            {m.retornos.map((x) => <li key={x.etiqueta} data-sube={x.pct >= 0}><small>{x.etiqueta}</small><b>{pct(x.pct, Math.abs(x.pct) < 10 ? 1 : 0)}</b></li>)}
          </ul>
        ) : null}
        {m.puntos.length ? <ul className="res-lista">{m.puntos.map((x) => <li key={x}>{x}</li>)}</ul> : null}
        <ol className="res-velas" aria-label="Últimos cierres">
          {m.ultimas.map((u) => (
            <li key={u.t} data-sube={u.pct >= 0}><small>{horizonte === "intradia" ? new Date(u.t).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" }) : dia(u.t)}</small><b>{u.c.toLocaleString("es-CL", { minimumFractionDigits: decs, maximumFractionDigits: decs })}</b><span>{pct(u.pct, 1)}</span></li>
          ))}
        </ol>
      </section>

      {!demo ? (
        <section aria-label="Noticias" className="res-bloque">
          <h3 className="mot-tit">Noticias</h3>
          <Noticias estado={empresa} />
          <p className="res-nota">El tono de los titulares se clasifica automáticamente por palabras clave; puede equivocarse y no mide el impacto financiero. Neife no edita los titulares.</p>
        </section>
      ) : null}

      <button type="button" className="res-detalle" onClick={() => irA("motores")}>Ver el análisis detallado de los motores →</button>
    </div>
  );
}
