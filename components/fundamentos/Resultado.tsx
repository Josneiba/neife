import Link from "next/link";
import { MesaPanel } from "@/components/mesa/MesaPanel";
import { GRUPOS } from "@/lib/fundamentos/indicadores";
import type { Etiqueta, Indicador } from "@/lib/fundamentos/tipos";
import type { Mesa, Veredicto } from "@/lib/mesa/tipos";

const VERED: Record<Veredicto, string> = { pasa: "Se sostiene", con_ajustes: "Con reservas", no_pasa: "No se sostiene" };
const BANDA = { bien: "Favorable", medio: "Medio", mal: "Cautela", info: "Dato", sin_dato: "Sin dato" } as const;
const TONO = { favor: "favor", equilibrada: "mixta", contra: "cautela" } as const;
const TITULO = { favor: "Lectura favorable", equilibrada: "Lectura mixta", contra: "Lectura de cautela" } as const;

export function Resultado({ mesa, indicadores, etiquetas, empresa, simbolo, precio, cierre, fuente, avisos }: {
  mesa: Mesa; indicadores: Indicador[]; etiquetas: Etiqueta[]; empresa: string; simbolo: string; precio: number | null; cierre: string | null; fuente: string; avisos: string[];
}) {
  const s = mesa.sintesis;
  const inc = mesa.balance.inclinacion;
  return (
    <div className="fun-res">
      <header className="ana-lectura fun-cabeza">
        <div className="ana-cab">
          <div>
            <h2>{simbolo || empresa}</h2>
            <p className="ana-sub">{empresa}{cierre ? ` · año fiscal al ${cierre}` : ""} · {fuente}</p>
          </div>
          {precio !== null ? <p className="ana-precio">US$ {precio.toLocaleString("es-CL", { maximumFractionDigits: 2 })}</p> : null}
        </div>
        <div className="ana-veredicto" data-tono={TONO[inc]}>
          <strong>{TITULO[inc]}</strong>
          <span className="ana-claridad" data-nivel={s.claridad}>Claridad {s.claridad}</span>
        </div>
        <ul className="fun-etiquetas" aria-label="Lo que dicen las ecuaciones">
          {etiquetas.map((e) => <li key={e.texto} data-tono={e.tono}>{e.texto}</li>)}
        </ul>
        <ul className="ana-lentes" aria-label="Miradas">
          {mesa.riesgo.map((m) => (
            <li key={m.agente} data-veredicto={m.veredicto}>
              <span className="ana-punto" aria-hidden="true" />
              <span><strong>{m.agente.replace("Mirada de ", "").replace(/^./, (c) => c.toUpperCase())}</strong>: {VERED[m.veredicto]}</span>
              <small>{m.razon}</small>
            </li>
          ))}
        </ul>
        {avisos.map((a) => <p key={a} className="ana-sub fun-aviso-i">{a}</p>)}
      </header>

      {GRUPOS.map((g) => {
        const lista = indicadores.filter((i) => i.grupo === g.id);
        if (!lista.length || lista.every((i) => i.banda === "sin_dato")) return null;
        return (
          <section key={g.id} className="ana-lectura fun-grupo" aria-label={g.titulo}>
            <h3>{g.titulo} <small className="ana-sub">{g.pregunta}</small></h3>
            <ul className="fun-filas">
              {lista.map((i) => (
                <li key={i.id} data-banda={i.banda}>
                  <details>
                    <summary>
                      <span className="fun-nombre">{i.nombre}</span>
                      <span className="fun-valor">{i.texto}</span>
                      <span className="fun-banda" data-banda={i.banda}>{BANDA[i.banda]}</span>
                    </summary>
                    <p>{i.lectura}</p>
                    <dl className="fun-eq">
                      <div><dt>Ecuación</dt><dd>{i.formula}</dd></div>
                      {i.calculo ? <div><dt>Con tus cifras</dt><dd>{i.calculo}</dd></div> : null}
                      <div><dt>Referencia</dt><dd>{i.referencia}</dd></div>
                    </dl>
                  </details>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {s.cambiaria.length ? (
        <section className="ana-lectura" aria-label="Qué cambiaría la lectura">
          <h3>Qué cambiaría esta lectura</h3>
          <ul className="ana-lista">{s.cambiaria.map((t) => <li key={t}>{t}</li>)}</ul>
        </section>
      ) : null}

      <details className="ana-mesa ana-lectura">
        <summary>Ver la mesa completa</summary>
        <MesaPanel mesa={mesa} titulo="La mesa de fundamentos" etiquetas={{ favor: "Señal favorable", contra: "Señal de cautela", veredicto: VERED }} />
      </details>
      <p className="ana-aviso">{s.aviso} {s.enlaces.map((e) => <span key={e.href}><Link href={e.href}>{e.texto}</Link>{" "}</span>)}</p>
    </div>
  );
}
