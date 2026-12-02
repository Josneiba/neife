"use client";

import { useMemo, useState } from "react";
import { leerDayTrading, tamanoPosicion, type CondicionDia, type EstadoRevision, type LecturaDia } from "@/lib/bolsa/daytrading";
import type { Mercado } from "@/lib/bolsa/tipos";
import type { DatosDia } from "@/components/bolsa/useDayTrading";

const n = (x: number, d = 2) => x.toLocaleString("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d });
const dec = (p: number) => (p < 1 ? 5 : p < 10 ? 4 : 2);
const hora = (t: number) => new Date(t).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const MARCA: Record<EstadoRevision, string> = { ok: "✓", atencion: "~", alerta: "!", no_evaluado: "?" };
const TONO: Record<CondicionDia, "ok" | "mx" | "no" | "cl"> = { favorables: "ok", mixtas: "mx", dificiles: "no", cerrado: "cl", sin_datos: "cl" };
const SEGMENTOS: Record<CondicionDia, number> = { dificiles: 1, mixtas: 2, favorables: 3, cerrado: 0, sin_datos: 0 };

/** Pestaña «Day trading»: estado actual del activo en velas de 5 minutos, ocho revisiones, escenario de ejemplo y calculadora de riesgo. */
export function PanelDayTrading({ datos, cargando, error, pausa, setPausa, cuenta, analizarAhora, mercado, simbolo, lectura, instante }: {
  datos: DatosDia | null; cargando: boolean; error: string | null; pausa: boolean; setPausa: (v: boolean) => void; cuenta: number;
  analizarAhora: () => Promise<void>; mercado: Mercado; simbolo: string; lectura: LecturaDia | null; instante: number;
}) {
  const [capital, setCapital] = useState("5000");
  const [riesgo, setRiesgo] = useState("1");
  const [analizando, setAnalizando] = useState(false);
  const [marca, setMarca] = useState<number | null>(null);
  const esc = lectura?.escenario ?? null;
  const calc = useMemo(
    () => (esc ? tamanoPosicion(Number(capital.replace(",", ".")), Number(riesgo.replace(",", ".")), esc.entrada, esc.invalida) : null),
    [esc, capital, riesgo],
  );

  const analizar = async () => {
    setAnalizando(true);
    try {
      await analizarAhora();
      setMarca(Date.now());
    } finally {
      setAnalizando(false);
    }
  };
  const d = lectura ? dec(lectura.precio) : 2;
  const tono = lectura ? TONO[lectura.condicion] : "cl";

  return (
    <div className="dt">
      <div className="dt-estado">
        {lectura?.vivo.enVivo ? <span className="dt-vivo"><i aria-hidden="true" />En vivo</span> : lectura ? <span className="dt-vivo dt-vivo-off">Cerrado</span> : null}
        <span>Velas de 5 min{datos ? ` · última cerró ${hora(datos.velas[datos.velas.length - 1]!.t + datos.tfMs)}` : ""}</span>
        {datos && !pausa ? <span>actualiza en <b className="num">{cuenta}</b> s</span> : null}
        {pausa ? <span>actualización en pausa</span> : null}
      </div>

      <div className="dt-acciones">
        <button type="button" className="btn-sb" onClick={() => void analizar()} disabled={analizando || cargando}>
          {analizando || (cargando && !datos) ? "Analizando…" : marca ? "Analizar de nuevo" : "Analizar estado actual"}
        </button>
        <button type="button" className="btn-sb btn-sb-sec" aria-pressed={pausa} onClick={() => setPausa(!pausa)}>{pausa ? "Reanudar" : "Pausar"}</button>
      </div>

      {error && !datos ? <p className="dt-error" role="status">{error}</p> : null}
      {error && datos ? <p className="dt-error" role="status">No se pudo actualizar ({error}). Se muestra la última lectura.</p> : null}
      {!datos && !error ? <p className="emp-estado" role="status">Cargando velas de 5 minutos de {simbolo}…</p> : null}

      {lectura ? (
        <>
          <section className="dt-cond" data-tono={tono} aria-live="polite" aria-label="Condiciones del momento">
            <div className="dt-cond-t">
              <h3>{lectura.titulo}</h3>
              {lectura.maximo ? <span className="chip-sb" data-tono={tono}>Puntaje {n(lectura.puntaje, lectura.puntaje % 1 ? 1 : 0)} de {lectura.maximo}</span> : null}
            </div>
            <div className="dt-medidor" aria-hidden="true">{[1, 2, 3].map((i) => <i key={i} data-on={i <= SEGMENTOS[lectura.condicion]} data-tono={tono} />)}</div>
            <div className="dt-medidor-l" aria-hidden="true"><span>Difíciles</span><span>Mixtas</span><span>Favorables</span></div>
            <p>{lectura.resumen}</p>
            <p className="dt-meta">Riesgo del momento: <b data-riesgo={lectura.riesgo}>{lectura.riesgo}</b>{marca ? <> · analizado {hora(marca)}</> : <> · lectura de {hora(instante)}</>}</p>
          </section>

          <section aria-label="Qué mira el motor">
            <h3 className="mot-tit">Qué mira el motor <small>{lectura.revisiones.length} revisiones</small></h3>
            <ul className="dt-lista">
              {lectura.revisiones.map((r) => (
                <li key={r.id} data-estado={r.estado}>
                  <span className="dt-marca" aria-hidden="true">{MARCA[r.estado]}</span>
                  <span><b>{r.titulo}</b><small>{r.detalle}</small></span>
                  <b className="num dt-valor">{r.valor}</b>
                </li>
              ))}
            </ul>
          </section>

          <section aria-label="Niveles del día">
            <h3 className="mot-tit">Niveles del día</h3>
            <dl className="dt-niveles">
              {([["VWAP", lectura.niveles.vwap], ["Apertura", lectura.niveles.aperturaDia], ["Máx. día", lectura.niveles.maxDia], ["Mín. día", lectura.niveles.minDia], ["Máx. previo", lectura.niveles.maxPrevio], ["Mín. previo", lectura.niveles.minPrevio]] as const)
                .filter(([, v]) => v !== null).map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="num">{n(v as number, d)}</dd></div>)}
            </dl>
          </section>

          <section aria-label="Escenario de ejemplo">
            <h3 className="mot-tit">Escenario de ejemplo <small>para medir riesgo</small></h3>
            {esc ? (
              <>
                <dl className="dt-plan">
                  <div><dt>Referencia</dt><dd className="num">{n(esc.entrada, d)}</dd></div>
                  <div><dt>Invalida en</dt><dd className="num dn">{n(esc.invalida, d)}</dd></div>
                  <div><dt>Objetivo 2 R</dt><dd className="num up">{n(esc.objetivo, d)}</dd></div>
                </dl>
                <p className="dt-nota">Sesgo {esc.lado}. Riesgo por unidad: {n(esc.riesgoPct, 2)} % del precio ({n(esc.riesgoAtr, 1)} ATR). {esc.nota}</p>
              </>
            ) : <p className="dt-nota">Sin sesgo claro o mercado cerrado: el motor no arma un escenario. Esperar también es una decisión válida.</p>}
          </section>

          {esc ? (
            <section aria-label="Calculadora de riesgo">
              <h3 className="mot-tit">Calculadora de riesgo</h3>
              <div className="dt-calc">
                <label htmlFor="dt-cap">Capital<input id="dt-cap" inputMode="decimal" value={capital} onChange={(e) => setCapital(e.target.value)} /></label>
                <label htmlFor="dt-rie">Riesgo (%)<input id="dt-rie" inputMode="decimal" value={riesgo} onChange={(e) => setRiesgo(e.target.value)} /></label>
              </div>
              {calc ? (
                <p className="dt-nota">Pérdida máxima si se invalida: <b className="num">{n(calc.perdidaMax, 2)}</b>. Tamaño: <b className="num">{n(calc.unidades, calc.unidades < 10 ? 4 : 2)} unidades</b> (valen <span className="num">{n(calc.valor, 0)}</span>{calc.apalancamiento > 1 ? <>, {n(calc.apalancamiento, 1)}× tu capital: requeriría apalancamiento</> : null}).</p>
              ) : <p className="dt-nota">Escribe un capital y un riesgo mayores que cero.</p>}
            </section>
          ) : null}

          <section aria-label="Últimas velas">
            <h3 className="mot-tit">Últimas velas de 5 min</h3>
            <ol className="dt-velas">
              {lectura.ultimas.map((u) => <li key={u.t} data-dir={u.dir}><span className="num">{new Date(u.t).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}</span><b className="num">{n(u.c, d)}</b><span aria-hidden="true">{u.dir === "sube" ? "▲" : u.dir === "baja" ? "▼" : "■"}</span><span className="sr">{u.dir}</span></li>)}
            </ol>
          </section>
        </>
      ) : null}

      <p className="mot-aviso">Herramienta educativa: la mayoría de quienes hacen day trading pierde dinero. El motor describe las condiciones del momento con datos públicos que pueden tener retraso; no recomienda comprar ni vender{mercado === "divisa" ? ", y en divisas no mide el spread real de tu corredor" : ""}.</p>
    </div>
  );
}
