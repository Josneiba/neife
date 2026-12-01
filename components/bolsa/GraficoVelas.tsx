import type { Candle } from "@/lib/bolsa/motor/types";

export type Nivel = { etiqueta: string; precio: number; tipo: "invalidacion" | "interes" | "referencia" | "media" };

const ANCHO = 920, ALTO = 360, MARGEN = { i: 8, d: 120, s: 12, b: 24 };

/** Gráfico de velas en SVG puro (se dibuja en el servidor, sin JavaScript ni librerías externas). */
export function GraficoVelas({ velas, niveles = [], titulo, max = 120 }: { velas: Candle[]; niveles?: Nivel[]; titulo: string; max?: number }) {
  const v = velas.slice(-max);
  if (v.length < 2) return null;
  const visibles = niveles.filter((n) => n.precio > 0);
  const lo0 = Math.min(...v.map((k) => k.l)), hi0 = Math.max(...v.map((k) => k.h));
  // Los niveles lejanos no deben aplastar las velas: solo se dibujan los que caen cerca del rango visible.
  const pad = (hi0 - lo0) * 0.25;
  const cerca = visibles.filter((n) => n.precio >= lo0 - pad && n.precio <= hi0 + pad);
  const lo = Math.min(lo0, ...cerca.map((n) => n.precio)), hi = Math.max(hi0, ...cerca.map((n) => n.precio));
  const w = ANCHO - MARGEN.i - MARGEN.d, h = ALTO - MARGEN.s - MARGEN.b;
  const x = (i: number) => MARGEN.i + (i + 0.5) * (w / v.length);
  const y = (p: number) => MARGEN.s + (1 - (p - lo) / (hi - lo || 1)) * h;
  const ancho = Math.max(1.5, (w / v.length) * 0.7);
  const fmt = (p: number) => p.toLocaleString("es-CL", { maximumFractionDigits: p < 10 ? 4 : 2 });
  const ult = v[v.length - 1]!;
  const desc = `${titulo}. ${v.length} velas desde ${new Date(v[0]!.t).toISOString().slice(0, 10)} hasta ${new Date(ult.t).toISOString().slice(0, 10)}. Último cierre ${fmt(ult.c)}; mínimo ${fmt(lo0)}, máximo ${fmt(hi0)}.`;
  return (
    <figure className="bolsa-grafico">
      <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} role="img" aria-label={desc} preserveAspectRatio="xMidYMid meet">
        <title>{titulo}</title>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const p = lo + (hi - lo) * f;
          const tapado = cerca.some((n) => Math.abs(y(n.precio) - y(p)) < 14);
          return (
            <g key={f}>
              <line x1={MARGEN.i} x2={ANCHO - MARGEN.d} y1={y(p)} y2={y(p)} className="bg-rejilla" />
              {tapado ? null : <text x={ANCHO - MARGEN.d + 6} y={y(p) + 4} className="bg-eje">{fmt(p)}</text>}
            </g>
          );
        })}
        {v.map((k, i) => {
          const sube = k.c >= k.o;
          return (
            <g key={k.t} className={sube ? "bg-sube" : "bg-baja"}>
              <line x1={x(i)} x2={x(i)} y1={y(k.h)} y2={y(k.l)} />
              <rect x={x(i) - ancho / 2} y={y(Math.max(k.o, k.c))} width={ancho} height={Math.max(1, Math.abs(y(k.o) - y(k.c)))} />
            </g>
          );
        })}
        {cerca.map((n) => (
          <g key={n.etiqueta + n.precio} className={`bg-nivel bg-${n.tipo}`}>
            <line x1={MARGEN.i} x2={ANCHO - MARGEN.d} y1={y(n.precio)} y2={y(n.precio)} />
            <text x={ANCHO - MARGEN.d + 6} y={y(n.precio) - 3}>{n.etiqueta} {fmt(n.precio)}</text>
          </g>
        ))}
        <text x={MARGEN.i} y={ALTO - 6} className="bg-eje">{new Date(v[0]!.t).toISOString().slice(0, 10)}</text>
        <text x={ANCHO - MARGEN.d} y={ALTO - 6} textAnchor="end" className="bg-eje">{new Date(ult.t).toISOString().slice(0, 10)}</text>
      </svg>
      <figcaption>{desc}</figcaption>
    </figure>
  );
}
