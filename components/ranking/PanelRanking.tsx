"use client";

import { Fragment, useMemo, useState } from "react";
import { Icono } from "@/components/Iconos";
import { useAhora } from "@/components/inversion/useNoticias";
import { BarraEnlace } from "@/components/bolsa/BarraEnlace";
import { haceTiempo } from "@/lib/inversion/tiempo";
import { carteraSugerida, type FilaRanking, type Modelo } from "@/lib/ranking/puntuar";
import { AREAS_ACCION, CLASES } from "@/lib/ranking/universo";
import { ETIQUETA_CLASIFICACION, FACTORES, NOMBRE_FACTOR, PESOS_INICIALES, SUPUESTOS_RANKING, type Clase, type Clasificacion, type Factor } from "@/lib/ranking/tipos";
import { DetalleActivo } from "./DetalleActivo";
import { num, pct, pctSigno, precioTxt } from "./formato";
import { useDatosRanking, useFilas, useModelo } from "./usarRanking";

type Orden = "puntuacion" | "retorno" | "supera" | "perdida" | "margen";
const ORDENES: Array<{ id: Orden; texto: string }> = [
  { id: "puntuacion", texto: "Puntuación" },
  { id: "retorno", texto: "Retorno esperado 12 m" },
  { id: "supera", texto: "Prob. de superar al S&P 500" },
  { id: "perdida", texto: "Menor probabilidad de pérdida" },
  { id: "margen", texto: "Mayor margen de seguridad (DCF)" },
];
const CLAVE_ORDEN: Record<Orden, (f: FilaRanking) => number> = {
  puntuacion: (f) => f.puntuacion,
  retorno: (f) => f.retorno12 ?? -Infinity,
  supera: (f) => f.probSupera ?? -Infinity,
  perdida: (f) => (f.probPerdida === null ? -Infinity : -f.probPerdida),
  margen: (f) => f.crudo.fundamentos?.dcf?.margenSeguridad ?? -Infinity,
};
const ETIQUETA_CORTA: Record<Clasificacion, string> = { prioridad: "Prioridad", candidata: "Candidata", observacion: "Observación", descartar: "Descartar" };

function Insignia({ c }: { c: Clasificacion }) {
  return <span className="rk-insignia" data-c={c} title={ETIQUETA_CLASIFICACION[c]}>{ETIQUETA_CORTA[c]}</span>;
}

function Curva({ m }: { m: NonNullable<Modelo["backtest"]> }) {
  const W = 560, H = 150, pts = m.curva;
  const todos = pts.flatMap((p) => [p.cartera, p.bench, p.universo, 1]);
  const lo = Math.min(...todos), hi = Math.max(...todos);
  const x = (i: number) => (i / Math.max(1, pts.length - 1)) * (W - 8) + 4;
  const y = (v: number) => H - 6 - ((v - lo) / (hi - lo || 1)) * (H - 12);
  const linea = (k: "cartera" | "bench" | "universo") => pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="rk-curva" role="img" aria-label="Valor de 1 dólar invertido: cartera del modelo, S&P 500 y promedio del universo">
      <path d={linea("universo")} data-k="universo" /><path d={linea("bench")} data-k="bench" /><path d={linea("cartera")} data-k="cartera" />
    </svg>
  );
}

function PanelModelo({ modelo, pesos, setPesos }: { modelo: Modelo | null; pesos: Record<Factor, number>; setPesos: (p: Record<Factor, number>) => void }) {
  const v = modelo?.validacion, b = modelo?.backtest;
  const S = SUPUESTOS_RANKING;
  return (
    <details className="rk-panel">
      <summary><Icono nombre="balanza" tam={18} /> Modelo, supuestos y validación</summary>
      <div className="rk-panel-cuerpo">
        <section>
          <h4>Ponderaciones de los factores</h4>
          <div className="rk-pesos">
            {FACTORES.map((k) => (
              <label key={k}><span>{NOMBRE_FACTOR[k]}</span>
                <input type="range" min={0} max={50} step={5} value={pesos[k]} onChange={(e) => setPesos({ ...pesos, [k]: Number(e.target.value) })} />
                <b className="num">{pesos[k]} %</b></label>
            ))}
          </div>
          <button type="button" className="rk-btn" onClick={() => setPesos(PESOS_INICIALES)}>Volver a 20 / 25 / 25 / 15 / 15</button>
        </section>
        <section>
          <h4>Supuestos</h4>
          <p className="rk-nota">Tasa libre {S.tasaLibre} % · prima de riesgo {S.primaRiesgo} % · retorno exigido del DCF {S.retornoExigido} % · crecimiento terminal {S.crecimientoTerminal} % · impuesto {S.impuesto} % · {Math.round(S.cierreBrecha * 100)} % de la brecha DCF se cierra en 12 meses · prima máxima de momentum ±{S.primaMomentum} % y de calidad ±{S.primaCalidad} %. Están en <code>lib/ranking/tipos.ts</code>.</p>
        </section>
        <section>
          <h4>¿Qué tan confiable es la probabilidad de superar al S&amp;P 500?</h4>
          {v ? (
            <>
              <p className="rk-nota">Probado «caminando hacia adelante»: en cada mes pasado el modelo solo usó lo que se sabía entonces y luego se comparó con lo que pasó ({num(v.filas, 0)} observaciones, {v.activos} activos, {v.mesesFuera} meses fuera de muestra).</p>
              <dl className="rk-pares num">
                <div><dt>AUC (0,5 = azar, 1 = perfecto)</dt><dd>{num(v.auc, 3)}</dd></div>
                <div><dt>Error Brier (menor es mejor)</dt><dd>{num(v.brier, 3)} vs {num(v.brierBase, 3)} sin modelo</dd></div>
                <div><dt>Frecuencia real de superar al S&amp;P</dt><dd>{pct(v.tasaBase, 0)}</dd></div>
              </dl>
              <table className="rk-mini num">
                <thead><tr><th>Grupo (de menor a mayor prob.)</th><th>Predicho</th><th>Ocurrió</th><th>n</th></tr></thead>
                <tbody>{v.calibracion.map((c, i) => <tr key={i}><th>{i + 1}</th><td>{pct(c.predicha, 0)}</td><td>{pct(c.real, 0)}</td><td>{num(c.n, 0)}</td></tr>)}</tbody>
              </table>
              <p className="rk-nota">Si «Predicho» y «Ocurrió» se parecen, la probabilidad está bien calibrada. Con AUC cercano a 0,5 la probabilidad casi no aporta y conviene darle poco peso.</p>
            </>
          ) : <p className="rk-nota">Aún no hay suficientes datos para validar (se calcula cuando llegan los activos).</p>}
        </section>
        <section>
          <h4>Backtest: las {b?.n ?? 10} mejores según el modelo, rearmadas cada mes</h4>
          {b ? (
            <>
              <Curva m={b} />
              <p className="rk-leyenda"><span data-k="cartera">Cartera del modelo</span><span data-k="bench">S&amp;P 500</span><span data-k="universo">Promedio del universo</span></p>
              <dl className="rk-pares num">
                <div><dt>Retorno anual compuesto (CAGR)</dt><dd>{pct(b.cagr)} vs S&amp;P {pct(b.cagrBench)}</dd></div>
                <div><dt>Sharpe</dt><dd>{num(b.sharpe, 2)} vs S&amp;P {num(b.sharpeBench, 2)}</dd></div>
                <div><dt>Peor caída</dt><dd>{pct(b.maxDD, 0)} vs S&amp;P {pct(b.maxDDBench, 0)}</dd></div>
                <div><dt>Meses que superó al S&amp;P</dt><dd>{pct(b.tasaAcierto, 0)} de {b.meses}</dd></div>
                <div><dt>Alfa anual</dt><dd>{pctSigno(b.alfa)}</dd></div>
                <div><dt>Rotación mensual</dt><dd>{pct(b.rotacion, 0)} (costo {pct(b.costoMensual, 2)} por operación)</dd></div>
              </dl>
              <p className="rk-nota rk-alerta">Este backtest está inflado: el universo son los activos que existen HOY (sesgo de sobreviviente: no incluye empresas que quebraron o salieron), los costos son estimados y los datos fundamentales históricos no están disponibles, por eso el modelo del backtest usa solo variables de precio. Úsalo para comparar versiones del modelo entre sí, no como promesa de rentabilidad.</p>
            </>
          ) : <p className="rk-nota">El backtest aparece cuando hay al menos 12 meses fuera de muestra con suficientes activos.</p>}
        </section>
      </div>
    </details>
  );
}

function PanelCartera({ filas }: { filas: FilaRanking[] }) {
  const [n, setN] = useState(10);
  const [tope, setTope] = useState(20);
  const [auto, setAuto] = useState(true);
  const [obj, setObj] = useState(12);
  const cart = useMemo(() => carteraSugerida(filas, n, tope / 100, auto ? null : obj), [filas, n, tope, auto, obj]);
  return (
    <details className="rk-panel">
      <summary><Icono nombre="objetivo" tam={18} /> Cartera sugerida (optimización de Markowitz)</summary>
      <div className="rk-panel-cuerpo">
        <p className="rk-nota">Toma las mejores posiciones de la lista que estás viendo y calcula cuánto asignar a cada una para tener la menor volatilidad posible con un retorno objetivo: mín wᵀΣw sujeto a wᵀμ ≥ R, solo compras. Usa 5 años de retornos mensuales (covarianzas suavizadas) y el retorno esperado de la simulación.</p>
        <div className="rk-controles">
          <label>Posiciones: <b>{n}</b><input type="range" min={4} max={20} value={n} onChange={(e) => setN(Number(e.target.value))} /></label>
          <label>Máximo por posición: <b>{tope} %</b><input type="range" min={10} max={50} step={5} value={tope} onChange={(e) => setTope(Number(e.target.value))} /></label>
          <label><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> Objetivo automático (90 % del retorno promedio)</label>
          {!auto && <label>Retorno objetivo: <b>{obj} %</b><input type="range" min={0} max={40} value={obj} onChange={(e) => setObj(Number(e.target.value))} /></label>}
        </div>
        {cart ? (
          <>
            <dl className="rk-pares num">
              <div><dt>Retorno esperado de la cartera</dt><dd>{pctSigno(cart.retorno)}</dd></div>
              <div><dt>Volatilidad anual</dt><dd>{pct(cart.volatilidad)}</dd></div>
              <div><dt>Sharpe esperado</dt><dd>{num(cart.sharpe, 2)}</dd></div>
              <div><dt>Objetivo</dt><dd>{pct(cart.objetivo)} {cart.objetivoAlcanzado ? "· alcanzado" : "· no alcanzable con ese tope"}</dd></div>
            </dl>
            <table className="rk-mini num">
              <thead><tr><th>Activo</th><th>Peso</th><th>Retorno esperado</th></tr></thead>
              <tbody>{cart.posiciones.filter((p) => p.peso > 0.005).map((p) => <tr key={p.id}><th>{p.id} <small>{p.nombre}</small></th><td>{pct(p.peso, 1)}</td><td>{pctSigno(p.retorno)}</td></tr>)}</tbody>
            </table>
            <p className="rk-nota">Basada en {cart.mesesComunes} meses comunes de historia. Mezclar clases distintas (cripto, divisas, acciones) usa el mismo método, pero las correlaciones cambian en crisis.</p>
          </>
        ) : <p className="rk-nota">Se necesitan al menos 3 activos con 24 meses de historia comunes en la lista actual.</p>}
      </div>
    </details>
  );
}

export function PanelRanking() {
  const [auto, setAuto] = useState(true);
  const datos = useDatosRanking(auto);
  const [pesos, setPesos] = useState<Record<Factor, number>>(PESOS_INICIALES);
  const modelo = useModelo(datos.crudos, datos.cargando);
  const todas = useFilas(datos.crudos, pesos, modelo);
  const ahora = useAhora();

  const [clase, setClase] = useState<Clase | "todas">("todas");
  const [area, setArea] = useState("todas");
  const [orden, setOrden] = useState<Orden>("puntuacion");
  const [busca, setBusca] = useState("");
  const [minCob, setMinCob] = useState(false);
  const [soloBuenas, setSoloBuenas] = useState(false);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [limite, setLimite] = useState(40);

  const visibles = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return todas
      .filter((f) => (clase === "todas" || f.activo.clase === clase)
        && (area === "todas" || (f.activo.clase === "accion" && f.activo.grupo === area))
        && (!q || f.id.toLowerCase().includes(q) || f.activo.nombre.toLowerCase().includes(q))
        && (!minCob || f.cobertura >= 3)
        && (!soloBuenas || f.clasificacion === "prioridad" || f.clasificacion === "candidata"))
      .sort((a, b) => CLAVE_ORDEN[orden](b) - CLAVE_ORDEN[orden](a) || b.puntuacion - a.puntuacion);
  }, [todas, clase, area, busca, minCob, soloBuenas, orden]);

  const cuentas = useMemo(() => { const m = new Map<string, number>(); for (const f of todas) m.set(f.activo.clase, (m.get(f.activo.clase) ?? 0) + 1); return m; }, [todas]);
  const avance = datos.total ? Math.min(100, Math.round((datos.cargando ? datos.listos + datos.fallos.length : datos.total) / datos.total * 100)) : 0;
  const nPrioridad = todas.filter((f) => f.clasificacion === "prioridad").length, nCandidata = todas.filter((f) => f.clasificacion === "candidata").length;

  return (
    <div className="rk">
      <header className="rk-tope">
        <div>
          <p className="ana-kicker">Análisis de mercado · motor cuantitativo</p>
          <h1>Explorador de activos</h1>
          <p className="rk-sub">Puntúa de 0 a 100 todo lo que se puede comprar —acciones, ETF, materias primas, divisas y cripto— con factores (Value, Growth, Quality, Momentum, Risk), DCF, regresión logística y simulación Monte Carlo a 12 meses. Es una herramienta de selección: ordena dónde mirar primero, no garantiza nada.</p>
        </div>
        <div className="rk-estado" aria-live="polite">
          <button type="button" className="rk-btn" onClick={datos.refrescar} disabled={datos.cargando}><Icono nombre="actualizar" tam={16} /> {datos.cargando ? "Actualizando…" : "Actualizar ahora"}</button>
          <label className="rk-auto"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> Cada 15 min</label>
          <small>{datos.actualizado ? `Actualizado ${haceTiempo(datos.actualizado, ahora)}` : "Cargando datos del mercado…"} · {datos.listos}/{datos.total} activos{datos.fallos.length ? ` · ${datos.fallos.length} sin datos` : ""}</small>
          {datos.cargando && <div className="rk-progreso" role="progressbar" aria-valuenow={avance} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${avance}%` }} /></div>}
        </div>
      </header>

      {datos.errorGeneral && <p className="rk-aviso" role="alert">{datos.errorGeneral}</p>}

      <section className="rk-busqueda" aria-labelledby="rk-busqueda-titulo">
        <div>
          <h2 id="rk-busqueda-titulo">Busca un activo y abre su análisis completo</h2>
          <p>Busca por nombre o símbolo: acciones, divisas, ETF, materias primas y criptomonedas.</p>
        </div>
        <BarraEnlace />
      </section>

      <div className="rk-resumen">
        <div><b className="num">{nPrioridad}</b><span>en prioridad de investigación (≥ 90)</span></div>
        <div><b className="num">{nCandidata}</b><span>candidatas a compra (80–89)</span></div>
        <div><b className="num">{modelo?.validacion ? num(modelo.validacion.auc, 2) : "—"}</b><span>AUC del modelo estadístico (0,5 = azar)</span></div>
        <div><b className="num">{modelo?.backtest ? pctSigno(modelo.backtest.alfa, 0) : "—"}</b><span>alfa anual del backtest (con sesgo de sobreviviente)</span></div>
      </div>

      <div className="rk-filtros">
        <div className="rk-clases" role="tablist" aria-label="Clase de activo">
          <button role="tab" aria-selected={clase === "todas"} onClick={() => { setClase("todas"); setArea("todas"); }}>Todos <small>{todas.length}</small></button>
          {CLASES.map((c) => <button key={c.id} role="tab" aria-selected={clase === c.id} onClick={() => { setClase(c.id); setArea("todas"); }}>{c.texto} <small>{cuentas.get(c.id) ?? 0}</small></button>)}
        </div>
        <div className="rk-controles">
          <input type="search" placeholder="Filtrar los activos de esta lista" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Filtrar activos del ranking" />
          <label>Sector / grupo <select value={area} onChange={(e) => { setArea(e.target.value); if (e.target.value !== "todas") setClase("accion"); }}><option value="todas">Todas las áreas</option>{AREAS_ACCION.map((a) => <option key={a} value={a}>{a === "Acciones" ? "Sin sector especificado" : a}</option>)}</select></label>
          <label>Ordenar por <select value={orden} onChange={(e) => setOrden(e.target.value as Orden)}>{ORDENES.map((o) => <option key={o.id} value={o.id}>{o.texto}</option>)}</select></label>
          <label><input type="checkbox" checked={soloBuenas} onChange={(e) => setSoloBuenas(e.target.checked)} /> Solo prioridad y candidatas</label>
          <label><input type="checkbox" checked={minCob} onChange={(e) => setMinCob(e.target.checked)} /> Solo con ≥ 3 factores con datos</label>
        </div>
      </div>

      <div className="rk-tabla-scroll">
        <table className="rk-tabla">
          <thead>
            <tr><th>#</th><th>Activo</th><th>Puntuación</th><th>Clasificación</th><th>Retorno esperado 12 m</th><th className="rk-opc">Prob. superar S&amp;P</th><th className="rk-opc">Prob. pérdida</th><th className="rk-opc">Prob. caer 30 %</th><th className="rk-opc">Valor intrínseco</th><th className="rk-opc">Factores V·G·Q·M·R</th><th /></tr>
          </thead>
          <tbody>
            {visibles.slice(0, limite).map((f, i) => {
              const dcf = f.crudo.fundamentos?.dcf, abierto = abierta === f.id, sim = f.crudo.sim;
              return (
                <Fragment key={f.id}>
                  <tr className="rk-fila" data-abierto={abierto} onClick={() => setAbierta(abierto ? null : f.id)}>
                    <td className="num">{i + 1}</td>
                    <th scope="row"><b>{f.id}</b><small>{f.activo.nombre} · {f.activo.grupo}</small></th>
                    <td><span className="rk-puntos"><b className="num">{num(f.puntuacion, 0)}</b><span className="rk-barra"><i style={{ width: `${f.puntuacion}%` }} /></span></span></td>
                    <td><Insignia c={f.clasificacion} />{f.cobertura < 3 && <small className="rk-parcial" title="Solo se pudo puntuar con precio (sin estados financieros)"> datos parciales</small>}</td>
                    <td className="num" data-sube={f.retorno12 !== null ? f.retorno12 > 0 : undefined}>{pctSigno(f.retorno12, 0)}</td>
                    <td className="num rk-opc">{pct(f.probSupera, 0)}</td>
                    <td className="num rk-opc">{pct(f.probPerdida, 0)}</td>
                    <td className="num rk-opc">{pct(sim?.probCaida30 ?? null, 0)}</td>
                    <td className="num rk-opc">{dcf ? <>US$ {precioTxt(dcf.valorAccion)} <small data-sube={dcf.upside > 0}>{pctSigno(dcf.upside, 0)}</small></> : "—"}</td>
                    <td className="rk-opc"><span className="rk-mini-factores">{FACTORES.map((k) => <i key={k} title={`${NOMBRE_FACTOR[k]}: ${f.factores[k] === null ? "sin datos" : num(f.factores[k], 0)}`} style={{ height: `${Math.max(8, f.factores[k] ?? 8)}%` }} data-off={f.factores[k] === null} />)}</span></td>
                    <td><button type="button" className="rk-abrir" aria-expanded={abierto} aria-label={`Detalle de ${f.id}`} onClick={(e) => { e.stopPropagation(); setAbierta(abierto ? null : f.id); }}>{abierto ? "−" : "+"}</button></td>
                  </tr>
                  {abierto && <tr className="rk-fila-detalle"><td colSpan={11}><DetalleActivo f={f} modelo={modelo} /></td></tr>}
                </Fragment>
              );
            })}
            {!visibles.length && <tr><td colSpan={11} className="rk-vacio">{datos.cargando ? "Analizando el mercado… los primeros resultados aparecen en segundos." : "Nada coincide con los filtros."}</td></tr>}
          </tbody>
        </table>
      </div>
      {visibles.length > limite && <button type="button" className="rk-btn rk-mas" onClick={() => setLimite(limite + 40)}>Mostrar más ({visibles.length - limite} restantes)</button>}

      <PanelCartera filas={visibles} />
      <PanelModelo modelo={modelo} pesos={pesos} setPesos={setPesos} />

      {datos.fallos.length > 0 && (
        <details className="rk-panel">
          <summary>{datos.fallos.length} activos sin datos</summary>
          <ul className="rk-fallos">{datos.fallos.map((x) => <li key={x.id}><b>{x.id}</b> {x.error}</li>)}</ul>
        </details>
      )}
    </div>
  );
}
