"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icono } from "@/components/Iconos";
import type { LibroAsistente, Resultado as Res, Respuestas } from "@/lib/libros/tipos";
import { fechaLegible, hoyChile, pesosCL } from "@/lib/libros/fechas";
import { textoResumen } from "@/lib/libros/resumen";
import { VIAS } from "@/lib/libros/instituciones";
import { AVISO_LEGAL, PIE_CONFIANZA, REVISION } from "@/lib/libros/contenido";
import { EMERGENCIA } from "@/lib/libros/urgencia";
import { infoLibro } from "@/lib/libros/catalogo";
import { copiarTexto, descargarTexto, imprimirTexto } from "./util";
import { PanelDocumentos } from "./PanelDocumentos";

type Pestana = "resumen" | "plazos" | "pruebas" | "documentos" | "donde" | "comparar" | "confianza";
const TIPO_PLAZO = { limite: "Plazo para actuar", prescripcion: "Prescripción", hito: "Fecha clave" } as const;

type Props = { res: Res; respuestas: Respuestas; libro: LibroAsistente; origen: "servidor" | "dispositivo"; correo?: string; alReiniciar: () => void };

/** Resultado: el «libro abierto» con sus capítulos. Todo lo que se ve se calculó con reglas fijas, sin IA. */
export function Resultado({ res, respuestas, libro, origen, correo, alReiniciar }: Props) {
  const [tab, setTab] = useState<Pestana>("resumen");
  const [aviso, setAviso] = useState("");
  const hoy = useMemo(() => hoyChile(), []);
  const titulo = infoLibro(libro)?.titulo ?? libro;
  const hayPlazoUrgente = res.plazos.some((p) => p.tipo === "limite" && (p.tono === "urgente" || p.tono === "vencido"));
  const [tengo, setTengo] = useState<Record<string, boolean>>(() => Object.fromEntries(res.pruebas.map((p) => [p.id, p.tengo])));
  const resumenTexto = useMemo(() => textoResumen(res, hoy), [res, hoy]);

  const pestanas: { id: Pestana; nombre: string; punto?: boolean }[] = [
    { id: "resumen", nombre: "Resumen" },
    { id: "plazos", nombre: "Plazos", punto: hayPlazoUrgente },
    { id: "pruebas", nombre: "Pruebas" },
    { id: "documentos", nombre: "Documentos" },
    { id: "donde", nombre: "Dónde ir" },
    ...(res.escenarios.length ? [{ id: "comparar" as Pestana, nombre: "Comparar" }] : []),
    { id: "confianza", nombre: "Confianza" },
  ];

  async function copiar() {
    setAviso((await copiarTexto(resumenTexto)) ? "Resumen copiado." : "No se pudo copiar. Usa «Descargar».");
  }
  const faltan = res.pruebas.filter((p) => !tengo[p.id]);
  const tieneAlgo = res.pruebas.filter((p) => tengo[p.id]).length;

  return (
    <div className="lb-res">
      <div className="lb-res-cab">
        <p className="lb-etiqueta">Tu orientación · Libro {titulo}</p>
        <h1>{res.situacion}</h1>
        <p className="lb-chica">Guía general, no asesoría legal. {origen === "dispositivo" ? "Se calculó en tu dispositivo." : "Se calculó en nuestro servidor y no se guardó."}</p>
      </div>

      <div role="tablist" aria-label="Capítulos" className="lb-tabs">
        {pestanas.map((p) => (
          <button key={p.id} role="tab" type="button" className="lb-tab" aria-selected={tab === p.id} id={`lb-t-${p.id}`} aria-controls={`lb-p-${p.id}`} onClick={() => setTab(p.id)}>
            {p.nombre}{p.punto ? <span className="lb-punto" aria-label="con alerta" /> : null}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`lb-p-${tab}`} aria-labelledby={`lb-t-${tab}`} className="lb-panel" key={tab}>
        {tab === "resumen" ? (
          <>
            {res.emergencia ? <p className="lb-emergencia" role="alert">{EMERGENCIA}</p> : null}
            {!res.emergencia && hayPlazoUrgente ? (
              <div className="lb-banner" role="alert">
                <strong>Hay un plazo cercano o que puede haber vencido.</strong>
                Revísalo hoy y busca asesoría lo antes posible.
                <br /><button type="button" className="btn btn-secundario btn-chico" onClick={() => setTab("plazos")}>Ver plazos</button>
              </div>
            ) : null}
            {res.resumen.length ? <div className="lb-resumen">{res.resumen.map((t) => <p key={t}>{t}</p>)}</div> : null}
            {res.alertas.length ? (
              <ul className="lb-alertas">{res.alertas.map((a) => <li key={a.id}><Icono nombre="alerta" tam={18} /><span>{a.texto}</span></li>)}</ul>
            ) : null}
            <section className="lb-bloque lb-favor" aria-label="Te favorece">
              <h2><Icono nombre="check" tam={20} /> Te favorece</h2>
              {res.favor.length ? <ul className="lb-lista">{res.favor.map((h) => <li key={h.id}>{h.texto}{h.norma ? <span className="lb-norma">{h.norma}</span> : null}</li>)}</ul> : <p className="lb-vacio">Con lo que respondiste no encontramos puntos claros a tu favor. Un abogado puede revisar más detalles.</p>}
            </section>
            <section className="lb-bloque lb-contra" aria-label="Podría perjudicarte">
              <h2><Icono nombre="alerta" tam={20} /> Podría perjudicarte</h2>
              {res.contra.length ? <ul className="lb-lista">{res.contra.map((h) => <li key={h.id}>{h.texto}{h.norma ? <span className="lb-norma">{h.norma}</span> : null}</li>)}</ul> : <p className="lb-vacio">No encontramos riesgos claros con lo que respondiste. Eso no significa que no existan.</p>}
            </section>
            {res.calculo ? (
              <section className="lb-bloque" aria-label={res.calculo.titulo}>
                <h2><Icono nombre="lista" tam={20} /> {res.calculo.titulo}</h2>
                <Tabla lineas={res.calculo.lineas} total={res.calculo.total} />
                {res.calculo.alternativo ? (
                  <>
                    <h3 style={{ marginTop: 16, fontSize: "1.2rem" }}>{res.calculo.alternativo.titulo}</h3>
                    <Tabla lineas={res.calculo.alternativo.lineas} total={res.calculo.alternativo.total} />
                  </>
                ) : null}
                <ul className="lb-lista" style={{ marginTop: 10 }}>{res.calculo.avisos.map((a) => <li key={a} className="lb-chica">{a}</li>)}</ul>
              </section>
            ) : null}
            <section aria-label="Qué hacer ahora">
              <h2>Qué hacer ahora</h2>
              {res.acciones.length ? (
                <ol className="lb-pasos" style={{ marginTop: 10 }}>
                  {res.acciones.map((a) => <li key={a.id}><span className="lb-cuando">{a.cuando}</span><br />{a.texto}</li>)}
                </ol>
              ) : <p className="lb-vacio">Reúne tus documentos y consulta en un organismo público.</p>}
            </section>
          </>
        ) : null}

        {tab === "plazos" ? (
          <>
            <p className="lb-datos">Estos plazos se calculan con las fechas que diste. No cuentan feriados, así que la fecha real puede ser un poco posterior: no esperes al último día.</p>
            {res.plazos.length ? (
              <ul className="lb-plazos">
                {res.plazos.map((p) => (
                  <li key={p.id} className="lb-plazo" data-tono={p.tono} data-tipo={p.tipo}>
                    <span className="lb-plazo-tipo">{TIPO_PLAZO[p.tipo]}</span>
                    <div className="lb-plazo-texto">{p.texto}</div>
                    <strong>{p.titulo}</strong>
                    <p>{p.tipo === "limite" ? "Hasta el" : p.tipo === "prescripcion" ? "Desde el" : "Fecha"} <b>{fechaLegible(p.fecha)}</b></p>
                    <p className="lb-chica">{p.base}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="lb-vacio">No pudimos calcular plazos con lo que respondiste. Si tienes una fecha clave (despido, compra, notificación), empieza de nuevo y agrégala.</p>}
          </>
        ) : null}

        {tab === "pruebas" ? (
          <>
            <p className="lb-datos">Reunir respaldos desde hoy sirve para cualquier camino que elijas. Marca lo que ya tienes (no se guarda).</p>
            {res.alertas.length ? <ul className="lb-alertas">{res.alertas.filter((a) => /respaldo|falta/i.test(a.texto)).map((a) => <li key={a.id}><Icono nombre="alerta" tam={18} /><span>{a.texto}</span></li>)}</ul> : null}
            <p className="lb-etiqueta">Tienes {tieneAlgo} de {res.pruebas.length}</p>
            <ul className="lb-checks">
              {res.pruebas.map((p) => (
                <li key={p.id}>
                  <label className="lb-check" data-falta={p.clave && !tengo[p.id] ? "true" : undefined}>
                    <input type="checkbox" checked={!!tengo[p.id]} onChange={(e) => setTengo({ ...tengo, [p.id]: e.target.checked })} />
                    <span>{p.texto}{p.clave ? <em>Importante</em> : null}</span>
                  </label>
                </li>
              ))}
            </ul>
            {faltan.some((f) => f.clave) ? <p className="lb-datos">Empieza por los marcados como importantes: suelen ser los que más pesan.</p> : null}
          </>
        ) : null}

        {tab === "documentos" ? (
          <>
            <p className="lb-datos">Modelos que pueden servirte según lo que respondiste. Se completan y se generan en tu dispositivo.</p>
            {res.documentos.length ? <PanelDocumentos ids={res.documentos} respuestas={respuestas} /> : <p className="lb-vacio">Para esta situación no hay un modelo específico todavía.</p>}
            <p><Link href="/casos/libros/documentos">Ver todos los modelos de documentos</Link></p>
          </>
        ) : null}

        {tab === "donde" ? (
          <>
            <p className="lb-datos">Estos organismos pueden ayudarte. Verifica teléfonos y direcciones en el sitio oficial antes de ir.</p>
            <ul className="lb-vias">
              {res.vias.map((id, i) => {
                const v = VIAS[id];
                if (!v) return null;
                return (
                  <li className="lb-via" key={id}>
                    <h3>{i + 1}. {v.nombre} {v.gratis ? <span className="lb-etq">Gratis</span> : null}</h3>
                    <p>{v.paraQue}</p>
                    <p><b>Cuándo:</b> {v.cuando}</p>
                    {v.lleva.length ? <><p><b>Qué llevar:</b></p><ul>{v.lleva.map((x) => <li key={x}>{x}</li>)}</ul></> : null}
                    {v.url || v.fono ? (
                      <div className="lb-enlaces">
                        {v.fono && /^[\d ]+$/.test(v.fono) ? <a className="btn btn-primario" href={`tel:${v.fono.replace(/\s/g, "")}`}><Icono nombre="telefono" tam={16} /> {v.fono}</a> : v.fono ? <span className="lb-etq">Fono {v.fono}</span> : null}
                        {v.url ? <a className="btn btn-secundario" href={v.url} target="_blank" rel="noopener noreferrer"><Icono nombre="externo" tam={16} /> Sitio oficial</a> : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </>
        ) : null}

        {tab === "comparar" ? (
          <>
            <p className="lb-datos">Comparar caminos no significa que uno sea el correcto: cada persona pesa distinto el tiempo, el costo y el riesgo.</p>
            {res.escenarios.map((e) => (
              <section className="lb-escenario" key={e.id} aria-label={e.titulo}>
                <h3>{e.titulo}</h3>
                <p className="lb-datos">{e.intro}</p>
                {e.nota ? <p className="lb-banner">{e.nota}</p> : null}
                <div className="lb-opciones">
                  {e.opciones.map((o) => (
                    <article className="lb-opcion" key={o.nombre}>
                      <h4>{o.nombre}</h4>
                      <p className="lb-encaja">Encaja si: {o.encaja}</p>
                      <div><h5>A favor</h5><ul>{o.pros.map((x) => <li key={x}>{x}</li>)}</ul></div>
                      <div><h5>En contra</h5><ul>{o.contras.map((x) => <li key={x}>{x}</li>)}</ul></div>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </>
        ) : null}

        {tab === "confianza" ? (
          <>
            <section className="lb-bloque" aria-label="Cómo se calculó">
              <h2>Cómo se calculó esto</h2>
              <ul className="lb-lista">
                <li>Con reglas fijas escritas a partir de las normas citadas. No usa inteligencia artificial ni chatbot.</li>
                <li>{origen === "dispositivo" ? "Se calculó en tu dispositivo." : "Tus respuestas viajaron a nuestro servidor solo para calcular y no se guardaron."}</li>
                {PIE_CONFIANZA.map((t) => <li key={t}>{t}</li>)}
              </ul>
            </section>
            <section aria-label="Normas">
              <h2>Normas en que se basa</h2>
              {res.fuentes.length ? (
                <ul className="lb-fuentes" style={{ marginTop: 10 }}>
                  {res.fuentes.map((f) => (
                    <li key={f.clave}>
                      <a href={f.url} target="_blank" rel="noopener noreferrer">{f.nombre}</a>
                      <small>{f.detalle}</small>
                    </li>
                  ))}
                </ul>
              ) : <p className="lb-vacio">Este resultado no cita normas específicas.</p>}
            </section>
            <section className="lb-bloque" aria-label="Estado de la revisión">
              <h2>Estado de la revisión</h2>
              <p className="lb-datos">Reglas preparadas el {fechaLegible(REVISION.fecha)}. {REVISION.revisadoPorAbogado ? "Revisadas por un abogado." : "Aún no han sido revisadas por un abogado: úsalas como orientación y confírmalas antes de decidir."}</p>
              {correo ? <p className="lb-datos">¿Viste un error? <a href={`mailto:${correo}?subject=Error%20en%20libro%20${encodeURIComponent(titulo)}`}>Avísanos</a>.</p> : null}
            </section>
            <p className="lb-aviso-legal">{AVISO_LEGAL}</p>
            <p><Link href="/casos/libros/datos">Cómo tratamos tu información</Link></p>
          </>
        ) : null}
      </div>

      <div className="lb-pie-res">
        <button type="button" className="btn btn-primario" onClick={() => imprimirTexto(`Orientación ${titulo}`, resumenTexto)}><Icono nombre="informe" tam={17} /> Imprimir o guardar PDF</button>
        <button type="button" className="btn btn-secundario" onClick={() => descargarTexto(`Orientacion ${titulo}`, resumenTexto)}><Icono nombre="descargar" tam={17} /> Descargar</button>
        <button type="button" className="btn btn-secundario" onClick={copiar}><Icono nombre="copiar" tam={17} /> Copiar resumen</button>
        <button type="button" className="btn btn-claro" onClick={alReiniciar}>Empezar de nuevo</button>
      </div>
      {aviso ? <p className="lb-chica" role="status">{aviso}</p> : null}
      <p className="lb-aviso-legal" style={{ marginTop: 0 }}>{AVISO_LEGAL} Esta pantalla no se guarda: si quieres conservarla, descarga o imprime el resumen.</p>
      <p className="lb-chica"><Link href="/casos/libros">← Volver a la biblioteca</Link></p>
    </div>
  );
}

function Tabla({ lineas, total }: { lineas: { concepto: string; monto: number; detalle: string }[]; total: number }) {
  if (!lineas.length) return <p className="lb-vacio">Con tus datos no hay montos por indemnización; solo corresponde lo adeudado.</p>;
  return (
    <table className="lb-tabla">
      <tbody>
        {lineas.map((l) => <tr key={l.concepto}><td>{l.concepto}<small>{l.detalle}</small></td><td>{pesosCL(l.monto)}</td></tr>)}
        <tr className="lb-total"><td>Total referencial</td><td>{pesosCL(total)}</td></tr>
      </tbody>
    </table>
  );
}
