import { clp, numero, periodoCorto } from "@/lib/motor/formato";
import type { Comparacion } from "@/lib/motor/aprendizaje";

const ALTO = 240, MT = 14, MB = 30, ML = 70, PASO = 34;

/**
 * Lo estimado frente a lo real, mes a mes. La barra es el rango entre escenarios (adverso–favorable), la marca horizontal
 * es el valor central y el punto es lo que realmente pasó: lleno si cayó dentro del rango, hueco con borde si cayó fuera.
 */
export function GraficoComparacion({ datos, unidad }: { datos: Comparacion[]; unidad: "pesos" | "unidades" }) {
  const d = datos.slice(-24);
  if (!d.length) return null;
  const fmt = (v: number) => (unidad === "pesos" ? clp(v) : numero(v));
  const todos = d.flatMap((c) => [c.bajo, c.alto, c.real, c.central]);
  const min = Math.min(0, ...todos), max = Math.max(...todos);
  const span = max - min || 1;
  const W = ML + d.length * PASO + 12;
  const y = (v: number) => MT + (1 - (v - min) / span) * (ALTO - MT - MB);
  const x = (i: number) => ML + i * PASO + PASO / 2;
  const fuera = d.filter((c) => !c.dentro).length;
  return (
    <figure className="mt-fig mt-fig-scroll">
      <svg viewBox={`0 0 ${W} ${ALTO}`} width={W} role="img" aria-label={`Comparación de lo estimado y lo real en ${d.length} meses. En ${d.length - fuera} de ${d.length} meses lo real cayó dentro del rango estimado.`}>
        <line x1={ML} x2={W - 8} y1={y(0)} y2={y(0)} className="mt-cero" />
        <text x={ML - 8} y={y(max) + 4} textAnchor="end" className="mt-eje">{fmt(max)}</text>
        <text x={ML - 8} y={y(0) + 4} textAnchor="end" className="mt-eje">{fmt(0)}</text>
        {d.map((c, i) => (
          <g key={`${c.periodo}-${c.metrica}`}>
            <title>{`${periodoCorto(c.periodo)}: estimado ${fmt(c.central)} (rango ${fmt(c.bajo)} a ${fmt(c.alto)}), real ${fmt(c.real)}${c.dentro ? "" : " — fuera del rango"}`}</title>
            <line x1={x(i)} x2={x(i)} y1={y(c.alto)} y2={y(c.bajo)} className="mt-rango" />
            <line x1={x(i) - 8} x2={x(i) + 8} y1={y(c.central)} y2={y(c.central)} className="mt-central" />
            {c.dentro
              ? <circle cx={x(i)} cy={y(c.real)} r={5} className="mt-real" />
              : <rect x={x(i) - 5} y={y(c.real) - 5} width={10} height={10} transform={`rotate(45 ${x(i)} ${y(c.real)})`} className="mt-real-fuera" />}
            <text x={x(i)} y={ALTO - 10} textAnchor="middle" className="mt-eje mt-eje-chico">{periodoCorto(c.periodo)}</text>
          </g>
        ))}
      </svg>
      <figcaption>Barra: rango adverso–favorable · Marca: valor central · Círculo: real dentro del rango · Rombo: real fuera del rango.</figcaption>
    </figure>
  );
}
