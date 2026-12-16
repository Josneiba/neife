"use client";

import Link from "next/link";
import { FACTORES, NOMBRE_FACTOR, SUPUESTOS_RANKING, VARIABLES_LOGISTICA } from "@/lib/ranking/tipos";
import { zLogistico } from "@/lib/ranking/matematica";
import type { FilaRanking, Modelo } from "@/lib/ranking/puntuar";
import { num, pct, pctSigno, precioTxt, veces } from "./formato";

const valorMetrica = (v: number | null, u: "pct" | "x" | "num") => (u === "pct" ? pct(v) : u === "x" ? veces(v) : num(v, 2));

function Histograma({ h }: { h: { desde: number; hasta: number; cuenta: number[] } }) {
  const max = Math.max(...h.cuenta, 1), ancho = (h.hasta - h.desde) / h.cuenta.length;
  const cero = h.desde < 0 && h.hasta > 0 ? ((0 - h.desde) / (h.hasta - h.desde)) * 100 : null;
  return (
    <div className="rk-histo" role="img" aria-label="Distribución simulada del retorno a 12 meses">
      <div className="rk-histo-barras">
        {h.cuenta.map((c, i) => <i key={i} data-neg={h.desde + (i + 1) * ancho <= 0} style={{ height: `${(c / max) * 100}%` }} title={`${pctSigno(h.desde + i * ancho, 0)} a ${pctSigno(h.desde + (i + 1) * ancho, 0)}`} />)}
        {cero !== null && <b className="rk-histo-cero" style={{ left: `${cero}%` }} />}
      </div>
      <div className="rk-histo-eje"><span>{pctSigno(h.desde, 0)}</span><span>0 %</span><span>{pctSigno(h.hasta, 0)}</span></div>
    </div>
  );
}

export function DetalleActivo({ f, modelo }: { f: FilaRanking; modelo: Modelo | null }) {
  const c = f.crudo, t = c.tecnico, sim = c.sim, fu = c.fundamentos, dcf = fu?.dcf ?? null;
  const disp = FACTORES.filter((k) => f.pesosUsados[k] > 0);
  const formulaS = disp.map((k) => `${num(f.pesosUsados[k] / 100, 2)}·${num(f.factores[k], 0)}`).join(" + ");
  const z = modelo?.logistico && t.xLog ? zLogistico(modelo.logistico, t.xLog) : null;
  const claseTxt = { accion: "acciones", etf: "ETF", materia: "materias primas", divisa: "divisas", cripto: "cripto" }[f.activo.clase];

  return (
    <div className="rk-detalle">
      <section>
        <h4>1 · Factor scoring</h4>
        <ul className="rk-factores">
          {FACTORES.map((k) => (
            <li key={k} data-off={f.factores[k] === null}>
              <div className="rk-fila-factor">
                <strong>{NOMBRE_FACTOR[k]}</strong>
                <span className="rk-barra"><i style={{ width: `${f.factores[k] ?? 0}%` }} /></span>
                <b className="num">{f.factores[k] === null ? "sin datos" : `${num(f.factores[k], 0)}/100`}</b>
                <small>{f.pesosUsados[k] > 0 ? `peso ${num(f.pesosUsados[k], 0)} %` : "—"}</small>
              </div>
              {f.detalle[k].some((x) => x.valor !== null) && (
                <ul className="rk-metricas">
                  {f.detalle[k].filter((x) => x.valor !== null).map((x) => (
                    <li key={x.id}><span>{x.nombre}</span><span className="num">{valorMetrica(x.valor, x.unidad)}</span><small className="num">p{num(x.pct, 0)}</small></li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
        <p className="rk-formula num">S = Σ wᵢ·xᵢ = {formulaS} = <b>{num(f.compuesta, 1)}</b>/100</p>
        <p className="rk-nota">Puntuación final = posición de S entre las {claseTxt} analizadas: <b>{num(f.puntuacion, 0)}</b>. Los pesos se reparten solo entre los factores con datos ({f.cobertura} de 5).{f.crudo.sinFundamentos ? ` Sin Value/Growth/Quality: ${f.crudo.sinFundamentos}` : ""}</p>
        {f.notaClasificacion && <p className="rk-nota rk-alerta">{f.notaClasificacion}</p>}
      </section>

      {dcf && fu ? (
        <section>
          <h4>2 · Valor intrínseco (DCF)</h4>
          <p className="rk-formula num">V₀ = Σ FCFₜ ÷ (1+r)ᵗ + VT ÷ (1+r)ⁿ = <b>US$ {precioTxt(dcf.valorAccion)}</b> por acción</p>
          <p className="rk-formula num">Upside = (V − P) ÷ P = ({precioTxt(dcf.valorAccion)} − {precioTxt(c.precio)}) ÷ {precioTxt(c.precio)} = <b>{pctSigno(dcf.upside, 0)}</b> · margen de seguridad {pctSigno(dcf.margenSeguridad, 0)}</p>
          <p className="rk-nota">FCF base US$ {num(dcf.fcf, 0)} M, crecimiento 10 años {pct(dcf.g)}, tasa {pct(dcf.r)}, crecimiento terminal {pct(dcf.gt)}, {num(dcf.acciones, 0)} M de acciones. Cifras al cierre {fu.metricas.cierre ?? "—"} ({fu.origen}). Con la tasa y el crecimiento movidos, el valor va de US$ {precioTxt(dcf.minimo)} a US$ {precioTxt(dcf.maximo)}:</p>
          <div className="rk-tabla-scroll">
            <table className="rk-mini num">
              <thead><tr><th>tasa \ crec.</th>{dcf.matriz.crecimientos.map((g) => <th key={g}>{pct(g)}</th>)}</tr></thead>
              <tbody>{dcf.matriz.tasas.map((r, i) => <tr key={r}><th>{pct(r)}</th>{dcf.matriz.valores[i]!.map((v, j) => <td key={j} data-sube={v > c.precio}>{precioTxt(v)}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <p className="rk-nota">No es fiable para bancos, aseguradoras ni empresas con caja muy irregular. Múltiplos: P/E {veces(fu.metricas.pe)}, EV/EBITDA {veces(fu.metricas.evEbitda)}, P/B {veces(fu.metricas.pb)}, FCF yield {pct(fu.metricas.fcfYield)}.</p>
        </section>
      ) : (
        <section><h4>2 · Valor intrínseco (DCF)</h4><p className="rk-nota">{fu ? "No se calculó: el flujo de caja libre es negativo o faltan datos." : c.sinFundamentos ?? "Solo aplica a acciones con estados financieros."}</p></section>
      )}

      {sim && (
        <section>
          <h4>3 · Retorno esperado a 12 meses (Monte Carlo, {num(sim.caminos, 0)} caminos)</h4>
          <ul className="rk-mu">
            {sim.componentesMu.map((p) => <li key={p.nombre}><span>{p.nombre}</span><b className="num">{pctSigno(p.valor)}</b><small>{p.nota}</small></li>)}
            <li className="rk-total"><span>μ supuesto · σ {pct(sim.sigma, 0)}</span><b className="num">{pctSigno(sim.mu)}</b><small>Suma de las partes (acotada a −30 %…+60 %).</small></li>
          </ul>
          <table className="rk-mini num">
            <thead><tr><th>Escenario</th><th>Prob.</th><th>Retorno</th></tr></thead>
            <tbody>{sim.escenarios.map((e) => <tr key={e.nombre}><th>{e.nombre}</th><td>{pct(e.prob, 0)}</td><td data-sube={e.retorno > 0}>{pctSigno(e.retorno)}</td></tr>)}</tbody>
          </table>
          <p className="rk-formula num">E(R) = Σ Pᵢ·Rᵢ = {sim.escenarios.map((e) => `${num(e.prob, 2)}·(${num(e.retorno * 100, 0)})`).join(" + ")} = <b>{pctSigno(sim.retornoEsperado)}</b></p>
          <Histograma h={sim.histograma} />
          <dl className="rk-pares num">
            <div><dt>Prob. retorno positivo</dt><dd>{pct(sim.probPositivo, 0)}</dd></div>
            <div><dt>Prob. duplicar</dt><dd>{pct(sim.probDuplicar, 0)}</dd></div>
            <div><dt>Prob. perder ≥10 %</dt><dd>{pct(sim.probPerder10, 0)}</dd></div>
            <div><dt>Prob. perder ≥30 % al final</dt><dd>{pct(sim.probPerder30, 0)}</dd></div>
            <div><dt>Prob. de tocar −20 % / −30 % / −50 %</dt><dd>{pct(sim.probCaida20, 0)} / {pct(sim.probCaida30, 0)} / {pct(sim.probCaida50, 0)}</dd></div>
            <div><dt>Prob. de superar {pct((SUPUESTOS_RANKING.tasaLibre + SUPUESTOS_RANKING.primaRiesgo) / 100, 0)} (S&amp;P esperado)</dt><dd>{pct(sim.probSuperaBench, 0)}</dd></div>
            <div><dt>Rango 90 % (p5 a p95)</dt><dd>{pctSigno(sim.p5, 0)} a {pctSigno(sim.p95, 0)}</dd></div>
            <div><dt>VaR / CVaR 95 % a 12 m</dt><dd>{pct(sim.var95, 0)} / {pct(sim.cvar95, 0)}</dd></div>
          </dl>
        </section>
      )}

      <section>
        <h4>4 · Probabilidad estadística de superar al S&amp;P 500 (regresión logística)</h4>
        {modelo?.logistico && t.xLog && z !== null ? (
          <>
            <p className="rk-formula num">P = 1 ÷ (1 + e<sup>−z</sup>), z = {num(z, 2)} → <b>{pct(f.probSupera, 0)}</b></p>
            <ul className="rk-metricas">
              {VARIABLES_LOGISTICA.map((v, i) => {
                const val = t.xLog![i]!, aporte = ((val - modelo.logistico!.medias[i]!) / modelo.logistico!.desvios[i]!) * modelo.logistico!.beta[i + 1]!;
                return <li key={v}><span>{v}</span><span className="num">{pct(val)}</span><small className="num">{aporte >= 0 ? "+" : ""}{num(aporte, 2)} a z</small></li>;
              })}
            </ul>
            <p className="rk-nota">El modelo se entrenó con {num(modelo.validacion?.filas ?? 0, 0)} observaciones mensuales del universo. Su confiabilidad real (AUC {num(modelo.validacion?.auc, 2)}, 0,5 = azar) está en «Modelo y validación».</p>
          </>
        ) : <p className="rk-nota">Aún no hay modelo entrenado o falta historial (se necesitan ≥ 14 meses de precios).</p>}
      </section>

      <section>
        <h4>5 · Precio y riesgo</h4>
        <dl className="rk-pares num">
          <div><dt>Precio</dt><dd>{precioTxt(c.precio)} {c.moneda ?? ""}</dd></div>
          <div><dt>Tendencia</dt><dd>{t.tendencia}</dd></div>
          <div><dt>Retorno 12-1 / 6 m / 3 m</dt><dd>{pctSigno(t.mom12_1, 0)} / {pctSigno(t.mom6, 0)} / {pctSigno(t.mom3, 0)}</dd></div>
          <div><dt>Precio vs media 50 / 200 d</dt><dd>{pctSigno(t.dist50, 0)} / {pctSigno(t.dist200, 0)}</dd></div>
          <div><dt>RSI (14)</dt><dd>{num(t.rsi, 0)}</dd></div>
          <div><dt>Volatilidad anual</dt><dd>{pct(t.vol, 0)}</dd></div>
          <div><dt>Beta vs S&amp;P 500</dt><dd>{num(t.beta, 2)}</dd></div>
          <div><dt>Peor caída 3 años</dt><dd>{pct(t.maxDD3, 0)}</dd></div>
          <div><dt>Sharpe / Sortino (1 año)</dt><dd>{num(t.sharpe1, 2)} / {num(t.sortino1, 2)}</dd></div>
          <div><dt>Datos</dt><dd>{num(c.dias, 0)} velas diarias</dd></div>
        </dl>
        <p className="rk-enlaces"><Link href={`/inversion/analizar?q=${encodeURIComponent(f.activo.q)}`}>Ver análisis completo de {f.id}: gráfico, noticias y señales →</Link></p>
      </section>
    </div>
  );
}
