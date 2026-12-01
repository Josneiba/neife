"use client";

import { useId, useMemo, useState } from "react";
import { Icono } from "@/components/Iconos";
import { MesaPanel } from "@/components/mesa/MesaPanel";
import { VEREDICTOS } from "@/lib/inversion/contenido";
import { conSigno, dolares, porcentaje, probTexto } from "@/lib/inversion/formato";
import { LIMITES, diasDeAntiguedad, evaluar, leerNumero, type Entrada, type Resultado } from "@/lib/inversion/simulador";
import { mesaInversion, type ContextoTratados } from "@/lib/mesa/mesas/inversion";
import type { Snapshot } from "@/lib/inversion/tipos";
import { GraficoProbabilidad } from "./GraficoProbabilidad";

type Campos = Record<keyof Entrada, string>;

const CAMPOS: { clave: keyof Entrada; etiqueta: string; ayuda: string; unidad: string; modo: "numeric" | "decimal" }[] = [
  { clave: "capital", etiqueta: "Dinero a invertir", ayuda: "En dólares (USD).", unidad: "US$", modo: "numeric" },
  { clave: "metaPct", etiqueta: "Ganancia que buscas", ayuda: "Sobre ese dinero, en %.", unidad: "%", modo: "decimal" },
  { clave: "meses", etiqueta: "Plazo", ayuda: "En meses, de 3 a 60.", unidad: "meses", modo: "numeric" },
  { clave: "perdidaMaxPct", etiqueta: "Pérdida que aceptas", ayuda: "En un mal escenario (el 5 % peor), en %.", unidad: "%", modo: "numeric" },
  { clave: "caidaMaxPct", etiqueta: "Caída que aguantarías", ayuda: "La más honda en el camino, en %.", unidad: "%", modo: "numeric" },
];

function aTexto(e: Entrada): Campos {
  return {
    capital: String(e.capital),
    metaPct: String(e.metaPct).replace(".", ","),
    meses: String(e.meses),
    perdidaMaxPct: String(e.perdidaMaxPct),
    caidaMaxPct: String(e.caidaMaxPct),
  };
}

/** Avisa si lo escrito no se puede usar tal cual (y qué se usa en su lugar). Nunca bloquea. */
function avisoCampo(clave: keyof Entrada, texto: string): string | null {
  const l = LIMITES[clave];
  const n = leerNumero(texto);
  if (texto.trim() === "") return "Escribe un número; mientras tanto se usa el valor inicial.";
  if (n === null) return "No se entiende ese número; se usa el valor inicial.";
  if (n < l.min) return `El mínimo es ${l.min.toLocaleString("es-CL")}; se usa ese.`;
  if (n > l.max) return `El máximo es ${l.max.toLocaleString("es-CL")}; se usa ese.`;
  return null;
}

function Barra({ p }: { p: number }) {
  return (
    <span className="inv-barra" aria-hidden="true">
      <span style={{ width: `${Math.max(2, Math.min(100, p * 100))}%` }} />
    </span>
  );
}

function FilaEstilo({ r, activo, alElegir }: { r: Resultado; activo: boolean; alElegir: () => void }) {
  return (
    <tr className={activo ? "inv-fila-activa" : undefined} data-cumple={r.cumple}>
      <th scope="row" data-etq="Estilo">
        <button type="button" className="inv-elegir" aria-pressed={activo} onClick={alElegir}>
          <span className="inv-nombre">{r.estilo.nombre}</span>
          <span className="inv-sub">{r.estilo.estilo}</span>
        </button>
      </th>
      <td data-etq="Prudente">
        <span className="inv-cifra">{probTexto(r.prud)}</span>
        <Barra p={r.prud.valor} />
      </td>
      <td data-etq="Historia">
        <span className="inv-cifra">{probTexto(r.hist)}</span>
        <Barra p={r.hist.valor} />
      </td>
      <td data-etq="Mal caso (5 % peor)" className={r.malCaso < 0 ? "inv-baja" : "inv-sube"}>
        <span className="inv-cifra">{conSigno(r.malCaso)}</span>
      </td>
      <td data-etq="Peor caída histórica" className="inv-baja">
        <span className="inv-cifra">{conSigno(-r.estilo.caida_max)}</span>
      </td>
      <td data-etq="Tus límites">
        {r.cumple ? (
          <span className="inv-estado inv-estado-ok"><Icono nombre="check" tam={15} /> Los respeta</span>
        ) : (
          <span className="inv-estado inv-estado-no"><Icono nombre="alerta" tam={15} /> {r.motivos.join("; ")}</span>
        )}
      </td>
    </tr>
  );
}

export function SimuladorMeta({ snapshot, inicial, tratados = null }: { snapshot: Snapshot; inicial: Entrada; tratados?: ContextoTratados }) {
  const base = useId();
  const [campos, setCampos] = useState<Campos>(() => aTexto(inicial));
  const [elegido, setElegido] = useState<string | null>(null);

  const ev = useMemo(() => evaluar(snapshot, campos), [snapshot, campos]);
  const mesa = useMemo(
    () => mesaInversion(ev, snapshot, { diasDatos: diasDeAntiguedad(snapshot.datos_hasta, new Date()), tratados }),
    [ev, snapshot, tratados],
  );
  const seleccion: Resultado | null = ev.resultados.find((r) => r.estilo.id === elegido) ?? ev.mejor ?? ev.masCercano ?? null;
  const { entrada } = ev;
  const meta = entrada.metaPct / 100;
  const v = VEREDICTOS[ev.veredicto];
  const cambia = (k: keyof Entrada) => (e: React.ChangeEvent<HTMLInputElement>) => setCampos((c) => ({ ...c, [k]: e.target.value.slice(0, 20) }));

  return (
    <div className="inv-mesa">
      <form className="inv-boleta" method="get" action="/inversion/simulador" onSubmit={(e) => e.preventDefault()} aria-label="Tu meta de inversión">
        <h2>Tu meta</h2>
        <div className="inv-campos">
          {CAMPOS.map((c) => {
            const aviso = avisoCampo(c.clave, campos[c.clave]);
            const id = `${base}-${c.clave}`;
            return (
              <div key={c.clave} className="inv-campo">
                <label htmlFor={id}>{c.etiqueta}</label>
                <div className="inv-entrada">
                  <input
                    id={id}
                    name={c.clave}
                    value={campos[c.clave]}
                    onChange={cambia(c.clave)}
                    inputMode={c.modo}
                    autoComplete="off"
                    maxLength={20}
                    aria-describedby={`${id}-a`}
                    aria-invalid={aviso ? true : undefined}
                  />
                  <span aria-hidden="true">{c.unidad}</span>
                </div>
                <small id={`${id}-a`} className={aviso ? "inv-aviso" : undefined}>{aviso ?? c.ayuda}</small>
              </div>
            );
          })}
        </div>
        {/* Sin JavaScript, este botón envía el formulario y la página calcula con los mismos números. */}
        <button type="submit" className="btn inv-btn">Medir mi meta</button>
        <p className="inv-privado">
          Con JavaScript, tus números se calculan en este navegador y no se guardan ni envían. Sin JavaScript, enviar el formulario transmite los valores a Neife en la URL.
        </p>
      </form>

      <div className="inv-resultado">
        <article className="inv-certificado" data-veredicto={ev.veredicto} aria-live="polite" aria-atomic="true">
          <p className="inv-cert-meta">
            Convertir <b>{dolares(entrada.capital)}</b> en <b>{dolares(ev.valorMeta)}</b> en {entrada.meses} {entrada.meses === 1 ? "mes" : "meses"}
            <span> ({conSigno(meta, 1)} en total, {porcentaje(ev.anualNecesario, 1)} al año)</span>
          </p>
          <div className="inv-cert-centro">
            <h3 className="inv-veredicto">{v.titulo}</h3>
            {ev.mejor ? (
              <p className="inv-cifra-grande">
                {probTexto(ev.mejor.prud)}
                <small>de probabilidad en el escenario prudente con «{ev.mejor.estilo.nombre}»</small>
              </p>
            ) : null}
          </div>
          <p className="inv-cert-texto">{v.texto}</p>
          {!ev.mejor && ev.masCercano ? (
            <p className="inv-cert-texto">
              El más cercano es <b>{ev.masCercano.estilo.nombre}</b> ({probTexto(ev.masCercano.prud)} prudente), pero {ev.masCercano.motivos.join(" y ")}.
            </p>
          ) : null}
          {ev.referencia ? (
            <p className="inv-cert-ref">
              Para comparar, solo comprar y mantener el S&amp;P 500: {probTexto(ev.referencia.prud)} prudente, {probTexto(ev.referencia.hist)} con la historia.
            </p>
          ) : null}
        </article>

        {seleccion ? (
          <div className="inv-detalle">
            <h3>{seleccion.estilo.nombre}</h3>
            <p className="inv-sub">{seleccion.estilo.descripcion}</p>
            <GraficoProbabilidad nombre={seleccion.estilo.nombre} hist={seleccion.curvas.hist} prud={seleccion.curvas.prud} meta={meta} meses={entrada.meses} />
            <dl className="inv-escenarios">
              <div>
                <dt>Mal caso (5 % peor)</dt>
                <dd className="inv-baja">{dolares(entrada.capital * (1 + seleccion.malCaso))}<small>{conSigno(seleccion.malCaso)}</small></dd>
              </div>
              <div>
                <dt>Caso típico</dt>
                <dd>{dolares(entrada.capital * (1 + seleccion.tipicoPrud))}<small>{conSigno(seleccion.tipicoPrud)} prudente · {conSigno(seleccion.tipicoHist)} historia</small></dd>
              </div>
              <div>
                <dt>Buen caso (5 % mejor)</dt>
                <dd className="inv-sube">{dolares(entrada.capital * (1 + seleccion.buenCaso))}<small>{conSigno(seleccion.buenCaso)}</small></dd>
              </div>
            </dl>
          </div>
        ) : (
          <p className="inv-vacio">No hay historia suficiente para este plazo. Prueba con otro.</p>
        )}
      </div>

      <section className="inv-estilos" aria-labelledby={`${base}-t`}>
        <h2 id={`${base}-t`}>Los estilos, frente a tu meta</h2>
        <p className="inv-sub">Toca un estilo para ver su gráfico. Orden: mayor probabilidad en el escenario prudente primero.</p>
        <div className="inv-tabla-caja">
          <table className="inv-tabla">
            <thead>
              <tr>
                <th scope="col">Estilo</th>
                <th scope="col">Prudente</th>
                <th scope="col">Historia</th>
                <th scope="col">Mal caso</th>
                <th scope="col">Peor caída</th>
                <th scope="col">Tus límites</th>
              </tr>
            </thead>
            <tbody>
              {ev.resultados.map((r) => (
                <FilaEstilo key={r.estilo.id} r={r} activo={seleccion?.estilo.id === r.estilo.id} alElegir={() => setElegido(r.estilo.id)} />
              ))}
            </tbody>
          </table>
        </div>
        {ev.excluidos.length ? (
          <p className="inv-nota">
            No se recomiendan (el universo se eligió mirando el presente y el pasado sale inflado): {ev.excluidos.map((e) => e.nombre).join(", ")}.
          </p>
        ) : null}
        {ev.sinDatos.length ? <p className="inv-nota">Sin historia suficiente para {entrada.meses} meses: {ev.sinDatos.map((e) => e.nombre).join(", ")}.</p> : null}
      </section>

      <MesaPanel mesa={mesa} titulo="La mesa de inversión" />
    </div>
  );
}
