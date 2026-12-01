"use client";

import { useEffect, useRef } from "react";
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  LineStyle,
  createChart,
  type UTCTimestamp,
} from "lightweight-charts";
import type { Candle } from "@/lib/bolsa/motor/types";
import type { Nivel } from "@/components/bolsa/GraficoVelas";

const COLOR_NIVEL: Record<Nivel["tipo"], string> = {
  invalidacion: "#b0392f",
  interes: "#a8843a",
  referencia: "#1b7a4f",
  media: "#667085",
};

const INTERVALO_TEXTO: Record<string, string> = {
  "15": "15 minutos",
  D: "diario",
  W: "semanal",
};

export function GraficoInteractivo({ velas, niveles, simbolo, intervalo }: {
  velas: Candle[];
  niveles: Nivel[];
  simbolo: string;
  intervalo: string;
}) {
  const contenedor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const nodo = contenedor.current;
    if (!nodo || velas.length < 2) return;

    const chart = createChart(nodo, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "#0b1016" },
        textColor: "#aeb8c3",
        attributionLogo: true,
      },
      grid: {
        vertLines: { color: "#1d2731" },
        horzLines: { color: "#1d2731" },
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: "#33414f" },
      timeScale: { borderColor: "#33414f", timeVisible: true, secondsVisible: false },
      localization: { locale: "es-CL" },
    });
    const serie = chart.addSeries(CandlestickSeries, {
      upColor: "#1b7a4f",
      downColor: "#b0392f",
      borderVisible: false,
      wickUpColor: "#1b7a4f",
      wickDownColor: "#b0392f",
    });

    serie.setData(velas.slice(-220).map((vela) => ({
      time: Math.floor(vela.t / 1000) as UTCTimestamp,
      open: vela.o,
      high: vela.h,
      low: vela.l,
      close: vela.c,
    })));

    for (const nivel of niveles) {
      if (!Number.isFinite(nivel.precio) || nivel.precio <= 0) continue;
      serie.createPriceLine({
        price: nivel.precio,
        title: nivel.etiqueta,
        color: COLOR_NIVEL[nivel.tipo],
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
      });
    }

    chart.timeScale().fitContent();
    return () => chart.remove();
  }, [velas, niveles]);

  const ultima = velas[velas.length - 1];
  const fecha = ultima ? new Date(ultima.t).toISOString().slice(0, 10) : "";

  return (
    <div className="ana-grafico-interactivo" role="region" aria-label={`Velas de ${simbolo}, intervalo ${INTERVALO_TEXTO[intervalo] ?? intervalo}, último cierre ${ultima?.c ?? "sin datos"} del ${fecha}`}>
      <div ref={contenedor} className="ana-grafico-canvas" />
      <p className="ana-grafico-ayuda">
        {INTERVALO_TEXTO[intervalo] ?? intervalo} · Arrastra para recorrer y usa la rueda o el gesto de pinza para acercar.
      </p>
    </div>
  );
}
