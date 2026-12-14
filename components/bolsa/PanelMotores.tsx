import { MesaPanel } from "@/components/mesa/MesaPanel";
import { MovimientoVelas } from "@/components/bolsa/MovimientoVelas";
import type { LecturaCorto, LecturaLargo } from "@/lib/bolsa/lectura";
import type { InformeAnalista, Mesa, Veredicto } from "@/lib/mesa/tipos";

const VERED: Record<Veredicto, string> = { pasa: "Se sostiene", con_ajustes: "Con reservas", no_pasa: "No se sostiene" };
const NOMBRE_LENTE: Record<string, string> = { "Mirada prudente": "Prudente", "Mirada de tendencia": "Tendencia", "Mirada de volatilidad": "Volatilidad" };
const TITULO = { favor: "Lectura favorable", equilibrada: "Lectura mixta", contra: "Lectura de cautela" } as const;
const ICONO = { favor: "▲", equilibrada: "◆", contra: "▼" } as const;

type Estado = "activo" | "reservas" | "reposo";
function estadoDe(i: InformeAnalista): { estado: Estado; texto: string } {
  if (!i.hallazgos.length) return { estado: "reposo", texto: i.limites.length ? "Sin datos" : "En reposo" };
  if (i.limites.length) return { estado: "reservas", texto: "Con reservas" };
  return { estado: "activo", texto: "Activo" };
}

/**
 * Panel «Motores»: qué analistas corrieron, qué dijo cada uno y cómo se resume. Un motor = un analista de la mesa.
 * Tarjeta por motor con estado (activo / con reservas / en reposo), su resumen en una línea y sus señales a favor y en contra.
 */
export function PanelMotores({ mesa, corto, largo, datosDemo, dividendoVista, accionDividendo }: {
  mesa: Mesa; corto?: LecturaCorto; largo?: LecturaLargo; datosDemo?: boolean; dividendoVista?: boolean; accionDividendo?: { q: string; h: string; valor: string };
}) {
  const s = mesa.sintesis;
  const inc = mesa.balance.inclinacion;
  const estados = mesa.informes.map((i) => ({ i, ...estadoDe(i) }));
  const activos = estados.filter((e) => e.estado !== "reposo").length;
  const total = mesa.balance.favor + mesa.balance.contra || 1;
  const pctFavor = Math.round((mesa.balance.favor / total) * 100);

  return (
    <div className="mot">
      <section className="mot-veredicto" data-tono={inc} aria-label="Lectura de conjunto">
        <p className="mot-veredicto-tit"><span aria-hidden="true">{ICONO[inc]}</span> {TITULO[inc]}</p>
        <p className="mot-veredicto-txt">{s.lectura}</p>
        <div className="mot-balance" role="img" aria-label={`Señales a favor ${mesa.balance.favor}, de cautela ${mesa.balance.contra}`}>
          <span style={{ width: `${pctFavor}%` }} data-lado="favor" />
          <span style={{ width: `${100 - pctFavor}%` }} data-lado="contra" />
        </div>
        <p className="mot-balance-leyenda"><span data-lado="favor">A favor {mesa.balance.favor}</span><span data-lado="contra">Cautela {mesa.balance.contra}</span><span className="mot-claridad" data-nivel={s.claridad}>Claridad {s.claridad}</span></p>
      </section>

      <section aria-label="Motores en marcha">
        <h3 className="mot-tit">Motores en marcha <small>{activos} de {estados.length} con lectura</small></h3>
        <ul className="mot-lista">
          {estados.map(({ i, estado, texto }) => {
            const favor = i.hallazgos.filter((h) => h.lado === "favor").length;
            const contra = i.hallazgos.filter((h) => h.lado === "contra").length;
            return (
              <li key={i.agente} className="mot-motor" data-estado={estado}>
                <details>
                  <summary>
                    <span className="mot-luz" aria-hidden="true" />
                    <span className="mot-motor-cuerpo">
                      <b>{i.agente.replace(/^Analista (de |del )?/, "").replace(/^./, (c) => c.toUpperCase())}</b>
                      <span className="mot-motor-resumen">{i.resumen}</span>
                    </span>
                    <span className="mot-chip" data-estado={estado}>{texto}</span>
                  </summary>
                  <div className="mot-detalle">
                    <p className="mot-rol">{i.rol}.</p>
                    {i.hallazgos.length ? (
                      <ul className="mot-hallazgos">
                        {i.hallazgos.map((h) => <li key={h.id} data-lado={h.lado}><span className="mot-lado">{h.lado === "favor" ? "A favor" : h.lado === "contra" ? "Cautela" : "Dato"}</span> {h.texto}</li>)}
                      </ul>
                    ) : null}
                    {i.limites.length ? <ul className="mot-limites">{i.limites.map((l) => <li key={l}>{l}</li>)}</ul> : null}
                    {favor + contra === 0 && !i.limites.length && !i.hallazgos.length ? <p className="mot-rol">Sin señales en este momento.</p> : null}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      </section>

      <details className="mot-mas" aria-label="Miradas de riesgo">
        <summary>Tres miradas de riesgo</summary>
        <ul className="mot-lentes">
          {mesa.riesgo.map((m) => (
            <li key={m.agente} data-veredicto={m.veredicto}>
              <b>{NOMBRE_LENTE[m.agente] ?? m.agente}</b>
              <span className="mot-chip" data-veredicto={m.veredicto}>{VERED[m.veredicto]}</span>
              <small>{m.razon}</small>
            </li>
          ))}
        </ul>
      </details>

      {s.cambiaria.length ? (
        <section aria-label="Qué cambiaría la lectura">
          <h3 className="mot-tit">Qué cambiaría esta lectura</h3>
          <ul className="mot-cambiaria">{s.cambiaria.slice(0, 3).map((t) => <li key={t}>{t}</li>)}</ul>
        </section>
      ) : null}

      <details className="mot-mas">
        <summary>Movimiento de velas</summary>
        <MovimientoVelas corto={corto} largo={largo} claridad={s.claridad} datosDemo={datosDemo} dividendoVista={dividendoVista} accionDividendo={accionDividendo} />
      </details>
      <details className="mot-mas">
        <summary>Mesa completa y auditoría</summary>
        <MesaPanel mesa={mesa} titulo="La mesa de bolsa" etiquetas={{ favor: "Señal favorable", contra: "Señal de cautela", veredicto: VERED }} />
      </details>
      <p className="mot-aviso">{s.aviso}</p>
    </div>
  );
}
