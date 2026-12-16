"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { FACTORES, NOMBRE_FACTOR, SUPUESTOS_RANKING, VARIABLES_LOGISTICA, type Entrada } from "@/lib/ranking/tipos";
import { zLogistico } from "@/lib/ranking/matematica";
import type { FilaRanking, Modelo } from "@/lib/ranking/puntuar";
import { num, pct, pctSigno, precioTxt, veces } from "./formato";

const valorMetrica = (v: number | null, u: "pct" | "x" | "num") => (u === "pct" ? pct(v) : u === "x" ? veces(v) : num(v, 2));
const NOMBRE_VEREDICTO: Record<Entrada["veredicto"], string> = { comprar: "Comprar", esperar: "Esperar", evitar: "Evitar" };

function Histograma({ h }: { h: { desde: number; hasta: number; cuenta: number[] } }) {
  const max = Math.max(...h.cuenta, 1), ancho = h.cuenta.length ? (h.hasta - h.desde) / h.cuenta.length : 0;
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

function AnilloPuntos({ valor, clase, tam }: { valor: number; clase: FilaRanking["clasificacion"]; tam: number }) {
  const style: CSSProperties & { "--p": number; "--t": string } = { "--p": valor, "--t": `${tam}px` };
  return <span className="rk-anillo" data-c={clase} style={style} role="img" aria-label={`Puntuación ${num(valor, 0)} de 100`}><b className="num">{num(valor, 0)}</b></span>;
}

function Veredicto({ v, chico = false }: { v: Entrada["veredicto"]; chico?: boolean }) {
  return <span className="rk-veredicto" data-v={v} data-chico={chico}><i aria-hidden="true" />{NOMBRE_VEREDICTO[v]}</span>;
}

function Escalera({ e }: { e: Entrada }) {
  const marcas = [
    { id: "stop", label: "Stop", precio: e.stop },
    { id: "piso", label: "Piso", precio: e.piso },
    { id: "ideal", label: "Ideal", precio: e.ideal },
    { id: "techo", label: "Techo", precio: e.techo },
    { id: "objetivo", label: "Objetivo", precio: e.objetivo },
  ];
  const minimo = Math.min(e.precio, ...marcas.map((x) => x.precio)), maximo = Math.max(e.precio, ...marcas.map((x) => x.precio));
  const rango = maximo - minimo || Math.max(Math.abs(minimo) * 0.01, 1);
  const posicion = (precio: number) => Math.min(100, Math.max(0, ((precio - minimo) / rango) * 100));
  const styleAt = (precio: number): CSSProperties => ({ left: `${posicion(precio)}%` });
  return (
    <div className="rk-escalera" role="img" aria-label={`Escala de precios: stop ${precioTxt(e.stop)}, zona ${precioTxt(e.piso)} a ${precioTxt(e.techo)}, precio actual ${precioTxt(e.precio)}, objetivo ${precioTxt(e.objetivo)}`}>
      <div className="rk-esc-pista">
        <i className="rk-esc-riel" />
        <i className="rk-esc-zona" data-v={e.veredicto} style={{ left: `${posicion(e.piso)}%`, width: `${Math.max(0, posicion(e.techo) - posicion(e.piso))}%` }} />
        {marcas.map((m) => <i key={m.id} className="rk-esc-marca" data-k={m.id} style={styleAt(m.precio)} />)}
        <i className="rk-esc-hoy" data-k="hoy" style={styleAt(e.precio)} />
      </div>
      <span className="rk-esc-hoy-etq" style={styleAt(e.precio)}><b>Hoy</b><span className="num">{precioTxt(e.precio)}</span></span>
      <div className="rk-esc-etqs">
        {marcas.map((m, i) => (
          <span key={m.id} className="rk-esc-etq" data-k={m.id} data-n={i % 3} style={styleAt(m.precio)}>
            <b>{m.label}</b><small className="num">{precioTxt(m.precio)}</small>
          </span>
        ))}
      </div>
    </div>
  );
}

function Dato({ k, v, sub, tono }: { k: string; v: string; sub?: string; tono?: string }) {
  return <div className="rk-dato" data-tono={tono}><span>{k}</span><b className="num">{v}</b>{sub && <small>{sub}</small>}</div>;
}

function Compra({ e, moneda }: { e: Entrada; moneda: string | null }) {
  const { m, k, margenValor } = e.params;
  const soporte = e.soporte?.nombre ?? "retroceso de un mes";
  const roles: Record<Entrada["niveles"][number]["rol"], string> = {
    objetivo: "Objetivo", tope: "Tope", zona: "Zona de compra", stop: "Stop", soporte: "Soporte",
  };
  return (
    <div className="rk-compra-capas">
      <section className="rk-bloque rk-bloque-escalera" aria-label="Precio de compra estimado">
        <p className="rk-motivo" data-v={e.veredicto}>{e.motivo}</p>
        <Escalera e={e} />
        <div className="rk-probs" aria-label="Probabilidades estimadas">
          <div><span>Llegar al techo</span><b className="num">{pct(e.probTecho21, 0)}</b><small>{precioTxt(e.techo)}</small></div>
          <div data-t="ideal"><span>Llegar a la entrada ideal</span><b className="num">{pct(e.probIdeal21, 0)}</b><small>{precioTxt(e.ideal)}</small></div>
          <div><span>Llegar al piso</span><b className="num">{pct(e.probPiso21, 0)}</b><small>{precioTxt(e.piso)}</small></div>
          <div><span>Ganancia / pérdida</span><b className="num">{pctSigno(e.ganancia, 0)} / {pct(e.perdida, 1)}</b><small>en la entrada ideal</small></div>
        </div>
        <p className="rk-nota">Probabilidades de que el precio baje hasta cada nivel en ~1 mes{moneda ? ` · precios en ${moneda}` : ""}.</p>
      </section>
      <section className="rk-bloque">
        <h5 className="rk-sub-tit">Cómo se calculó, paso a paso</h5>
        <ol className="rk-pasos">
          <li><span>Objetivo realista</span><code className="num">T = P × (1 + mediana) = {precioTxt(e.precio)} × (1 + {num(e.objetivo / e.precio - 1, 3)}) = <b>{precioTxt(e.objetivo)}</b></code><small>Se usa la mediana de la simulación, no el promedio.</small></li>
          <li><span>Distancia del stop</span><code className="num">m × ATR = {m} × {precioTxt(e.atr)} = <b>{precioTxt(m * e.atr)}</b></code><small>ATR(14) estima el movimiento diario habitual.</small></li>
          <li><span>Tope por riesgo/beneficio</span><code className="num">T − k × m × ATR = <b>{precioTxt(e.topeRB)}</b> · k = {k}</code><small>El tope limita el precio para mantener el riesgo/beneficio objetivo.</small></li>
          {e.topeValor !== null && <li><span>Tope por valor</span><code className="num">DCF × (1 − {Math.round(margenValor * 100)} %) = <b>{precioTxt(e.topeValor)}</b></code><small>Se aplica un margen de seguridad al valor intrínseco.</small></li>}
          <li><span>Piso de la zona</span><code className="num">{soporte} = <b>{precioTxt(e.piso)}</b></code><small>{e.soporte ? "Soporte bajo el techo de compra." : "Sin soporte cercano; se estima un retroceso de un mes."}</small></li>
          <li><span>Entrada ideal y stop</span><code className="num">√(piso × techo) = <b>{precioTxt(e.ideal)}</b> · stop = ideal − m × ATR = <b>{precioTxt(e.stop)}</b></code></li>
          <li><span>Riesgo/beneficio en la entrada ideal</span><code className="num">(objetivo − ideal) ÷ (m × ATR) = <b>{num(e.rrIdeal, 2)}</b></code></li>
          <li><span>Probabilidad de tocar un nivel</span><code className="num">2 × Φ(−ln(P/L) ÷ σm), σm = σ × √(21/252) = <b>{pct(e.sigmaMes, 1)}</b></code><small>Estimación con movimiento sin deriva; no es una predicción.</small></li>
        </ol>
      </section>
      <section className="rk-bloque">
        <h5 className="rk-sub-tit">Los {e.niveles.length} niveles con su probabilidad</h5>
        <div className="rk-tabla-scroll">
          <table className="rk-mini num">
            <thead><tr><th>Nivel</th><th>Precio</th><th>Distancia</th><th>Prob. 1 mes</th></tr></thead>
            <tbody>{e.niveles.map((n) => <tr key={n.id} data-rol={n.rol}><th>{n.nombre}<small>{roles[n.rol]} · {n.nota}</small></th><td>{precioTxt(n.precio)}</td><td>{pctSigno(n.dist)}</td><td>{n.dist >= 0 ? "—" : pct(n.prob21, 0)}</td></tr>)}</tbody>
          </table>
        </div>
      </section>
      <p className="rk-nota">Estimación cuantitativa basada en precios y supuestos; no es asesoría financiera ni una garantía de resultado.</p>
    </div>
  );
}

function Vacio({ titulo, texto }: { titulo: string; texto: string }) {
  return <div className="rk-sin-datos"><b>{titulo}</b><p>{texto}</p></div>;
}

type Pestana = "compra" | "factores" | "dcf" | "retorno" | "supera" | "riesgo";

export function DetalleActivo({ f, modelo }: { f: FilaRanking; modelo: Modelo | null }) {
  const c = f.crudo, t = c.tecnico, sim = c.sim, fu = c.fundamentos, dcf = fu?.dcf ?? null, entrada = c.entrada ?? null;
  const [tab, setTab] = useState<Pestana>("compra");
  const formulaS = FACTORES.filter((k) => f.pesosUsados[k] > 0).map((k) => `${num(f.pesosUsados[k] / 100, 2)}·${num(f.factores[k], 0)}`).join(" + ");
  const z = modelo?.logistico && t.xLog ? zLogistico(modelo.logistico, t.xLog) : null;
  const claseTxt = { accion: "acciones", etf: "ETF", materia: "materias primas", divisa: "divisas", cripto: "cripto" }[f.activo.clase];
  const hayLog = !!(modelo?.logistico && t.xLog && z !== null);
  const pestanas: Array<{ id: Pestana; texto: string; ok: boolean }> = [
    { id: "compra", texto: "Precio de compra", ok: !!entrada },
    { id: "factores", texto: "Factores", ok: f.cobertura > 0 },
    { id: "dcf", texto: "Valor intrínseco", ok: !!(dcf && fu) },
    { id: "retorno", texto: "Retorno a 12 meses", ok: !!sim },
    { id: "supera", texto: "Vs S&P 500", ok: hayLog },
    { id: "riesgo", texto: "Precio y riesgo", ok: true },
  ];

  return (
    <div className="rk-detalle">
      <header className="rk-det-tope">
        <AnilloPuntos valor={f.puntuacion} clase={f.clasificacion} tam={56} />
        <div className="rk-det-titulo">
          <h3>{f.id} <small>{f.activo.nombre}</small></h3>
          <p>{f.activo.grupo} · {claseTxt} · tendencia {t.tendencia} · {num(c.dias, 0)} velas diarias</p>
        </div>
        <span className="rk-insignia" data-c={f.clasificacion}>{f.clasificacion}</span>
        <Link className="rk-enlace-grafico" href={`/inversion/analizar?q=${encodeURIComponent(f.activo.q)}`}>Ver análisis completo →</Link>
      </header>

      <div className="rk-cifras" role="list">
        <div role="listitem"><span>Precio hoy</span><b className="num">{precioTxt(c.precio)}</b><small>{c.moneda ?? ""}</small></div>
        <div role="listitem" data-t="compra"><span>Zona de compra</span><b className="num">{entrada ? `${precioTxt(entrada.piso)} – ${precioTxt(entrada.techo)}` : "—"}</b><small>{entrada ? `ideal ${precioTxt(entrada.ideal)}` : "sin cálculo"}</small></div>
        <div role="listitem" data-t="stop"><span>Stop estimado</span><b className="num">{entrada ? precioTxt(entrada.stop) : "—"}</b><small>{entrada ? `pérdida ${pct(entrada.perdida, 1)}` : ""}</small></div>
        <div role="listitem" data-t="objetivo"><span>Objetivo 12 m</span><b className="num">{entrada ? precioTxt(entrada.objetivo) : "—"}</b><small>{entrada ? `ganancia ${pctSigno(entrada.ganancia, 0)}` : ""}</small></div>
        <div role="listitem"><span>Retorno esperado</span><b className="num" data-sube={f.retorno12 !== null ? f.retorno12 > 0 : undefined}>{pctSigno(f.retorno12, 0)}</b><small>prob. de pérdida {pct(f.probPerdida, 0)}</small></div>
        <div role="listitem"><span>Riesgo / beneficio</span><b className="num">{entrada ? `1 : ${num(entrada.rrIdeal, 1)}` : "—"}</b><small>{entrada ? `a precio actual: 1 : ${num(entrada.rrActual, 1)}` : ""}</small></div>
      </div>

      <div className="rk-pestanas" role="tablist" aria-label="Secciones del análisis">
        {pestanas.map((p, i) => (
          <button key={p.id} id={`rk-tab-${f.id}-${p.id}`} role="tab" type="button" aria-selected={tab === p.id} aria-controls={`rk-panel-${f.id}`} data-vacio={!p.ok} onClick={() => setTab(p.id)}>
            <i className="num">{i + 1}</i><span>{p.texto}</span>{!p.ok && <small>sin datos</small>}
          </button>
        ))}
      </div>

      <div id={`rk-panel-${f.id}`} className="rk-panel-tab" role="tabpanel" aria-labelledby={`rk-tab-${f.id}-${tab}`}>
        {tab === "compra" && (entrada ? <Compra e={entrada} moneda={c.moneda} /> : <Vacio titulo="Sin precio de compra" texto="Falta historial o la simulación no produjo resultado para este activo." />)}

        {tab === "factores" && (
          <div className="rk-dos">
            <div className="rk-col">
              <h5 className="rk-sub-tit">Puntaje por factor <small>{f.cobertura} de 5 con datos</small></h5>
              <ul className="rk-factores">
                {FACTORES.map((k) => (
                  <li key={k} data-off={f.factores[k] === null}>
                    <strong>{NOMBRE_FACTOR[k]}</strong>
                    <span className="rk-barra"><i style={{ width: `${f.factores[k] ?? 0}%` }} /></span>
                    <b className="num">{f.factores[k] === null ? "—" : num(f.factores[k], 0)}</b>
                    <small>{f.pesosUsados[k] > 0 ? `peso ${num(f.pesosUsados[k], 0)} %` : "sin datos"}</small>
                  </li>
                ))}
              </ul>
              <p className="rk-formula num">S = Σ wᵢ·xᵢ = {formulaS || "—"} = <b>{num(f.compuesta, 1)}</b></p>
              <p className="rk-nota">Puntuación final = posición de S entre las {claseTxt} analizadas: <b>{num(f.puntuacion, 0)}</b>.{c.sinFundamentos ? ` Sin Value/Growth/Quality: ${c.sinFundamentos}` : ""}</p>
              {f.notaClasificacion && <p className="rk-nota rk-alerta">{f.notaClasificacion}</p>}
            </div>
            <div className="rk-col">
              <h5 className="rk-sub-tit">Indicadores usados</h5>
              <div className="rk-metricas-rejilla">
                {FACTORES.filter((k) => f.detalle[k].some((x) => x.valor !== null)).map((k) => (
                  <div key={k} className="rk-metrica-grupo">
                    <h6>{NOMBRE_FACTOR[k]}</h6>
                    <ul className="rk-metricas">
                      {f.detalle[k].filter((x) => x.valor !== null).map((x) => <li key={x.id}><span>{x.nombre}</span><span className="num">{valorMetrica(x.valor, x.unidad)}</span><small className="num">p{num(x.pct, 0)}</small></li>)}
                    </ul>
                  </div>
                ))}
              </div>
              <p className="rk-nota">«p» es el percentil frente a las {claseTxt} analizadas: p90 = mejor que el 90 %.</p>
            </div>
          </div>
        )}

        {tab === "dcf" && (dcf && fu ? (
          <div className="rk-dos">
            <div className="rk-col">
              <div className="rk-datos rk-datos-2">
                <Dato k="Valor por acción" v={`US$ ${precioTxt(dcf.valorAccion)}`} />
                <Dato k="Brecha vs precio" v={pctSigno(dcf.upside, 0)} tono={dcf.upside > 0 ? "sube" : "baja"} sub={`margen de seguridad ${pctSigno(dcf.margenSeguridad, 0)}`} />
              </div>
              <p className="rk-formula num">V₀ = Σ FCFₜ ÷ (1+r)ᵗ + VT ÷ (1+r)ⁿ</p>
              <p className="rk-formula num">Brecha = (V − P) ÷ P = ({precioTxt(dcf.valorAccion)} − {precioTxt(c.precio)}) ÷ {precioTxt(c.precio)} = <b>{pctSigno(dcf.upside, 0)}</b></p>
              <p className="rk-nota">FCF base US$ {num(dcf.fcf, 0)} M · crecimiento {pct(dcf.g)} · tasa {pct(dcf.r)} · terminal {pct(dcf.gt)} · {num(dcf.acciones, 0)} M de acciones · cierre {fu.metricas.cierre ?? "—"} ({fu.origen}).</p>
              <dl className="rk-pares num">
                <div><dt>P/E</dt><dd>{veces(fu.metricas.pe)}</dd></div><div><dt>EV/EBITDA</dt><dd>{veces(fu.metricas.evEbitda)}</dd></div>
                <div><dt>P/B</dt><dd>{veces(fu.metricas.pb)}</dd></div><div><dt>FCF yield</dt><dd>{pct(fu.metricas.fcfYield)}</dd></div>
              </dl>
            </div>
            <div className="rk-col">
              <h5 className="rk-sub-tit">Sensibilidad <small>valor de {precioTxt(dcf.minimo)} a {precioTxt(dcf.maximo)}</small></h5>
              <div className="rk-tabla-scroll">
                <table className="rk-mini num">
                  <thead><tr><th>tasa \ crec.</th>{dcf.matriz.crecimientos.map((g) => <th key={g}>{pct(g)}</th>)}</tr></thead>
                  <tbody>{dcf.matriz.tasas.map((r, i) => <tr key={r}><th>{pct(r)}</th>{dcf.matriz.valores[i]!.map((v, j) => <td key={j} data-sube={v > c.precio}>{precioTxt(v)}</td>)}</tr>)}</tbody>
                </table>
              </div>
              <p className="rk-nota">El valor supera el precio actual en las celdas resaltadas. DCF no es fiable para bancos ni aseguradoras.</p>
            </div>
          </div>
        ) : <Vacio titulo="Sin valor intrínseco" texto={fu ? "El flujo de caja libre es negativo o faltan datos para el DCF." : c.sinFundamentos ?? "El DCF solo aplica a acciones con estados financieros."} />)}

        {tab === "retorno" && (sim ? (
          <div className="rk-dos">
            <div className="rk-col">
              <div className="rk-datos rk-datos-2"><Dato k="Retorno esperado" v={pctSigno(sim.retornoEsperado, 0)} tono={sim.retornoEsperado > 0 ? "sube" : "baja"} sub={`mediana ${pctSigno(sim.mediana, 0)}`} /><Dato k="Rango 90 %" v={`${pctSigno(sim.p5, 0)} a ${pctSigno(sim.p95, 0)}`} sub={`${num(sim.caminos, 0)} simulaciones`} /></div>
              <Histograma h={sim.histograma} />
              <table className="rk-mini num"><thead><tr><th>Escenario</th><th>Prob.</th><th>Retorno</th></tr></thead><tbody>{sim.escenarios.map((x) => <tr key={x.nombre}><th>{x.nombre}</th><td>{pct(x.prob, 0)}</td><td data-sube={x.retorno > 0}>{pctSigno(x.retorno)}</td></tr>)}</tbody></table>
              <p className="rk-formula num">E(R) = Σ Pᵢ·Rᵢ = {sim.escenarios.map((x) => `${num(x.prob, 2)}·(${num(x.retorno * 100, 0)})`).join(" + ")} = <b>{pctSigno(sim.retornoEsperado)}</b></p>
            </div>
            <div className="rk-col">
              <h5 className="rk-sub-tit">De dónde sale el retorno supuesto</h5>
              <ul className="rk-mu">
                {sim.componentesMu.map((p) => <li key={p.nombre}><span>{p.nombre}</span><b className="num">{pctSigno(p.valor)}</b><small>{p.nota}</small></li>)}
                <li className="rk-total"><span>μ supuesto · σ {pct(sim.sigma, 0)}</span><b className="num">{pctSigno(sim.mu)}</b></li>
              </ul>
              <h5 className="rk-sub-tit">Probabilidades a 12 meses</h5>
              <dl className="rk-pares num">
                <div><dt>Retorno positivo / duplicar</dt><dd>{pct(sim.probPositivo, 0)} / {pct(sim.probDuplicar, 0)}</dd></div>
                <div><dt>Perder ≥ 10 % / ≥ 30 % al final</dt><dd>{pct(sim.probPerder10, 0)} / {pct(sim.probPerder30, 0)}</dd></div>
                <div><dt>Tocar −20 % / −30 % / −50 %</dt><dd>{pct(sim.probCaida20, 0)} / {pct(sim.probCaida30, 0)} / {pct(sim.probCaida50, 0)}</dd></div>
                <div><dt>Superar {pct((SUPUESTOS_RANKING.tasaLibre + SUPUESTOS_RANKING.primaRiesgo) / 100, 0)} (S&amp;P esperado)</dt><dd>{pct(sim.probSuperaBench, 0)}</dd></div>
                <div><dt>VaR / CVaR 95 %</dt><dd>{pct(sim.var95, 0)} / {pct(sim.cvar95, 0)}</dd></div>
              </dl>
            </div>
          </div>
        ) : <Vacio titulo="Sin simulación" texto="Se necesita historial diario suficiente para simular el retorno a 12 meses." />)}

        {tab === "supera" && (hayLog && modelo?.logistico && t.xLog && z !== null ? (
          <div className="rk-dos">
            <div className="rk-col">
              <div className="rk-datos rk-datos-2"><Dato k="Probabilidad de superar al S&P 500" v={pct(f.probSupera, 0)} sub={`z = ${num(z, 2)}`} /><Dato k="AUC del modelo" v={num(modelo.validacion?.auc, 2)} sub="0,5 = azar" /></div>
              <p className="rk-formula num">P = 1 ÷ (1 + e<sup>−z</sup>), z = β₀ + Σ βᵢ·xᵢ</p>
              <p className="rk-nota">Entrenado con {num(modelo.validacion?.filas ?? 0, 0)} observaciones mensuales. La confiabilidad real está en «Modelo, supuestos y validación».</p>
            </div>
            <div className="rk-col">
              <h5 className="rk-sub-tit">Qué empuja la probabilidad</h5>
              <ul className="rk-metricas">{VARIABLES_LOGISTICA.map((v, i) => {
                const val = t.xLog![i]!, aporte = ((val - modelo.logistico!.medias[i]!) / modelo.logistico!.desvios[i]!) * modelo.logistico!.beta[i + 1]!;
                return <li key={v}><span>{v}</span><span className="num">{pct(val)}</span><small className="num" data-sube={aporte >= 0}>{aporte >= 0 ? "+" : ""}{num(aporte, 2)}</small></li>;
              })}</ul>
            </div>
          </div>
        ) : <Vacio titulo="Sin probabilidad" texto="Aún no hay modelo entrenado o falta historial (al menos 14 meses) para este activo." />)}

        {tab === "riesgo" && (
          <div className="rk-dos">
            <div className="rk-col">
              <h5 className="rk-sub-tit">Tendencia y momentum</h5>
              <dl className="rk-pares num">
                <div><dt>Retorno 12-1 / 6 m / 3 m</dt><dd>{pctSigno(t.mom12_1, 0)} / {pctSigno(t.mom6, 0)} / {pctSigno(t.mom3, 0)}</dd></div>
                <div><dt>Vs media 50 / 200 días</dt><dd>{pctSigno(t.dist50, 0)} / {pctSigno(t.dist200, 0)}</dd></div>
                <div><dt>RSI (14)</dt><dd>{num(t.rsi, 0)}</dd></div><div><dt>Tendencia</dt><dd>{t.tendencia}</dd></div>
              </dl>
            </div>
            <div className="rk-col">
              <h5 className="rk-sub-tit">Riesgo</h5>
              <dl className="rk-pares num">
                <div><dt>Volatilidad anual</dt><dd>{pct(t.vol, 0)}</dd></div><div><dt>Beta vs S&amp;P 500</dt><dd>{num(t.beta, 2)}</dd></div>
                <div><dt>Peor caída 3 años</dt><dd>{pct(t.maxDD3, 0)}</dd></div><div><dt>Sharpe / Sortino (1 año)</dt><dd>{num(t.sharpe1, 2)} / {num(t.sortino1, 2)}</dd></div>
              </dl>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
