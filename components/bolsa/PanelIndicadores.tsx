import { leerIndicadores, rango52, retornos } from "@/lib/bolsa/indicadores";
import type { MetaActivo } from "@/lib/bolsa/tipos";
import type { Candle } from "@/lib/bolsa/motor/types";

const num = (x: number, d = 2) => x.toLocaleString("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d });
const signo = (x: number) => `${x >= 0 ? "+" : "−"}${num(Math.abs(x))} %`;

function rsiTexto(r: number) {
  if (r >= 70) return { t: "Sobrecompra: el alza reciente fue muy fuerte", tono: "alto" };
  if (r <= 30) return { t: "Sobreventa: la baja reciente fue muy fuerte", tono: "bajo" };
  if (r >= 55) return { t: "Impulso positivo moderado", tono: "sube" };
  if (r <= 45) return { t: "Impulso débil", tono: "baja" };
  return { t: "Impulso neutro", tono: "neutro" };
}

/** Panel «Indicadores»: cifras clásicas calculadas con las velas del gráfico. Descriptivo; no son recomendaciones. */
export function PanelIndicadores({ velas, meta, intradia }: { velas: Candle[]; meta: MetaActivo | null; intradia: boolean }) {
  const ind = leerIndicadores(velas);
  const rets = retornos(velas, intradia);
  const r52 = rango52(velas, meta);
  const rs = ind.rsi !== null ? rsiTexto(ind.rsi) : null;
  const ultimo = velas[velas.length - 1]?.c ?? 0;
  const d = ultimo < 1 ? 5 : ultimo < 10 ? 4 : 2;

  return (
    <div className="ind">
      {r52 ? (
        <section aria-label="Rango de 52 semanas">
          <h3 className="mot-tit">Rango de 52 semanas</h3>
          <div className="ind-rango">
            <div className="ind-rango-barra" role="img" aria-label={`El precio está al ${Math.round(r52.posicion * 100)} % del rango anual`}>
              <i style={{ left: `${r52.posicion * 100}%` }} />
            </div>
            <p><span>Mín {num(r52.min, d)}</span><span>Máx {num(r52.max, d)}</span></p>
            <small>{num(Math.abs(r52.desdeMax))} % {r52.desdeMax <= 0 ? "bajo" : "sobre"} el máximo del período.</small>
          </div>
        </section>
      ) : null}

      {rets.length ? (
        <section aria-label="Rentabilidad por período">
          <h3 className="mot-tit">Variación por período</h3>
          <ul className="ind-retornos">
            {rets.map((r) => <li key={r.etiqueta} data-sube={r.pct >= 0}><span>{r.etiqueta}</span><b>{signo(r.pct)}</b></li>)}
          </ul>
        </section>
      ) : null}

      <section aria-label="Indicadores técnicos">
        <h3 className="mot-tit">Indicadores técnicos</h3>
        <dl className="ind-lista">
          {ind.rsi !== null && rs ? (
            <div data-tono={rs.tono}><dt>RSI (14)</dt><dd><b>{num(ind.rsi, 1)}</b><small>{rs.t}.</small></dd></div>
          ) : null}
          {ind.macd ? (
            <div data-tono={ind.macd.hist >= 0 ? "sube" : "baja"}><dt>MACD (12, 26, 9)</dt><dd><b>{ind.macd.hist >= 0 ? "Por encima de su señal" : "Por debajo de su señal"}</b><small>{ind.macd.cruce ? `Cruce ${ind.macd.cruce} en la última vela.` : "Sin cruce reciente."}</small></dd></div>
          ) : null}
          {ind.bandas ? (
            <div><dt>Bandas de Bollinger</dt><dd><b>{ind.bandas.posicion > 1 ? "Fuera de la banda alta" : ind.bandas.posicion < 0 ? "Fuera de la banda baja" : `${Math.round(ind.bandas.posicion * 100)} % de la banda`}</b><small>Ancho {num(ind.bandas.anchoPct, 1)} % del precio medio.</small></dd></div>
          ) : null}
          {ind.volumenRel !== null && ind.volumenRel > 0 ? (
            <div><dt>Volumen vs. promedio</dt><dd><b>{num(ind.volumenRel, 2)}×</b><small>Última vela frente al promedio de 20.</small></dd></div>
          ) : null}
        </dl>
      </section>

      {ind.medias.length ? (
        <section aria-label="Medias móviles">
          <h3 className="mot-tit">Medias móviles</h3>
          <ul className="ind-medias">
            {ind.medias.map((m) => (
              <li key={m.n} data-sube={m.distanciaPct >= 0}><span>Media {m.n}</span><b>{num(m.valor, d)}</b><small>{signo(m.distanciaPct)}</small></li>
            ))}
          </ul>
          {ind.cruceMedias ? <p className="ind-nota">Cruce {ind.cruceMedias === "dorado" ? "dorado (media 50 sube sobre la 200)" : "de la muerte (media 50 cae bajo la 200)"} en las últimas 30 velas.</p> : null}
        </section>
      ) : null}
      <p className="mot-aviso">Indicadores de lectura histórica: describen lo que ya pasó con el precio y no anticipan lo que vendrá.</p>
    </div>
  );
}
