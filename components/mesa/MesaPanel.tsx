import Link from "next/link";
import { Icono } from "@/components/Iconos";
import type { Hallazgo, Mesa, Veredicto } from "@/lib/mesa/tipos";

/**
 * Muestra una mesa de agentes. No usa estado ni efectos: sirve igual dentro de una página de servidor y dentro de un
 * componente de navegador (por ejemplo, el simulador, que recalcula al escribir).
 */

const VEREDICTO: Record<Veredicto, { etq: string; marca: string }> = {
  pasa: { etq: "Pasa", marca: "✓" },
  con_ajustes: { etq: "Con ajustes", marca: "~" },
  no_pasa: { etq: "No pasa", marca: "✕" },
};
const CLARIDAD = { alta: "Claridad alta", media: "Claridad media", baja: "Claridad baja" } as const;
const LADO = { favor: "A favor", contra: "En contra", neutral: "Dato" } as const;

function Evidencias({ h }: { h: Hallazgo }) {
  return (
    <span className="mesa-evidencia">
      {h.evidencia.map((e) => (
        <code key={e.clave} title={e.clave}>
          {e.clave.replace(/_/g, " ")}: {typeof e.valor === "number" ? e.valor.toLocaleString("es-CL") : e.valor}
        </code>
      ))}
    </span>
  );
}

export type EtiquetasMesa = { favor?: string; contra?: string; veredicto?: Partial<Record<Veredicto, string>> };

export function MesaPanel({ mesa, titulo, icono = "tendencia", etiquetas }: { mesa: Mesa; titulo: string; icono?: "tendencia" | "balanza" | "edificio"; etiquetas?: EtiquetasMesa }) {
  const lado = { ...LADO, ...(etiquetas?.favor ? { favor: etiquetas.favor } : {}), ...(etiquetas?.contra ? { contra: etiquetas.contra } : {}) };
  const etqVer = (v: Veredicto) => etiquetas?.veredicto?.[v] ?? VEREDICTO[v].etq;
  const s = mesa.sintesis;
  const total = mesa.balance.favor + mesa.balance.contra || 1;
  return (
    <section className="mesa" aria-labelledby="mesa-t" data-claridad={s.claridad}>
      <header className="mesa-cab">
        <Icono nombre={icono} tam={24} />
        <div>
          <h2 id="mesa-t">{titulo}</h2>
          <p className="mesa-contexto">{mesa.contexto}</p>
        </div>
      </header>

      <div className="mesa-sintesis" role="group" aria-label="Síntesis">
        <h3>{s.titulo}</h3>
        <p>{s.lectura}</p>
        <p className="mesa-claridad">
          <span className="mesa-badge" data-nivel={s.claridad}>{CLARIDAD[s.claridad]}</span> {s.claridadMotivo}
        </p>
      </div>

      <ul className="mesa-miradas" aria-label="Miradas de riesgo">
        {mesa.riesgo.map((m) => (
          <li key={m.agente} data-veredicto={m.veredicto}>
            <span className="mesa-veredicto"><span aria-hidden="true">{VEREDICTO[m.veredicto].marca}</span> {etqVer(m.veredicto)}</span>
            <b>{m.agente}</b>
            <small>{m.lente}</small>
            <span>{m.razon}</span>
            {m.ajuste ? <em>{m.ajuste}</em> : null}
          </li>
        ))}
      </ul>

      <div className="mesa-dos">
        {s.siguientes.length ? (
          <div>
            <h4>Qué mirar después</h4>
            <ul>{s.siguientes.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
        ) : null}
        {s.cambiaria.length ? (
          <div>
            <h4>Qué cambiaría esta lectura</h4>
            <ul>{s.cambiaria.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
        ) : null}
      </div>

      {s.enlaces.length ? (
        <p className="mesa-enlaces">
          {s.enlaces.map((e) => (
            <Link key={e.href + e.texto} href={e.href}>{e.texto} <Icono nombre="flecha" tam={14} /></Link>
          ))}
        </p>
      ) : null}

      <details className="mesa-detalle">
        <summary>Ver cómo llegó la mesa a esto</summary>

        <h4>1. Analistas</h4>
        {mesa.informes.map((i) => (
          <article key={i.agente} className="mesa-analista">
            <h5>{i.agente} <small>{i.rol}</small></h5>
            {i.hallazgos.length ? (
              <ul>
                {i.hallazgos.map((h) => (
                  <li key={h.id} data-lado={h.lado}>
                    <span className="mesa-lado">{lado[h.lado]}</span> {h.texto} <Evidencias h={h} />
                    {h.fuente ? <> <a href={h.fuente.url} target="_blank" rel="noopener noreferrer">{h.fuente.texto}</a></> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mesa-vacio">Sin hallazgos con evidencia.</p>
            )}
            {i.limites.length ? <p className="mesa-limites"><b>No pudo mirar:</b> {i.limites.join(" ")}</p> : null}
          </article>
        ))}

        <h4>2. Debate</h4>
        <ol className="mesa-debate">
          {mesa.debate.map((t, k) => (
            <li key={k} data-agente={t.agente}><b>{t.agente}</b> (ronda {t.ronda}): {t.texto}</li>
          ))}
        </ol>

        <h4>3. Balance</h4>
        <div className="mesa-balance" role="img" aria-label={`A favor ${mesa.balance.favor}, en contra ${mesa.balance.contra}`}>
          <span className="mesa-b-favor" style={{ width: `${(mesa.balance.favor / total) * 100}%` }} />
          <span className="mesa-b-contra" style={{ width: `${(mesa.balance.contra / total) * 100}%` }} />
        </div>
        <p className="mesa-nota">Peso a favor: {mesa.balance.favor} · en contra: {mesa.balance.contra}. Cada hallazgo pesa de 1 a 3 según su importancia.</p>

        {mesa.auditoria.length ? (
          <>
            <h4>Auditoría de la mesa</h4>
            <ul>{mesa.auditoria.map((a) => <li key={a}>{a}</li>)}</ul>
          </>
        ) : null}
      </details>

      <p className="mesa-aviso"><Icono nombre="escudo" tam={14} /> {s.aviso}</p>
    </section>
  );
}
