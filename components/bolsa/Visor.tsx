"use client";

import { GraficoInteractivo } from "@/components/bolsa/GraficoInteractivo";
import type { Nivel } from "@/components/bolsa/GraficoVelas";
import type { Candle } from "@/lib/bolsa/motor/types";

export function Visor({ tv, intervalo, velas, niveles, abrirEn }: {
  tv: string | null;
  intervalo: string;
  velas: Candle[] | null;
  niveles: Nivel[];
  abrirEn: { texto: string; href: string } | null;
}) {
  const href = tv ? `https://www.tradingview.com/chart/?symbol=${encodeURIComponent(tv)}` : abrirEn?.href;

  return (
    <section className="ana-visor" aria-label="Gráfico del mercado">
      <header className="ana-visor-cab">
        <div>
          <p className="ana-importar-kicker">Gráfico principal</p>
          <h2>{tv ?? "Historial cargado"}</h2>
        </div>
        {href ? <a className="ana-externo" href={href} target="_blank" rel="noopener noreferrer">{tv ? "Abrir en TradingView ↗" : abrirEn?.texto}</a> : null}
      </header>
      <div className="ana-lienzo">
        {velas?.length ? (
          <GraficoInteractivo velas={velas} niveles={niveles} simbolo={tv ?? "historial cargado"} intervalo={intervalo} />
        ) : (
          <p className="ana-grafico-vacio">
            {tv ? `Consultando velas de ${tv} para preparar el gráfico interactivo…` : "Carga un historial para ver el gráfico interactivo."}
          </p>
        )}
      </div>
    </section>
  );
}
