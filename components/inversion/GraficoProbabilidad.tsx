import { NIVELES } from "@/lib/inversion/tipos";
import { probabilidadMeta } from "@/lib/inversion/simulador";
import { conSigno, porcentaje, probTexto } from "@/lib/inversion/formato";

type Props = {
  nombre: string;
  /** Distribución de retornos a este plazo, escenario histórico y prudente (misma longitud que NIVELES). */
  hist: number[];
  prud: number[];
  /** Meta como fracción (0.3 = +30 %). */
  meta: number;
  meses: number;
};

const W = 460;
const H = 300;
const M = { l: 46, r: 14, t: 18, b: 44 };

/** Elige ~5 marcas "redondas" para el eje horizontal. */
function marcas(min: number, max: number): number[] {
  const rango = max - min;
  const brutos = [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 5];
  const paso = brutos.find((p) => rango / p <= 6) ?? 5;
  const out: number[] = [];
  for (let v = Math.ceil(min / paso) * paso; v <= max + 1e-9; v += paso) out.push(Math.round(v * 1000) / 1000);
  return out;
}

/**
 * Curva de "probabilidad de lograr al menos X": a la izquierda casi siempre se logra, a la derecha casi nunca.
 * El punto donde la curva cruza la línea de la meta es la probabilidad que se muestra en el resultado.
 */
export function GraficoProbabilidad({ nombre, hist, prud, meta, meses }: Props) {
  const xs = [...hist, ...prud, meta, 0];
  const lo = Math.min(...xs);
  const hi = Math.max(...xs);
  const pad = (hi - lo) * 0.04 || 0.05;
  const xMin = lo - pad;
  const xMax = hi + pad;
  const px = (v: number) => M.l + ((v - xMin) / (xMax - xMin)) * (W - M.l - M.r);
  const py = (p: number) => M.t + (1 - p) * (H - M.t - M.b);

  const linea = (c: number[]) => c.map((v, i) => `${px(v).toFixed(1)},${py(1 - NIVELES[i]).toFixed(1)}`).join(" ");
  const pH = probabilidadMeta(hist, meta);
  const pP = probabilidadMeta(prud, meta);
  const xm = px(meta);
  const etiquetaDerecha = xm < W * 0.6;

  const descripcion = `Probabilidad de lograr al menos cada retorno a ${meses} meses para ${nombre}. Para la meta de ${conSigno(meta)}: ${probTexto(pP)} en el escenario prudente y ${probTexto(pH)} con la historia tal cual.`;

  return (
    <figure className="inv-grafico">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby="inv-g-t inv-g-d" preserveAspectRatio="xMidYMid meet">
        <title id="inv-g-t">Probabilidad de lograr cada retorno</title>
        <desc id="inv-g-d">{descripcion}</desc>

        {[0, 0.25, 0.5, 0.75, 1].map((p) => (
          <g key={p}>
            <line className="inv-g-rejilla" x1={M.l} x2={W - M.r} y1={py(p)} y2={py(p)} />
            <text className="inv-g-eje" x={M.l - 8} y={py(p) + 4} textAnchor="end">{Math.round(p * 100)} %</text>
          </g>
        ))}
        {marcas(xMin, xMax).map((v) => (
          <g key={v}>
            <line className={v === 0 ? "inv-g-cero" : "inv-g-marca"} x1={px(v)} x2={px(v)} y1={H - M.b} y2={H - M.b + 5} />
            {v === 0 ? <line className="inv-g-cero" x1={px(0)} x2={px(0)} y1={M.t} y2={H - M.b} /> : null}
            <text className="inv-g-eje" x={px(v)} y={H - M.b + 20} textAnchor="middle">{conSigno(v)}</text>
          </g>
        ))}

        <polyline className="inv-g-linea inv-g-prud" points={linea(prud)} fill="none" />
        <polyline className="inv-g-linea inv-g-hist" points={linea(hist)} fill="none" />

        <line className="inv-g-meta" x1={xm} x2={xm} y1={M.t} y2={H - M.b} />
        <text className="inv-g-meta-txt" x={etiquetaDerecha ? xm + 8 : xm - 8} y={M.t + 12} textAnchor={etiquetaDerecha ? "start" : "end"}>
          Tu meta {conSigno(meta)}
        </text>
        <circle className="inv-g-punto inv-g-punto-hist" cx={xm} cy={py(pH.valor)} r="5" />
        <circle className="inv-g-punto inv-g-punto-prud" cx={xm} cy={py(pP.valor)} r="5" />

        <text className="inv-g-eje inv-g-titulo-eje" x={M.l} y={H - 6}>Retorno a {meses} meses</text>
      </svg>
      <figcaption className="inv-leyenda">
        <span><i className="inv-sw inv-sw-prud" aria-hidden="true" /> Escenario prudente: {probTexto(pP)}</span>
        <span><i className="inv-sw inv-sw-hist" aria-hidden="true" /> Historia tal cual: {probTexto(pH)}</span>
        <span className="inv-leyenda-nota">Altura de la curva = probabilidad de lograr al menos ese retorno. A {porcentaje(0.5)} el retorno es el típico.</span>
      </figcaption>
    </figure>
  );
}
