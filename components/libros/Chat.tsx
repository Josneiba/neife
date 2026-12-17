"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icono } from "@/components/Iconos";
import type { LibroAsistente, Pregunta, Respuestas, Valor } from "@/lib/libros/tipos";
import { ayudaDe, PREGUNTAS, preguntasActivas, siguientePregunta, textoDe } from "@/lib/libros/preguntas";
import { describirValor, interpretar, opcionesDe } from "@/lib/libros/parser";
import { hoyChile } from "@/lib/libros/fechas";

const PLACEHOLDER: Record<Pregunta["tipo"], string> = {
  opcion: "Toca una opción o escribe con tus palabras",
  si_no: "Escribe sí, no o no sé",
  fecha: "Ej.: ayer, 15-11-2026 o «hace 2 semanas»",
  monto: "Ej.: 650 mil",
  numero: "Ej.: 12",
  multi: "Toca los que tengas o escribe «ninguno»",
};
const MS_ECO = 750;

type Props = { libro: LibroAsistente; alTerminar: (r: Respuestas) => void; alReiniciar: () => void };

/**
 * Preguntas de a una: la pregunta arriba (se desvanece al responder) y una caja grande para contestar con tus palabras.
 * Las respuestas se interpretan con reglas simples, en este dispositivo. No hay inteligencia artificial.
 */
export function Chat({ libro, alTerminar, alReiniciar }: Props) {
  const hoy = useMemo(() => hoyChile(), []);
  const [resp, setResp] = useState<Respuestas>({});
  const [hist, setHist] = useState<string[]>([]);
  const [texto, setTexto] = useState("");
  const [sel, setSel] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [fase, setFase] = useState<"pregunta" | "eco">("pregunta");
  const [eco, setEco] = useState("");
  const [llave, setLlave] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const caja = useRef<HTMLTextAreaElement>(null);

  const pregunta = useMemo(() => siguientePregunta(libro, resp), [libro, resp]);
  const faltan = useMemo(() => preguntasActivas(libro, resp).filter((p) => !(p.id in resp)).length, [libro, resp]);
  const total = hist.length + faltan;

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  useEffect(() => {
    if (!pregunta && hist.length > 0 && fase === "pregunta") alTerminar(resp);
  }, [pregunta, hist.length, fase, resp, alTerminar]);

  useEffect(() => {
    if (pregunta && fase === "pregunta" && ["fecha", "monto", "numero"].includes(pregunta.tipo)) caja.current?.focus({ preventScroll: true });
  }, [pregunta, fase]);

  const confirmar = useCallback((p: Pregunta, valor: Valor, textoEco: string, aprox?: boolean) => {
    if (timer.current) clearTimeout(timer.current);
    setError(null);
    setEco(textoEco);
    setFase("eco");
    timer.current = setTimeout(() => {
      setResp((r) => ({ ...r, [p.id]: valor, ...(aprox ? { [`${p.id}_aprox`]: true } : {}) }));
      setHist((h) => [...h, p.id]);
      setTexto("");
      setSel([]);
      setFase("pregunta");
      setLlave((k) => k + 1);
    }, MS_ECO);
  }, []);

  function enviar(forzado?: string) {
    if (!pregunta || fase !== "pregunta") return;
    if (pregunta.tipo === "multi" && forzado === undefined) {
      const ops = opcionesDe(pregunta, resp);
      if (sel.length && !texto.trim()) {
        confirmar(pregunta, sel, ops.filter((o) => sel.includes(o.id)).map((o) => o.texto).join(", "));
        return;
      }
      if (!sel.length && !texto.trim()) { setError("Toca los respaldos que tengas, o escribe «ninguno»."); return; }
    }
    const r = interpretar(pregunta, forzado ?? texto, resp, hoy);
    if (!r.ok) { setError(r.ayuda); return; }
    let valor = r.valor;
    let eco = r.eco;
    if (pregunta.tipo === "multi" && sel.length && Array.isArray(valor)) {
      const unido = Array.from(new Set([...sel, ...valor]));
      valor = unido;
      const ops = opcionesDe(pregunta, resp);
      eco = ops.filter((o) => unido.includes(o.id)).map((o) => o.texto).join(", ");
    }
    confirmar(pregunta, valor, eco, r.aprox);
  }

  function atras() {
    if (!hist.length || fase !== "pregunta") return;
    quitarDesde(hist.length - 1);
  }
  function quitarDesde(i: number) {
    const quitar = hist.slice(i);
    setResp((r) => {
      const n = { ...r };
      for (const id of quitar) { delete n[id]; delete n[`${id}_aprox`]; }
      return n;
    });
    setHist(hist.slice(0, i));
    setTexto(""); setSel([]); setError(null); setFase("pregunta"); setLlave((k) => k + 1);
  }

  if (!pregunta) return <p className="lb-chica" role="status">Preparando tu orientación…</p>;

  const ops = pregunta.tipo === "si_no"
    ? [{ id: "si", texto: "Sí" }, { id: "no", texto: "No" }, { id: "nose", texto: "No sé" }]
    : opcionesDe(pregunta, resp);
  const ayuda = ayudaDe(pregunta, resp);
  const ocupado = fase === "eco";
  const puedeNoSe = !pregunta.obligatoria && ["opcion", "fecha", "monto", "numero"].includes(pregunta.tipo);
  const progreso = Math.round((hist.length / Math.max(total, 1)) * 100);

  return (
    <div className="lb-chat">
      <div className="lb-barra">
        <button type="button" onClick={atras} disabled={!hist.length || ocupado}><Icono nombre="flecha" tam={15} className="lb-giro" /> Atrás</button>
        <span className="lb-contador" aria-live="polite">Pregunta {Math.min(hist.length + 1, total)} de {total}</span>
        <button type="button" onClick={alReiniciar}>Empezar de nuevo</button>
      </div>
      <div className="lb-progreso" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progreso} aria-label="Avance"><i style={{ width: `${progreso}%` }} /></div>

      <div className="lb-pregunta" aria-live="polite">
        {fase === "pregunta" ? (
          <div key={llave} className="lb-q-entra">
            <h1 className="lb-q-texto" id="lb-q">{textoDe(pregunta, resp)}</h1>
            {ayuda ? <p className="lb-q-ayuda">{ayuda}</p> : null}
          </div>
        ) : (
          <div className="lb-eco">
            <Icono nombre="check" tam={22} />
            <div><small>Anotado</small>{eco}</div>
          </div>
        )}
      </div>

      {ops.length > 0 ? (
        <div className={`lb-chips${pregunta.tipo === "opcion" || pregunta.tipo === "multi" ? " lb-chips-lista" : ""}`} role={pregunta.tipo === "multi" ? "group" : undefined} aria-label="Respuestas sugeridas">
          {ops.map((o) => (
            <button
              type="button"
              key={o.id}
              className="lb-chip"
              disabled={ocupado}
              aria-pressed={pregunta.tipo === "multi" ? sel.includes(o.id) : undefined}
              onClick={() => {
                if (pregunta.tipo === "multi") {
                  if (o.id === "ninguno") { confirmar(pregunta, [], "Ninguno por ahora"); return; }
                  setError(null);
                  setSel((s) => (s.includes(o.id) ? s.filter((x) => x !== o.id) : [...s, o.id]));
                } else if (pregunta.tipo === "si_no") confirmar(pregunta, o.id === "si" ? true : o.id === "no" ? false : null, o.texto);
                else confirmar(pregunta, o.id, o.texto);
              }}
            >
              {o.texto}
            </button>
          ))}
        </div>
      ) : null}

      {pregunta.tipo === "fecha" ? (
        <div className="lb-chips">
          {["Hoy", "Ayer", "Hace una semana"].filter((x) => pregunta.futuro ? x === "Hoy" : true).map((x) => (
            <button type="button" key={x} className="lb-chip" disabled={ocupado} onClick={() => enviar(x.toLowerCase())}>{x}</button>
          ))}
          <label className="lb-calendario">
            <span>o elige en el calendario:</span>
            <input type="date" disabled={ocupado} max={pregunta.futuro ? undefined : hoy} onChange={(e) => e.target.value && enviar(e.target.value)} />
          </label>
        </div>
      ) : null}

      <form className="lb-entrada-caja" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
        <label htmlFor="lb-caja" className="solo-lectores">Tu respuesta</label>
        <textarea
          id="lb-caja"
          ref={caja}
          className="lb-entrada"
          value={texto}
          disabled={ocupado}
          placeholder={PLACEHOLDER[pregunta.tipo]}
          aria-describedby={error ? "lb-error" : undefined}
          aria-invalid={error ? true : undefined}
          enterKeyHint="send"
          inputMode={pregunta.tipo === "monto" || pregunta.tipo === "numero" ? "numeric" : "text"}
          autoComplete="off"
          onChange={(e) => { setTexto(e.target.value); if (error) setError(null); }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); enviar(); } }}
        />
        {error ? <p className="lb-error" id="lb-error" role="alert">{error}</p> : null}
        <div className="lb-fila-acciones">
          {puedeNoSe ? <button type="button" className="btn btn-secundario" disabled={ocupado} onClick={() => confirmar(pregunta, null, "No sé")}>No sé</button> : null}
          <button type="submit" className="btn btn-primario" disabled={ocupado}><Icono nombre="enviar" tam={17} /> {pregunta.tipo === "multi" ? "Listo" : "Enviar"}</button>
        </div>
      </form>

      {hist.length > 0 ? (
        <details className="lb-respuestas">
          <summary>Mis respuestas ({hist.length})</summary>
          <ol>
            {hist.map((id, i) => {
              const p = PREGUNTAS[libro].find((q) => q.id === id);
              if (!p) return null;
              return (
                <li key={id}>
                  <span><small>{textoDe(p, resp)}</small>{describirValor(p, resp[id] ?? null, resp)}</span>
                  <button type="button" onClick={() => quitarDesde(i)} disabled={ocupado}>Cambiar</button>
                </li>
              );
            })}
          </ol>
          <p className="lb-chica" style={{ marginTop: 6 }}>Al cambiar una respuesta, se vuelven a preguntar las siguientes.</p>
        </details>
      ) : null}
    </div>
  );
}
