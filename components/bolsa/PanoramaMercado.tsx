"use client";

import { useEffect, useMemo, useState } from "react";
import { useAhora, useNoticias } from "@/components/inversion/useNoticias";
import { haceTiempo } from "@/lib/inversion/tiempo";
import { tonoGeneral, tonoTitular } from "@/lib/bolsa/noticias";
import type { ReferenciaMercado, RangoHistoricoMercado } from "@/lib/bolsa/panorama-mercado";
import type { Noticia } from "@/components/inversion/useNoticias";

type Datos = { actualizado: number; indices: ReferenciaMercado[] };
type Feed = "mercado" | "resultados";

const porcentaje = (x: number | null) => x === null ? "Sin datos" : `${x > 0 ? "+" : ""}${x.toLocaleString("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;
const precio = (x: number, moneda: string | null) => `${x.toLocaleString("es-CL", { minimumFractionDigits: x < 10 ? 2 : 0, maximumFractionDigits: x < 10 ? 4 : 2 })}${moneda ? ` ${moneda}` : ""}`;
const fecha = (x: number) => new Date(x).toLocaleDateString("es-CL", { day: "numeric", month: "short", timeZone: "America/Santiago" });
const hora = (x: number) => new Date(x).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", timeZone: "America/Santiago" });

function Rango({ titulo, datos }: { titulo: string; datos: RangoHistoricoMercado | null }) {
  if (!datos) return <div className="pm-rango"><b>{titulo}</b><span>Historial insuficiente para calcular un rango.</span></div>;
  return (
    <div className="pm-rango">
      <b>{titulo}</b>
      <span>{porcentaje(datos.bajo)} a {porcentaje(datos.alto)}</span>
      <small>Mediana {porcentaje(datos.medio)} · {Math.round(datos.probabilidadAlza * 100)} % de ventanas positivas · {datos.muestras} ventanas</small>
    </div>
  );
}

function Titulares({ items, cargando, actualizado, error, tema }: { items: Noticia[]; cargando: boolean; actualizado: number | null; error: string | null; tema: Feed }) {
  const tono = useMemo(() => tonoGeneral(items.map((n) => ({ tono: tonoTitular(n.titulo) }))), [items]);
  const ahora = useAhora();
  const ref = ahora || Date.now();
  const vacio = tema === "mercado" ? "No hay titulares de mercado disponibles en este momento." : "No hay reportes de resultados recientes disponibles ahora.";

  return (
    <div className="pm-noticias">
      {cargando && !items.length ? <p className="pm-estado" role="status">Buscando publicaciones recientes…</p> : null}
      {error ? <p className="pm-error" role="status">{error}{items.length ? " Se conservan los titulares anteriores." : ""}</p> : null}
      {!cargando && !items.length ? <p className="pm-estado" role="status">{vacio} Se volverá a consultar automáticamente.</p> : null}
      {items.length ? (
        <>
          <p className="pm-tono" data-tono={tono.tono}><b>Lectura automática de titulares</b><span>{tono.texto} ({tono.positivas} positivos · {tono.negativas} negativos · {tono.neutras} neutros)</span></p>
          <ul className="pm-lista">
            {items.slice(0, 6).map((n) => (
              <li key={n.url}>
                <a href={n.url} target="_blank" rel="noopener noreferrer">{n.titulo}</a>
                <small>{n.fuente}{n.fecha ? ` · ${haceTiempo(n.fecha, ref)}` : ""}</small>
              </li>
            ))}
          </ul>
          <p className="pm-actualizado" role="status" aria-live="polite">
            {actualizado ? `Fuente consultada ${haceTiempo(actualizado, ref)}.` : "La fuente no informó la hora de consulta."}
          </p>
        </>
      ) : null}
      <p className="pm-disclaimer">Titulares y enlaces proceden de Google Noticias; la lectura de tono usa palabras clave y puede equivocarse. Neife no crea ni respalda estas noticias.</p>
    </div>
  );
}

export function PanoramaMercado() {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pestana, setPestana] = useState<Feed>("mercado");
  const [intento, setIntento] = useState(0);
  const mercado = useNoticias("mercado");
  const resultados = useNoticias("resultados");
  const ahora = useAhora();
  const noticias = pestana === "mercado" ? mercado : resultados;
  const noticiasActivas = noticias.datos?.noticias ?? [];
  const principal = datos?.indices.find((x) => x.simbolo === "S&P 500") ?? datos?.indices[0] ?? null;
  const alzas = datos?.indices.filter((x) => x.variacionDia > 0).length ?? 0;
  const bajas = datos?.indices.filter((x) => x.variacionDia < 0).length ?? 0;
  const resumen = !datos?.indices.length ? "No hay datos de índices disponibles ahora."
    : alzas > bajas ? `Predomina el alza: ${alzas} de ${datos.indices.length} índices de EE. UU. consultados suben en la última sesión.`
      : bajas > alzas ? `Predomina la baja: ${bajas} de ${datos.indices.length} índices de EE. UU. consultados retroceden en la última sesión.`
        : "La última sesión de los índices consultados muestra movimientos mixtos.";

  useEffect(() => {
    const controller = new AbortController();
    let vigente = true;
    let enCurso = false;
    const cargar = async () => {
      if (enCurso || document.visibilityState !== "visible") return;
      enCurso = true;
      try {
        const response = await fetch("/api/inversion/panorama-mercado", { signal: controller.signal, cache: "no-store" });
        const body = await response.json() as { ok?: boolean; error?: string; actualizado?: number; indices?: ReferenciaMercado[] };
        if (!response.ok || body.ok !== true || !Array.isArray(body.indices) || typeof body.actualizado !== "number") {
          throw new Error(body.error ?? "No se pudo cargar el panorama de mercado.");
        }
        if (vigente) {
          setDatos({ actualizado: body.actualizado, indices: body.indices });
          setError(null);
        }
      } catch (e: unknown) {
        if (vigente && !(e instanceof Error && e.name === "AbortError")) setError(e instanceof Error ? e.message : "No se pudo cargar el panorama de mercado.");
      } finally {
        enCurso = false;
      }
    };
    const alVolver = () => { if (document.visibilityState === "visible") void cargar(); };
    void cargar();
    const timer = setInterval(() => { void cargar(); }, 60_000);
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      vigente = false;
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [intento]);

  const fechaDatos = datos?.actualizado ? `Consulta ${haceTiempo(datos.actualizado, ahora || Date.now())}` : null;

  return (
    <section className="panorama-mercado" aria-label="Resumen y noticias del mercado">
      <header className="pm-cabecera">
        <div><p className="pm-kicker">Panorama</p><h2>Qué está pasando en el mercado</h2></div>
        <div className="pm-meta">
          <span>{fechaDatos ?? (error ? "No se pudo actualizar" : "Consultando índices…")}</span>
          <button type="button" onClick={() => { setError(null); setIntento((x) => x + 1); mercado.actualizar(); resultados.actualizar(); }} disabled={mercado.actualizando || resultados.actualizando}>
            Actualizar
          </button>
        </div>
      </header>

      <div className="pm-sesion" aria-live="polite">
        <div><b>Sesión de índices de EE. UU.</b><p>{resumen}</p></div>
        <small>La variación diaria compara el último dato con el cierre previo; cada bolsa tiene su propio horario.</small>
      </div>
      {error ? <p className="pm-error" role="status">{error}{datos ? " Se conserva la última lectura." : ""}</p> : null}
      {!datos && !error ? <p className="pm-estado" role="status">Consultando datos públicos de índices…</p> : null}

      {datos?.indices.length ? (
        <>
          <div className="pm-indices">
            {datos.indices.map((indice) => (
              <article className="pm-indice" key={indice.simbolo} data-sube={indice.variacionDia >= 0}>
                <header><b>{indice.nombre}</b><small>Sesión {fecha(indice.fechaSesion)}</small></header>
                <strong>{precio(indice.precio, indice.moneda)}</strong>
                <span className="pm-dia">Día {porcentaje(indice.variacionDia)} · desde apertura {porcentaje(indice.desdeApertura)}</span>
                <dl>
                  <div><dt>Apertura</dt><dd>{precio(indice.apertura, indice.moneda)}</dd></div>
                  <div><dt>Cierre de vela</dt><dd>{precio(indice.cierre, indice.moneda)}</dd></div>
                  <div><dt>5 ruedas</dt><dd>{porcentaje(indice.semana)}</dd></div>
                  <div><dt>21 ruedas</dt><dd>{porcentaje(indice.mes)}</dd></div>
                </dl>
              </article>
            ))}
          </div>

          {principal ? (
            <section className="pm-proyecciones" aria-label="Rangos históricos">
              <div><h3>Rangos históricos · {principal.nombre}</h3><p>Ventanas pasadas comparables, no pronósticos.</p></div>
              <div className="pm-rangos">
                <Rango titulo="5 ruedas · referencia semanal" datos={principal.rangoSemana} />
                <Rango titulo="21 ruedas · referencia mensual" datos={principal.rangoMes} />
              </div>
              <p className="pm-disclaimer">Los rangos describen dispersiones históricas y no anticipan ni garantizan resultados futuros. No son recomendaciones de inversión.</p>
            </section>
          ) : null}
        </>
      ) : null}

      <section className="pm-bloque-noticias" aria-label="Noticias recientes">
        <div className="pm-tit-noticias">
          <div><h3>Noticias y resultados recientes</h3><p>Publicaciones actuales sobre mercados y reportes empresariales.</p></div>
          <div className="pm-tabs" role="tablist" aria-label="Tipo de noticias">
            <button type="button" role="tab" aria-selected={pestana === "mercado"} onClick={() => setPestana("mercado")}>Mercado</button>
            <button type="button" role="tab" aria-selected={pestana === "resultados"} onClick={() => setPestana("resultados")}>Resultados</button>
          </div>
        </div>
        <Titulares items={noticiasActivas} cargando={noticias.cargando || noticias.actualizando} actualizado={noticias.datos?.actualizado ?? null} error={noticias.error} tema={pestana} />
      </section>
    </section>
  );
}
