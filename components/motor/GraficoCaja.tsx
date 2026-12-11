import { clp, periodoCorto } from "@/lib/motor/formato";
import type { ResultadoEstudio } from "@/lib/motor/tipos";

const W = 680, H = 260, ML = 78, MR = 16, MT = 16, MB = 34;

/**
 * Caja acumulada mes a mes en los tres escenarios. Cada línea se distingue por trazo (no solo por color) y
 * está nombrada al final. La línea de cero es donde se recupera lo invertido. Debajo hay una tabla con las mismas cifras.
 */
export function GraficoCaja({ r }: { r: ResultadoEstudio }) {
  const series = [
    { id: "adverso", nombre: "Adverso", clase: "mt-l-adv", filas: r.escenarios.adverso.filas },
    { id: "central", nombre: "Central", clase: "mt-l-cen", filas: r.escenarios.central.filas },
    { id: "favorable", nombre: "Favorable", clase: "mt-l-fav", filas: r.escenarios.favorable.filas },
  ];
  const n = series[0]!.filas.length;
  const todos = series.flatMap((s) => s.filas.map((f) => f.cajaAcum));
  const min = Math.min(0, ...todos), max = Math.max(0, ...todos);
  const span = max - min || 1;
  const x = (i: number) => ML + (n <= 1 ? 0 : (i / (n - 1)) * (W - ML - MR));
  const y = (v: number) => MT + (1 - (v - min) / span) * (H - MT - MB);
  const pts = (s: (typeof series)[number]) => s.filas.map((f, i) => `${x(i).toFixed(1)},${y(f.cajaAcum).toFixed(1)}`).join(" ");
  const primero = series[0]!.filas[0]!.periodo, ultimo = series[0]!.filas[n - 1]!.periodo;
  return (
    <figure className="mt-fig">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Caja acumulada en pesos entre ${periodoCorto(primero)} y ${periodoCorto(ultimo)} en tres escenarios. Termina en ${clp(series[0]!.filas[n - 1]!.cajaAcum)} en el adverso, ${clp(series[1]!.filas[n - 1]!.cajaAcum)} en el central y ${clp(series[2]!.filas[n - 1]!.cajaAcum)} en el favorable.`}>
        <line x1={ML} x2={W - MR} y1={y(0)} y2={y(0)} className="mt-cero" />
        <text x={ML - 8} y={y(0) + 4} textAnchor="end" className="mt-eje">$0</text>
        {max > 0 ? <text x={ML - 8} y={y(max) + 4} textAnchor="end" className="mt-eje">{clp(max)}</text> : null}
        {min < 0 ? <text x={ML - 8} y={y(min) + 4} textAnchor="end" className="mt-eje">{clp(min)}</text> : null}
        <text x={ML} y={H - 10} className="mt-eje">{periodoCorto(primero)}</text>
        <text x={W - MR} y={H - 10} textAnchor="end" className="mt-eje">{periodoCorto(ultimo)}</text>
        {series.map((s) => <polyline key={s.id} points={pts(s)} className={`mt-linea ${s.clase}`} fill="none" />)}
      </svg>
      <figcaption>
        <span className="mt-leyenda mt-l-adv">Adverso</span> <span className="mt-leyenda mt-l-cen">Central</span> <span className="mt-leyenda mt-l-fav">Favorable</span> · Bajo la línea de $0 aún no se recupera lo invertido.
      </figcaption>
    </figure>
  );
}
