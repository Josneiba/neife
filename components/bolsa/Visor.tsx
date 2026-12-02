"use client";

import { GraficoInteractivo, type ZonaGrafico } from "@/components/bolsa/GraficoInteractivo";
import type { Nivel } from "@/components/bolsa/GraficoVelas";
import type { Candle } from "@/lib/bolsa/motor/types";

/** Marco del gráfico principal: ocupa todo el alto disponible; mientras llegan las velas muestra un esqueleto. */
export function Visor({ simbolo, intervalo, velas, niveles, zonas, moneda, cargando }: {
  simbolo: string;
  intervalo: string;
  velas: Candle[] | null;
  niveles: Nivel[];
  zonas: ZonaGrafico[];
  moneda?: string | null;
  cargando: boolean;
}) {
  return (
    <section className="ana-visor" aria-label={`Gráfico de ${simbolo}`}>
      {velas?.length ? (
        <GraficoInteractivo key={intervalo} velas={velas} niveles={niveles} zonas={zonas} simbolo={simbolo} intervalo={intervalo} moneda={moneda} />
      ) : (
        <div className="ana-esqueleto" role="status">
          <p>{cargando ? `Cargando velas de ${simbolo}…` : "No hay velas para mostrar este activo."}</p>
        </div>
      )}
    </section>
  );
}
