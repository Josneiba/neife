"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type ISeriesPrimitive,
  type SeriesAttachedParameter,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import type { Candle } from "@/lib/bolsa/motor/types";
import type { Nivel } from "@/components/bolsa/GraficoVelas";
import { sma } from "@/lib/bolsa/indicadores";

/** Colores del gráfico: salen de la paleta del logo. Para cambiar «sube/baja» (p. ej. a verde/rojo) basta editar este bloque. */
export const COLORES = {
  fondo: "#161b20", grilla: "#222a31", texto: "#9fb0ba", borde: "#34404a", cruz: "#8bb8ca",
  sube: "#5b97ad", subeBorde: "#8bb8ca", baja: "#b06558", bajaBorde: "#e29a8b",
  volSube: "rgba(91, 151, 173, 0.38)", volBaja: "rgba(176, 101, 88, 0.38)",
  sma20: "#e7b13b", sma50: "#c2a583", sma200: "#f6f4ee",
  invalidacion: "#e29a8b", interes: "#e7b13b", referencia: "#8bb8ca", media: "#c2a583",
};
const COLOR_NIVEL: Record<Nivel["tipo"], string> = { invalidacion: COLORES.invalidacion, interes: COLORES.interes, referencia: COLORES.referencia, media: COLORES.media };

export type ZonaGrafico = { tipo: "FVG" | "bloque"; direccion: "alcista" | "bajista"; arriba: number; abajo: number; desde: number };

const INTERVALO_TEXTO: Record<string, string> = { "5": "5 minutos (day trading)", "15": "15 minutos", D: "diario", W: "diario · largo plazo" };
type Rango = { id: string; texto: string; dias: number | null };
const RANGOS: Record<string, Rango[]> = {
  "5": [{ id: "1d", texto: "1D", dias: 1 }, { id: "2d", texto: "2D", dias: 2 }, { id: "5d", texto: "5D", dias: 5 }, { id: "t", texto: "Todo", dias: null }],
  "15": [{ id: "1d", texto: "1D", dias: 1 }, { id: "3d", texto: "3D", dias: 3 }, { id: "1s", texto: "1S", dias: 7 }, { id: "2s", texto: "2S", dias: 14 }, { id: "t", texto: "Todo", dias: null }],
  D: [{ id: "1m", texto: "1M", dias: 31 }, { id: "3m", texto: "3M", dias: 92 }, { id: "6m", texto: "6M", dias: 183 }, { id: "1a", texto: "1A", dias: 366 }, { id: "3a", texto: "3A", dias: 1096 }, { id: "t", texto: "Todo", dias: null }],
  W: [{ id: "6m", texto: "6M", dias: 183 }, { id: "1a", texto: "1A", dias: 366 }, { id: "3a", texto: "3A", dias: 1096 }, { id: "5a", texto: "5A", dias: 1826 }, { id: "t", texto: "Todo", dias: null }],
};
const RANGO_INICIAL: Record<string, string> = { "5": "1d", "15": "3d", D: "6m", W: "3a" };

/** Dibuja las zonas (huecos de precio y bloques) como rectángulos translúcidos desde que nacen hasta el borde derecho. */
type Escena = { context: CanvasRenderingContext2D; horizontalPixelRatio: number; verticalPixelRatio: number; bitmapSize: { width: number; height: number } };
class PrimitivaZonas implements ISeriesPrimitive<Time> {
  zonas: ZonaGrafico[] = [];
  visible = true;
  private param: SeriesAttachedParameter<Time> | null = null;
  attached(p: SeriesAttachedParameter<Time>) { this.param = p; }
  detached() { this.param = null; }
  actualizar(zonas: ZonaGrafico[], visible: boolean) { this.zonas = zonas; this.visible = visible; this.param?.requestUpdate(); }
  updateAllViews() { /* se calcula al dibujar */ }
  paneViews() {
    const self = this;
    return [{
      zOrder: () => "bottom" as const,
      renderer: () => ({
        draw(target: { useBitmapCoordinateSpace: (f: (s: Escena) => void) => void }) {
          const p = self.param;
          if (!p || !self.visible) return;
          const serie = p.series as ISeriesApi<"Candlestick">;
          target.useBitmapCoordinateSpace(({ context: c, horizontalPixelRatio: hx, verticalPixelRatio: vy, bitmapSize }) => {
            for (const z of self.zonas) {
              const y1 = serie.priceToCoordinate(z.arriba), y2 = serie.priceToCoordinate(z.abajo);
              if (y1 === null || y2 === null) continue;
              const x0 = p.chart.timeScale().timeToCoordinate(Math.floor(z.desde / 1000) as UTCTimestamp);
              const xi = Math.max(0, (x0 ?? 0) * hx);
              const alcista = z.direccion === "alcista";
              const top = Math.min(y1, y2) * vy, alto = Math.max(2, Math.abs(y2 - y1) * vy);
              c.fillStyle = alcista ? "rgba(91, 151, 173, 0.17)" : "rgba(176, 101, 88, 0.19)";
              c.fillRect(xi, top, bitmapSize.width - xi, alto);
              c.fillStyle = alcista ? "rgba(139, 184, 202, 0.9)" : "rgba(226, 154, 139, 0.9)";
              c.fillRect(xi, top, Math.max(2, 2 * hx), alto);
              c.font = `${Math.round(11 * hx)}px "IBM Plex Sans Variable", system-ui, sans-serif`;
              c.textBaseline = "top";
              c.fillText(`${z.tipo === "FVG" ? "Hueco" : "Bloque"} ${alcista ? "↑" : "↓"}`, xi + 6 * hx, top + 3 * vy);
            }
          });
        },
      }),
    }];
  }
}

const num = (x: number, d: number) => x.toLocaleString("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d });
const decimales = (p: number) => (p < 1 ? 5 : p < 10 ? 4 : 2);
const grande = (v: number) => (v >= 1e9 ? `${num(v / 1e9, 2)} G` : v >= 1e6 ? `${num(v / 1e6, 2)} M` : v >= 1e3 ? `${num(v / 1e3, 1)} k` : num(v, 0));

export function GraficoInteractivo({ velas, niveles, zonas = [], simbolo, intervalo, moneda }: {
  velas: Candle[];
  niveles: Nivel[];
  zonas?: ZonaGrafico[];
  simbolo: string;
  intervalo: string;
  moneda?: string | null;
}) {
  const envoltorio = useRef<HTMLDivElement>(null);
  const contenedor = useRef<HTMLDivElement>(null);
  const grafico = useRef<IChartApi | null>(null);
  const series = useRef<{ velas?: ISeriesApi<"Candlestick">; vol?: ISeriesApi<"Histogram">; m20?: ISeriesApi<"Line">; m50?: ISeriesApi<"Line">; m200?: ISeriesApi<"Line"> }>({});
  const lineas = useRef<IPriceLine[]>([]);
  const zonasPrim = useRef(new PrimitivaZonas());
  const [rango, setRango] = useState(RANGO_INICIAL[intervalo] ?? "6m");
  const [capas, setCapas] = useState({ volumen: true, m20: false, m50: true, m200: true, niveles: true, zonas: true });
  const [pantallaCompleta, setPantallaCompleta] = useState(false);
  const [cursor, setCursor] = useState<number | null>(null);
  const rangos = RANGOS[intervalo] ?? RANGOS.D!;
  const porTiempo = useMemo(() => new Map(velas.map((v, i) => [Math.floor(v.t / 1000), i] as const)), [velas]);
  const hayVolumen = useMemo(() => velas.some((v) => v.v > 0), [velas]);
  const decs = decimales(velas[velas.length - 1]?.c ?? 1);

  // Crear el gráfico y cargar los datos (solo cuando cambian las velas).
  useEffect(() => {
    const nodo = contenedor.current;
    if (!nodo || velas.length < 2) return;
    const chart = createChart(nodo, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: COLORES.fondo }, textColor: COLORES.texto, attributionLogo: true, fontFamily: '"IBM Plex Sans Variable", system-ui, sans-serif' },
      grid: { vertLines: { color: COLORES.grilla }, horzLines: { color: COLORES.grilla } },
      crosshair: { mode: CrosshairMode.Normal, vertLine: { color: COLORES.cruz, labelBackgroundColor: "#496d7d" }, horzLine: { color: COLORES.cruz, labelBackgroundColor: "#496d7d" } },
      rightPriceScale: { borderColor: COLORES.borde, scaleMargins: { top: 0.06, bottom: 0.2 } },
      timeScale: { borderColor: COLORES.borde, timeVisible: intervalo === "15" || intervalo === "5", secondsVisible: false, rightOffset: 6, minBarSpacing: 1.5 },
      localization: { locale: "es-CL" },
    });
    grafico.current = chart;
    const precision = decs;
    const minMove = 1 / 10 ** precision;
    const serieVelas = chart.addSeries(CandlestickSeries, {
      upColor: COLORES.sube, downColor: COLORES.baja, borderUpColor: COLORES.subeBorde, borderDownColor: COLORES.bajaBorde,
      wickUpColor: COLORES.subeBorde, wickDownColor: COLORES.bajaBorde, priceFormat: { type: "price", precision, minMove },
    });
    const tiempo = (t: number) => Math.floor(t / 1000) as UTCTimestamp;
    serieVelas.setData(velas.map((v) => ({ time: tiempo(v.t), open: v.o, high: v.h, low: v.l, close: v.c })));
    serieVelas.attachPrimitive(zonasPrim.current);

    const vol = chart.addSeries(HistogramSeries, { priceFormat: { type: "volume" }, priceScaleId: "vol", lastValueVisible: false, priceLineVisible: false });
    chart.priceScale("vol").applyOptions({ scaleMargins: { top: 0.84, bottom: 0 } });
    vol.setData(velas.map((v) => ({ time: tiempo(v.t), value: v.v, color: v.c >= v.o ? COLORES.volSube : COLORES.volBaja })));

    const cierres = velas.map((v) => v.c);
    const linea = (n: number, color: string, ancho: 1 | 2) => {
      const s = chart.addSeries(LineSeries, { color, lineWidth: ancho, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, title: "", priceFormat: { type: "price", precision, minMove } });
      const m = sma(cierres, n);
      s.setData(velas.flatMap((v, i) => (m[i] === null ? [] : [{ time: tiempo(v.t), value: m[i]! }])));
      return s;
    };
    series.current = { velas: serieVelas, vol, m20: linea(20, COLORES.sma20, 1), m50: linea(50, COLORES.sma50, 1), m200: linea(200, COLORES.sma200, 2) };

    let ultimo: number | null = null;
    chart.subscribeCrosshairMove((p) => {
      const t = typeof p.time === "number" ? p.time : null;
      if (t === ultimo) return;
      ultimo = t;
      setCursor(t === null ? null : porTiempo.get(t) ?? null);
    });
    return () => {
      chart.remove();
      grafico.current = null;
      series.current = {};
      lineas.current = [];
    };
  }, [velas, intervalo, decs, porTiempo]);

  // Capas (se activan y desactivan sin recargar el gráfico ni perder el zoom).
  useEffect(() => {
    const s = series.current;
    s.vol?.applyOptions({ visible: capas.volumen && hayVolumen });
    s.m20?.applyOptions({ visible: capas.m20 });
    s.m50?.applyOptions({ visible: capas.m50 });
    s.m200?.applyOptions({ visible: capas.m200 });
    grafico.current?.priceScale("right").applyOptions({ scaleMargins: { top: 0.06, bottom: capas.volumen && hayVolumen ? 0.2 : 0.06 } });
  }, [capas.volumen, capas.m20, capas.m50, capas.m200, hayVolumen, velas, intervalo]);

  useEffect(() => {
    const serie = series.current.velas;
    if (!serie) return;
    for (const l of lineas.current) serie.removePriceLine(l);
    lineas.current = [];
    if (!capas.niveles) return;
    for (const n of niveles) {
      if (!Number.isFinite(n.precio) || n.precio <= 0) continue;
      lineas.current.push(serie.createPriceLine({ price: n.precio, title: n.etiqueta, color: COLOR_NIVEL[n.tipo], lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true }));
    }
  }, [niveles, capas.niveles, velas, intervalo]);

  useEffect(() => { zonasPrim.current.actualizar(zonas, capas.zonas); }, [zonas, capas.zonas, velas, intervalo]);

  // Rango visible.
  useEffect(() => {
    const chart = grafico.current;
    if (!chart || velas.length < 2) return;
    const r = rangos.find((x) => x.id === rango);
    if (!r || r.dias === null) { chart.timeScale().fitContent(); return; }
    const fin = Math.floor(velas[velas.length - 1]!.t / 1000);
    const desde = Math.max(Math.floor(velas[0]!.t / 1000), fin - r.dias * 86400);
    const paso = Math.max(60, Math.floor((velas[velas.length - 1]!.t - velas[velas.length - 2]!.t) / 1000));
    chart.timeScale().setVisibleRange({ from: desde as UTCTimestamp, to: (fin + paso * 6) as UTCTimestamp });
  }, [rango, velas, intervalo, rangos]);

  useEffect(() => {
    const alCambiar = () => setPantallaCompleta(document.fullscreenElement === envoltorio.current);
    document.addEventListener("fullscreenchange", alCambiar);
    return () => document.removeEventListener("fullscreenchange", alCambiar);
  }, []);

  const alternarPantalla = () => {
    const el = envoltorio.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.().catch(() => undefined);
  };

  const ultima = velas[velas.length - 1];
  const i = cursor ?? velas.length - 1;
  const v = velas[i];
  const previa = i > 0 ? velas[i - 1] : undefined;
  const cambio = v && previa ? (v.c / previa.c - 1) * 100 : null;
  const sube = v ? v.c >= v.o : true;
  const fechaCursor = v ? new Date(v.t).toISOString().slice(0, intervalo === "15" || intervalo === "5" ? 16 : 10).replace("T", " ") : "";
  const capa = (k: keyof typeof capas, texto: string, color?: string, desactivado = false) => (
    <button type="button" className="ana-capa" aria-pressed={capas[k] && !desactivado} disabled={desactivado} onClick={() => setCapas((c) => ({ ...c, [k]: !c[k] }))}>
      {color ? <i style={{ background: color }} aria-hidden="true" /> : null}{texto}
    </button>
  );

  return (
    <div ref={envoltorio} className="ana-grafico-interactivo" data-pantalla-completa={pantallaCompleta || undefined} role="region" aria-label={`Velas de ${simbolo}, intervalo ${INTERVALO_TEXTO[intervalo] ?? intervalo}, último cierre ${ultima?.c ?? "sin datos"}`}>
      <div className="ana-grafico-barra">
        <div className="ana-rangos" role="group" aria-label="Rango de tiempo">
          {rangos.map((r) => <button key={r.id} type="button" aria-pressed={rango === r.id} onClick={() => setRango(r.id)}>{r.texto}</button>)}
        </div>
        <div className="ana-capas" role="group" aria-label="Capas del gráfico">
          {capa("volumen", "Volumen", undefined, !hayVolumen)}
          {capa("m20", "Media 20", COLORES.sma20)}
          {capa("m50", "Media 50", COLORES.sma50)}
          {capa("m200", "Media 200", COLORES.sma200)}
          {capa("zonas", "Zonas", COLORES.referencia, zonas.length === 0)}
          {capa("niveles", "Niveles", COLORES.interes, niveles.length === 0)}
        </div>
        <button type="button" className="ana-pantalla" onClick={alternarPantalla} aria-label={pantallaCompleta ? "Salir de pantalla completa" : "Gráfico en pantalla completa"}>
          {pantallaCompleta ? "Salir ✕" : "Pantalla completa ⤢"}
        </button>
      </div>
      <div className="ana-grafico-lienzo">
        <div ref={contenedor} className="ana-grafico-canvas" />
        {v ? (
          <p className="ana-leyenda" aria-live="off">
            <span className="ana-leyenda-fecha">{fechaCursor}</span>
            <span>A <b>{num(v.o, decs)}</b></span>
            <span>Máx <b>{num(v.h, decs)}</b></span>
            <span>Mín <b>{num(v.l, decs)}</b></span>
            <span>C <b data-sube={sube}>{num(v.c, decs)}</b></span>
            {cambio !== null ? <span data-sube={cambio >= 0}>{cambio >= 0 ? "▲" : "▼"} {num(Math.abs(cambio), 2)} %</span> : null}
            {v.v > 0 ? <span>Vol <b>{grande(v.v)}</b></span> : null}
            {moneda ? <span className="ana-leyenda-mon">{moneda}</span> : null}
          </p>
        ) : null}
      </div>
      <p className="ana-grafico-ayuda">
        {INTERVALO_TEXTO[intervalo] ?? intervalo} · Arrastra para recorrer, rueda o pinza para acercar, doble clic en el eje para reajustar.
      </p>
    </div>
  );
}
