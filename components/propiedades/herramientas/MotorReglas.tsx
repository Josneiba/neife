"use client";

import { useRef, useState } from "react";
import type { Bloque, DefReglas, DocumentoPdf, ItemGuia } from "@/lib/propiedades/herramientas/tipos";
import { citar, CITAS } from "@/lib/propiedades/herramientas/datos";
import { evaluarBanderas, revisarTexto, textoRevisable, type Hallazgo, type ResumenRevision } from "@/lib/propiedades/herramientas/reglas";
import { Icono } from "@/components/Iconos";
import { PanelCitas } from "./Respaldo";
import { descargarPdf } from "./descargas";
import { marcaActiva, useMarca } from "./hooks";

const ROTULO = { alta: "Importante", media: "Revisar", baja: "Menor", info: "Dato" } as const;
const ESTADO = { ok: "Sin alertas", revisar: "Revisar", falta: "No aparece" } as const;

async function leerPdfLocal(archivo: File): Promise<string> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(await archivo.arrayBuffer()));
  const { text } = await extractText(pdf, { mergePages: true });
  return String(text);
}

async function leerPdfServidor(archivo: File): Promise<string> {
  const r = await fetch("/api/propiedades/leer-pdf", { method: "POST", body: archivo });
  const j = (await r.json().catch(() => ({}))) as { texto?: string; error?: string };
  if (!r.ok || !j.texto) throw new Error(j.error ?? "No se pudo leer el PDF.");
  return j.texto;
}

function TarjetaHallazgo({ h }: { h: Hallazgo }) {
  return (
    <li className={`pr-hallazgo pr-hallazgo-${h.estado}`}>
      <p className="pr-hallazgo-tema">
        <span className="pr-chip">{ESTADO[h.estado]}</span> {h.tema}
      </p>
      {h.mensajes.map((m, i) => (
        <p key={i} className={`pr-msg pr-msg-${m.nivel}`}>
          <strong>{ROTULO[m.nivel]}: </strong>
          {m.texto}
        </p>
      ))}
      {h.fragmento ? <blockquote className="pr-fragmento">{h.fragmento}</blockquote> : null}
      <details className="pr-plegable">
        <summary>Qué significa</summary>
        <p>{h.explicacion}</p>
        {h.citas.length ? <PanelCitas ids={h.citas} /> : null}
      </details>
    </li>
  );
}

function ReglasTexto({ def }: { def: Extract<DefReglas, { modo: "texto" }> }) {
  const [texto, setTexto] = useState("");
  const [res, setRes] = useState<ResumenRevision | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [marca] = useMarca();
  const [msg, setMsg] = useState<string | null>(null);
  const [pdfPendiente, setPdfPendiente] = useState<File | null>(null);
  const archivo = useRef<HTMLInputElement>(null);

  function revisar(t = texto) {
    const ok = textoRevisable(t);
    if (!ok.ok) {
      setRes(null);
      setAviso(ok.motivo ?? "No se pudo revisar el texto.");
      return;
    }
    setAviso(null);
    setRes(revisarTexto(t, def.reglas));
  }

  async function subir(f: File | undefined) {
    if (!f) return;
    setAviso(null);
    setPdfPendiente(null);
    setMsg("Leyendo el archivo…");
    try {
      if (f.size > 4_000_000) throw new Error("El archivo pesa más de 4 MB.");
      let t: string;
      if (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)) {
        try {
          t = await leerPdfLocal(f);
        } catch {
          setMsg(null);
          setPdfPendiente(f);
          setAviso("No se pudo leer el PDF en este dispositivo. Puedes pegar el texto o autorizar su procesamiento en el servidor.");
          return;
        }
      } else if (/^text\//.test(f.type) || /\.txt$/i.test(f.name)) {
        t = await f.text();
      } else throw new Error("Sube un PDF o un archivo de texto (.txt), o pega el texto.");
      const contenido = t.slice(0, 120_000);
      setTexto(contenido);
      setMsg("Archivo leído en tu dispositivo; no se envió a ningún servidor.");
      revisar(contenido);
    } catch (e) {
      setMsg(null);
      setAviso(e instanceof Error ? e.message : "No se pudo leer el archivo.");
    }
  }

  async function procesarPdfPendiente() {
    if (!pdfPendiente) return;
    const f = pdfPendiente;
    setPdfPendiente(null);
    setAviso(null);
    setMsg("Procesando el PDF en el servidor…");
    try {
      const contenido = (await leerPdfServidor(f)).slice(0, 120_000);
      setTexto(contenido);
      setMsg("PDF procesado en memoria en el servidor de Neife; no se guardó.");
      revisar(contenido);
    } catch (e) {
      setMsg(null);
      setAviso(e instanceof Error ? e.message : "No se pudo leer el PDF.");
    }
  }

  async function pdf() {
    if (!res) return;
    const bloques: Bloque[] = [
      { t: "cifra", etiqueta: "Resumen de la revisión", valor: `${res.revisar + res.falta} puntos para mirar`, nota: `${res.alta} importantes · ${res.ok} sin alertas` },
      { t: "aviso", texto: "Revisión automática por palabras clave. No reemplaza a un abogado y puede no detectar cláusulas redactadas de forma poco habitual." },
    ];
    for (const h of res.hallazgos) {
      bloques.push({ t: "h", texto: `${h.tema}: ${ESTADO[h.estado]}` });
      for (const m of h.mensajes) bloques.push({ t: "p", texto: `${ROTULO[m.nivel]}: ${m.texto}` });
      if (h.fragmento) bloques.push({ t: "nota", texto: `Texto encontrado: ${h.fragmento}` });
      if (h.citas.length) bloques.push({ t: "cita", texto: h.citas.filter((c) => CITAS[c]).map((c) => citar(c).texto).join(" · ") });
    }
    bloques.push({ t: "h", texto: "Lo que esta revisión no evalúa" }, { t: "lista", items: def.noEvalua });
    const doc: DocumentoPdf = { titulo: def.pdf.titulo, archivo: "revision-de-contrato", bloques };
    setMsg("Armando el PDF…");
    setMsg((await descargarPdf(doc, marcaActiva(marca))) ?? "Listo: revisa tus descargas.");
  }

  const orden = res ? [...res.hallazgos].sort((a, b) => (a.mensajes.some((m) => m.nivel === "alta") ? 0 : 1) - (b.mensajes.some((m) => m.nivel === "alta") ? 0 : 1)) : [];
  const mostrar = orden.filter((h) => h.mensajes.length > 0 || h.estado === "ok");

  return (
    <div className="pr-reglas">
      <div className="pr-campo">
        <label htmlFor="pr-texto" className="pr-etiqueta">Texto del documento</label>
        <textarea id="pr-texto" rows={9} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={def.textoVacio} maxLength={120_000} aria-describedby="pr-texto-ayuda" />
        <p id="pr-texto-ayuda" className="pr-ayuda">Tu texto se revisa en este navegador y no se guarda ni se envía.</p>
      </div>
      <div className="pr-acciones">
        <button type="button" className="pr-btn" onClick={() => revisar()} disabled={texto.trim().length === 0}>
          <Icono nombre="buscar" tam={18} /> Revisar
        </button>
        <button type="button" className="pr-btn pr-btn-sec" onClick={() => archivo.current?.click()}>
          <Icono nombre="subir" tam={18} /> Subir PDF o texto
        </button>
        <input ref={archivo} type="file" accept=".pdf,.txt,application/pdf,text/plain" hidden onChange={(e) => { void subir(e.target.files?.[0]); e.target.value = ""; }} />
        {texto || pdfPendiente ? (
          <button type="button" className="pr-btn pr-btn-sec" onClick={() => { setTexto(""); setRes(null); setAviso(null); setMsg(null); setPdfPendiente(null); }}>
            Borrar
          </button>
        ) : null}
      </div>
      <p className="pr-ayuda">Los PDF se intentan leer en este dispositivo. Si no funciona, te pediremos autorización antes de enviarlo al servidor.</p>
      {pdfPendiente ? (
        <div className="pr-aviso pr-aviso-atencion">
          <p>Si continúas, enviaremos este PDF al servidor de Neife para leerlo en memoria. No se guardará.</p>
          <div className="pr-acciones">
            <button type="button" className="pr-btn" onClick={() => { void procesarPdfPendiente(); }}>Autorizar y procesar PDF</button>
            <button type="button" className="pr-btn pr-btn-sec" onClick={() => { setPdfPendiente(null); setAviso(null); setMsg("No se envió el PDF."); }}>Cancelar</button>
          </div>
        </div>
      ) : null}
      <p className="pr-estado" role="status" aria-live="polite">
        {msg}
      </p>
      {aviso ? <p className="pr-aviso pr-aviso-atencion" role="alert"><strong>Atención: </strong>{aviso}</p> : null}

      {res ? (
        <section className="pr-informe" aria-label="Informe de la revisión">
          <div className="pr-resumen-informe">
            <p className="pr-principal-etiqueta">Resultado</p>
            <p className="pr-principal-valor">{res.alta > 0 ? `${res.alta} punto${res.alta === 1 ? "" : "s"} importante${res.alta === 1 ? "" : "s"}` : res.revisar + res.falta > 0 ? "Hay puntos para revisar" : "Sin alertas"}</p>
            <p className="pr-principal-nota">{res.revisar} para revisar · {res.falta} no aparecen · {res.ok} sin alertas</p>
          </div>
          <ul className="pr-hallazgos">{mostrar.map((h) => <TarjetaHallazgo key={h.id} h={h} />)}</ul>
          <details className="pr-plegable" open>
            <summary>Lo que esta revisión no evalúa</summary>
            <ul>{def.noEvalua.map((t, i) => <li key={i}>{t}</li>)}</ul>
          </details>
          <div className="pr-acciones">
            <button type="button" className="pr-btn" onClick={pdf}><Icono nombre="descargar" tam={18} /> Descargar informe en PDF</button>
          </div>
          <p className="pr-ayuda">Para generar el PDF, el informe se envía al servidor de Neife, se procesa en memoria y no se guarda.</p>
        </section>
      ) : null}
    </div>
  );
}

const ROTULO_NIVEL_BANDERA = { alta: "Alta", media: "Media", baja: "Baja" } as const;
const RIESGO = { alta: "alto", media: "medio", baja: "bajo" } as const;
const NIVEL_TEXTO = { "sin-datos": "Responde para ver el resultado", bajo: "Riesgo bajo con lo que respondiste", medio: "Hay señales a revisar", alto: "Hay señales de riesgo alto" } as const;

function Preguntas({ def }: { def: Extract<DefReglas, { modo: "preguntas" }> }) {
  const [resp, setResp] = useState<Record<string, boolean | undefined>>({});
  const [noSe, setNoSe] = useState<Record<string, boolean>>({});
  const [marca] = useMarca();
  const [msg, setMsg] = useState<string | null>(null);
  const r = evaluarBanderas(resp, def.preguntas);

  function poner(id: string, v: "si" | "no" | "nose") {
    setResp((p) => ({ ...p, [id]: v === "nose" ? undefined : v === "si" }));
    setNoSe((p) => ({ ...p, [id]: v === "nose" }));
  }
  async function pdf() {
    const bloques: Bloque[] = [{ t: "cifra", etiqueta: "Resultado", valor: NIVEL_TEXTO[r.nivel], nota: `${r.activadas.length} ${r.activadas.length === 1 ? "señal activada" : "señales activadas"} de ${r.respondidas} preguntas respondidas` }];
    for (const p of r.activadas) bloques.push({ t: "h", texto: `${p.pregunta} (${ROTULO_NIVEL_BANDERA[p.nivel]})` }, { t: "p", texto: p.porque }, { t: "p", texto: `Qué hacer: ${p.que_hacer}` });
    const porAveriguar = def.preguntas.filter((p) => noSe[p.id]);
    if (porAveriguar.length) bloques.push({ t: "h", texto: "Por averiguar" }, { t: "lista", items: porAveriguar.map((p) => p.pregunta) });
    bloques.push({ t: "aviso", texto: "Orientación general, no asesoría jurídica. Un estudio de títulos de un abogado es la revisión completa." });
    setMsg("Armando el PDF…");
    setMsg((await descargarPdf({ titulo: def.pdf.titulo, archivo: "banderas-rojas", bloques }, marcaActiva(marca))) ?? "Listo: revisa tus descargas.");
  }

  return (
    <div className="pr-reglas">
      <ol className="pr-preguntas">
        {def.preguntas.map((p) => {
          const v = noSe[p.id] ? "nose" : resp[p.id] === true ? "si" : resp[p.id] === false ? "no" : "";
          return (
            <li key={p.id}>
              <fieldset>
                <legend>{p.pregunta}</legend>
                <div className="pr-radios">
                  {(["si", "no", "nose"] as const).map((o) => (
                    <label key={o} className={v === o ? "pr-radio-on" : undefined}>
                      <input type="radio" name={`q-${p.id}`} value={o} checked={v === o} onChange={() => poner(p.id, o)} />
                      {o === "si" ? "Sí" : o === "no" ? "No" : "No sé"}
                    </label>
                  ))}
                </div>
                {resp[p.id] === true ? (
                  <div className={`pr-bandera pr-bandera-${p.nivel}`}>
                    <p><strong>Riesgo {RIESGO[p.nivel]}. </strong>{p.porque}</p>
                    <p><strong>Qué hacer: </strong>{p.que_hacer}</p>
                    {p.prueba ? <p className="pr-ayuda">Cómo comprobarlo: {p.prueba}</p> : null}
                    {p.cita && CITAS[p.cita] ? <PanelCitas ids={[p.cita]} /> : null}
                  </div>
                ) : null}
                {noSe[p.id] ? <p className="pr-ayuda">Anótalo como pendiente: averígualo antes de comprar.</p> : null}
              </fieldset>
            </li>
          );
        })}
      </ol>
      <section className={`pr-resumen-banderas pr-nivel-${r.nivel}`} role="status" aria-live="polite">
        <p className="pr-principal-etiqueta">{r.respondidas} de {r.total} respondidas</p>
        <p className="pr-principal-valor">{NIVEL_TEXTO[r.nivel]}</p>
        <p className="pr-principal-nota">{r.activadas.length} {r.activadas.length === 1 ? "señal activada" : "señales activadas"}</p>
      </section>
      <div className="pr-acciones">
        <button type="button" className="pr-btn" onClick={pdf} disabled={r.respondidas === 0}><Icono nombre="descargar" tam={18} /> Descargar PDF</button>
        <button type="button" className="pr-btn pr-btn-sec" onClick={() => { setResp({}); setNoSe({}); }}>Reiniciar</button>
      </div>
      <p className="pr-ayuda">Para generar el PDF, tus respuestas se envían al servidor de Neife, se procesan en memoria y no se guardan.</p>
      <p className="pr-estado" role="status" aria-live="polite">{msg}</p>
    </div>
  );
}

const SEMAFORO = { habitual: "Habitual", cuidado: "Con cuidado", evitar: "Evitar" } as const;

function Guia({ def }: { def: Extract<DefReglas, { modo: "guia" }> }) {
  const porSeccion = (id: string): ItemGuia[] => def.items.filter((i) => i.seccion === id);
  return (
    <div className="pr-reglas">
      {def.secciones.map((s) => (
        <section key={s.id} className="pr-guia-seccion">
          <h2>{s.titulo}</h2>
          {s.bajada ? <p className="pr-ayuda">{s.bajada}</p> : null}
          <ul className="pr-guia">
            {porSeccion(s.id).map((i) => (
              <li key={i.id} className={`pr-semaforo pr-semaforo-${i.semaforo}`}>
                <p className="pr-semaforo-fila"><span className="pr-chip">{SEMAFORO[i.semaforo]}</span> <strong>{i.texto}</strong></p>
                <p>{i.porque}</p>
                {i.cita && CITAS[i.cita] ? <PanelCitas ids={[i.cita]} /> : null}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="pr-aviso pr-aviso-info"><strong>Dato: </strong>Pide solo lo que vas a usar, guarda cada documento con acceso limitado y fija cuándo lo eliminarás. En la herramienta «Validación y datos del postulante» tienes el consentimiento listo.</p>
    </div>
  );
}

export function MotorReglas({ def }: { def: DefReglas }) {
  if (def.modo === "texto") return <ReglasTexto def={def} />;
  if (def.modo === "preguntas") return <Preguntas def={def} />;
  return <Guia def={def} />;
}
