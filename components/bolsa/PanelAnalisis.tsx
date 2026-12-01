import Link from "next/link";
import { MesaPanel } from "@/components/mesa/MesaPanel";
import { MovimientoVelas } from "@/components/bolsa/MovimientoVelas";
import type { LecturaCorto, LecturaLargo } from "@/lib/bolsa/lectura";
import type { Mesa, Veredicto } from "@/lib/mesa/tipos";

const num = (x: number, d = 2) => x.toLocaleString("es-CL", { maximumFractionDigits: d });
const VERED: Record<Veredicto, string> = { pasa: "Se sostiene", con_ajustes: "Con reservas", no_pasa: "No se sostiene" };
const NOMBRE_LENTE: Record<string, string> = { "Mirada prudente": "Prudente", "Mirada de tendencia": "Tendencia", "Mirada de volatilidad": "Volatilidad" };
const TONO = { favor: "favor", equilibrada: "mixta", contra: "cautela" } as const;
const TITULO = { favor: "Lectura favorable", equilibrada: "Lectura mixta", contra: "Lectura de cautela" } as const;

/** Panel compartido de lectura: veredicto, movimiento, cifras clave y mesa completa plegada. */
export function PanelAnalisis({ mesa, corto, largo, simbolo, ultimo, fecha, fuente, mercado, dividendoVista, accionDividendo, datosDemo, tema }: {
  mesa: Mesa; corto?: LecturaCorto; largo?: LecturaLargo; simbolo: string; ultimo: number; fecha: string; fuente: string; mercado: string;
  dividendoVista?: boolean; accionDividendo?: { q: string; h: string; valor: string }; datosDemo?: boolean; tema?: "mercado";
}) {
  const s = mesa.sintesis;
  const inc = mesa.balance.inclinacion;
  return (
    <aside className={`ana-lectura${tema === "mercado" ? " ana-lectura-mercado" : ""}`} aria-label="Lectura del motor">
      <header className="ana-cab">
        <div>
          <h2>{simbolo}</h2>
          <p className="ana-sub">{mercado} · cierre {fecha} · {fuente}</p>
        </div>
        <p className="ana-precio">{num(ultimo, ultimo < 10 ? 4 : 2)}</p>
      </header>

      <div className="ana-veredicto" data-tono={TONO[inc]}>
        <strong>{TITULO[inc]}</strong>
        <span className="ana-claridad" data-nivel={s.claridad}>Claridad {s.claridad}</span>
      </div>

      <MovimientoVelas corto={corto} largo={largo} claridad={s.claridad} datosDemo={datosDemo} dividendoVista={dividendoVista} accionDividendo={accionDividendo} />

      {s.cambiaria.length ? (
        <section className="ana-bloque" aria-label="Qué cambiaría la lectura">
          <h3>Qué cambiaría esta lectura</h3>
          <ul className="ana-lista">{s.cambiaria.slice(0, 3).map((t) => <li key={t}>{t}</li>)}</ul>
        </section>
      ) : null}

      <details className="ana-riesgos">
        <summary>Ver límites y miradas de riesgo</summary>
        <p className="ana-motivo">{s.claridadMotivo}</p>
        <ul className="ana-lentes" aria-label="Miradas de riesgo">
          {mesa.riesgo.map((m) => (
            <li key={m.agente} data-veredicto={m.veredicto}>
              <span className="ana-punto" aria-hidden="true" />
              <span><b>{NOMBRE_LENTE[m.agente] ?? m.agente}:</b> {VERED[m.veredicto].toLowerCase()}</span>
              <small>{m.razon}</small>
            </li>
          ))}
        </ul>
      </details>

      <details className="ana-mesa">
        <summary>Ver la mesa completa</summary>
        <MesaPanel mesa={mesa} titulo="La mesa de bolsa" etiquetas={{ favor: "Señal favorable", contra: "Señal de cautela", veredicto: VERED }} />
      </details>

      <p className="ana-aviso">
        {s.aviso}
        {tema === "mercado" ? null : <> <Link href="/inversion/simulador">Medir una meta con datos históricos</Link></>}
      </p>
    </aside>
  );
}
