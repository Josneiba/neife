import { fechaDMA } from "@/lib/inversion/formato";
import type { Snapshot } from "@/lib/inversion/tipos";

/**
 * Cinta de datos del mercado. Muestra lo que el archivo de datos trae (régimen, S&P 500, VIX, tasas),
 * con su fecha: son cifras de un corte diario, no precios en vivo, y así se rotula.
 * Sin JavaScript. Con "reducir movimiento" queda quieta y se puede desplazar.
 */
export function CintaMercado({ snapshot }: { snapshot: Snapshot }) {
  const m = snapshot.mercado;
  if (!m) return null;
  const items = [
    { n: "Régimen del mercado", v: m.regimen },
    ...m.items.map((i) => ({ n: i.nombre, v: i.valor })),
    { n: "Datos al", v: `${fechaDMA(m.fecha ?? snapshot.datos_hasta)} (corte diario, no en vivo)` },
  ];
  const grupo = (oculto: boolean) => (
    <ul className="inv-cinta-grupo" aria-hidden={oculto || undefined}>
      {items.map((i) => (
        <li key={i.n}>
          <b>{i.n}</b> <span>{i.v}</span>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="inv-cinta" role="region" aria-label="Datos del mercado" tabIndex={0}>
      <div className="inv-cinta-pista">
        {grupo(false)}
        <div className="inv-cinta-copia">{grupo(true)}</div>
      </div>
    </div>
  );
}
