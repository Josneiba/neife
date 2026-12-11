import type { LecturaCorto, LecturaLargo } from "@/lib/bolsa/lectura";

const num = (x: number, d = 2) => x.toLocaleString("es-CL", { maximumFractionDigits: d });
const f = (x: number | null, suf = " %") => (x === null ? "sin dato" : `${num(x, 1)}${suf}`);
const SESGO_ES = { bull: "alcista", bear: "bajista", range: "lateral" } as const;

export function MovimientoVelas({ corto, largo, claridad, datosDemo = false, dividendoVista, accionDividendo }: {
  corto?: LecturaCorto;
  largo?: LecturaLargo;
  claridad: "alta" | "media" | "baja";
  datosDemo?: boolean;
  dividendoVista?: boolean;
  accionDividendo?: { q: string; h: string; valor: string };
}) {
  if (corto) {
    const e = corto.escenario;
    const vela = corto.ultima.c > corto.ultima.o ? "al alza" : corto.ultima.c < corto.ultima.o ? "a la baja" : "sin cambio";
    const escenario = e.estado === "confirmado"
      ? `confirmado hacia el lado ${e.direccion}`
      : e.estado === "en_formacion"
        ? `en formación hacia el lado ${e.direccion}`
        : "sin confirmar";
    const fecha = new Date(corto.ultima.t).toISOString().slice(0, 10);

    return (
      <section className="movimiento-velas" aria-label="Movimiento de velas">
        <h3>Movimiento de velas</h3>
        <p className="movimiento-resumen">
          {datosDemo ? "Demostración: " : "La última vela cerró "}
          {datosDemo ? "la serie ficticia se mueve" : vela}. El escenario está {escenario}.
        </p>
        {e.estado === "confirmado" ? (
          <dl className="movimiento-niveles" aria-label="Niveles clave del escenario">
            {e.zonaInteres !== null ? <div><dt>Zona de interés</dt><dd>{num(e.zonaInteres, 4)}</dd></div> : null}
            {e.invalidacion !== null ? <div><dt>Invalidación</dt><dd>{num(e.invalidacion, 4)}</dd></div> : null}
            {e.referencias.slice(0, 2).map((referencia, i) => (
              <div key={`${referencia.origen}-${referencia.precio}-${i}`}>
                <dt>Referencia {i + 1}</dt>
                <dd>{num(referencia.precio, 4)}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        <dl className="movimiento-datos">
          <div><dt>Sesgo superior · medio · local</dt><dd>{SESGO_ES[corto.sesgoSuperior]} · {SESGO_ES[corto.sesgoMedio]} · {SESGO_ES[corto.sesgoLocal]}</dd></div>
          <div><dt>Claridad de la evidencia</dt><dd>{claridad} · no es una probabilidad</dd></div>
        </dl>
        <details className="movimiento-detalle">
          <summary>Ver fundamento del análisis</summary>
          <div className="movimiento-fundamento">
            <p>{datosDemo ? "Estas velas son sintéticas y no representan un mercado real. " : "El motor usa velas cerradas. "}La lectura describe los datos observados; no calcula la probabilidad del siguiente movimiento.</p>
            <p>Última vela ({fecha}): apertura {num(corto.ultima.o, 4)}, máximo {num(corto.ultima.h, 4)}, mínimo {num(corto.ultima.l, 4)}, cierre {num(corto.ultima.c, 4)}. ATR: {num(corto.atr, 4)} ({num(corto.atrPct, 2)} % del precio).</p>
            <h4>Condiciones del escenario</h4>
            {e.condiciones.length ? (
              <ul className="movimiento-fundamento-lista">
                {e.condiciones.map((c) => <li key={c.nombre}>{c.cumplida ? "Cumplida" : "Pendiente"}: {c.nombre} — {c.detalle}</li>)}
              </ul>
            ) : <p>No hay condiciones que formen un escenario en este cierre.</p>}
            <h4>Estructura reciente</h4>
            {corto.eventos.length ? (
              <ul className="movimiento-fundamento-lista">
                {corto.eventos.slice(-3).map((x) => <li key={`${x.tipo}-${x.t}`}>{x.tipo} {x.direccion} en {num(x.nivel, 4)}, hace {x.hace} velas.</li>)}
              </ul>
            ) : <p>No se detectaron rupturas estructurales recientes.</p>}
            {corto.barridos.length ? (
              <>
                <h4>Barridos de liquidez</h4>
                <ul className="movimiento-fundamento-lista">
                  {corto.barridos.slice(-3).map((x, i) => <li key={`${x.t}-${x.origen}-${i}`}>{x.direccion} en {x.origen}, nivel {num(x.nivel, 4)}, hace {x.hace} velas.</li>)}
                </ul>
              </>
            ) : null}
            {corto.zonas.length ? (
              <>
                <h4>Zonas cercanas</h4>
                <ul className="movimiento-fundamento-lista">
                  {corto.zonas.map((x, i) => <li key={`${x.tipo}-${x.direccion}-${x.abajo}-${i}`}>{x.tipo} {x.direccion}: {num(x.abajo, 4)}–{num(x.arriba, 4)}, a {num(x.distanciaAtr, 2)} ATR.</li>)}
                </ul>
              </>
            ) : null}
            <h4>Registro histórico de las reglas</h4>
            {datosDemo ? <p>No se muestran estadísticas del backtest porque esta serie es ficticia.</p> : corto.respaldo.casos ? (
              <>
                <p>El backtest registró {corto.respaldo.ganados} casos positivos de {corto.respaldo.casos} ({num(corto.respaldo.tasaGanados, 1)} %); resultado medio {num(corto.respaldo.expectativaR)} R por caso.</p>
                {corto.respaldo.fuera ? <p>Validación sobre el tramo final: {corto.respaldo.fuera.casos} casos, {num(corto.respaldo.fuera.expectativaR)} R de resultado medio.</p> : null}
                {!corto.respaldo.muestraSuficiente ? <p>Muestra pequeña: hay menos de 30 casos.</p> : null}
                <p>{corto.respaldo.supuestos} El porcentaje histórico no es una probabilidad futura ni garantiza resultados.</p>
              </>
            ) : <p>Las reglas no produjeron casos en este historial.</p>}
          </div>
        </details>
      </section>
    );
  }

  if (!largo) return null;

  return (
    <section className="movimiento-velas" aria-label="Movimiento de velas a largo plazo">
      <h3>Movimiento de velas</h3>
      <p className="movimiento-resumen">
        {datosDemo ? "Demostración: estas velas son sintéticas y no representan un mercado real." : `En los últimos 12 meses el retorno de precio fue ${f(largo.ret.m12)}; frente a la media de 200 días: ${f(largo.vsSma200Pct)}.`}
      </p>
      <dl className="movimiento-datos">
        <div><dt>Sesgo semanal</dt><dd>{largo.semanal ? SESGO_ES[largo.semanal.sesgo] : "sin dato"}</dd></div>
        <div><dt>Claridad de la evidencia</dt><dd>{claridad} · no es una probabilidad</dd></div>
      </dl>
      <details className="movimiento-detalle">
        <summary>Ver fundamento y métricas históricas</summary>
        <div className="movimiento-fundamento">
          <p>Estas métricas describen el historial disponible; no predicen el siguiente movimiento.</p>
          <dl className="movimiento-datos">
            <div><dt>Historia cargada</dt><dd>{num(largo.anios, 1)} años ({largo.n.toLocaleString("es-CL")} velas)</dd></div>
            <div><dt>Retorno de precio 3 / 6 / 12 meses</dt><dd>{f(largo.ret.m3)} · {f(largo.ret.m6)} · {f(largo.ret.m12)}</dd></div>
            <div><dt>Volatilidad anual</dt><dd>{f(largo.volAnualPct)}</dd></div>
            <div><dt>Mayor caída histórica</dt><dd>{f(largo.caidaMaxPct)}</dd></div>
            <div><dt>Caída desde el máximo de 52 semanas</dt><dd>{f(largo.desdeMax52Pct)}</dd></div>
            <div><dt>Ventanas de 12 meses con ganancia</dt><dd>{largo.ventanas12m ? `${num(largo.ventanas12m.positivasFrac * 100, 0)} %` : "sin dato"}</dd></div>
            {largo.ventanas12m ? <div><dt>Peor / mejor ventana de 12 meses</dt><dd>{f(largo.ventanas12m.peorPct)} · {f(largo.ventanas12m.mejorPct)}</dd></div> : null}
            {largo.dividendo ? <div><dt>Dividendo que ingresaste</dt><dd>{num(largo.dividendo.rendimientoPct, 2)} % al año</dd></div> : null}
          </dl>
          {dividendoVista && accionDividendo ? (
            <form method="get" action="/inversion/analizar" className="ana-mini">
              <input type="hidden" name="q" value={accionDividendo.q} />
              <input type="hidden" name="h" value={accionDividendo.h} />
              <label>Dividendo anual por unidad
                <input name="d" inputMode="decimal" defaultValue={accionDividendo.valor} placeholder="p. ej. 0,96" />
              </label>
              <button type="submit" className="ana-boton ana-boton-chico">Calcular</button>
            </form>
          ) : null}
        </div>
      </details>
    </section>
  );
}
