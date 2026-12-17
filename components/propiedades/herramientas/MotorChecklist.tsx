"use client";

import { useMemo, useState } from "react";
import type { Bloque, DefChecklist, DocumentoPdf } from "@/lib/propiedades/herramientas/tipos";
import { citar, CITAS } from "@/lib/propiedades/herramientas/datos";
import { Icono } from "@/components/Iconos";
import { useAlmacen } from "./almacen";
import { descargarPdf } from "./descargas";
import { marcaActiva, useMarca } from "./hooks";

type Estado = { hechos: Record<string, boolean>; notas: Record<string, string> };
const VACIO: Estado = { hechos: {}, notas: {} };

export function porcentajeAvance(def: DefChecklist, hechos: Record<string, boolean>): number {
  let total = 0;
  let hecho = 0;
  for (const g of def.grupos) for (const it of g.items) {
    const peso = it.critico ? 2 : 1;
    total += peso;
    if (hechos[it.id]) hecho += peso;
  }
  return total === 0 ? 0 : Math.round((hecho / total) * 100);
}

export function MotorChecklist({ def, titulo }: { def: DefChecklist; titulo?: string }) {
  const [estado, cambiar, reiniciar] = useAlmacen<Estado>(`neife:prop:lista:${def.clave}:v1`, VACIO);
  const [fotos, setFotos] = useState<Record<string, string[]>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [marca] = useMarca();
  const avance = useMemo(() => porcentajeAvance(def, estado.hechos), [def, estado.hechos]);
  const total = def.grupos.reduce((a, g) => a + g.items.length, 0);
  const hechos = def.grupos.reduce((a, g) => a + g.items.filter((i) => estado.hechos[i.id]).length, 0);

  function marcar(id: string, v: boolean) {
    cambiar((a) => ({ ...a, hechos: { ...a.hechos, [id]: v } }));
  }
  function agregarFoto(id: string, f: File | undefined) {
    if (!f || !/^image\//.test(f.type)) return;
    setFotos((p) => ({ ...p, [id]: [...(p[id] ?? []), URL.createObjectURL(f)] }));
  }

  async function pdf() {
    if (!def.pdf) return;
    const bloques: Bloque[] = [{ t: "cifra", etiqueta: `Avance (${def.etiquetaAvance})`, valor: `${avance} %`, nota: `${hechos} de ${total} puntos` }];
    for (const g of def.grupos) {
      bloques.push({ t: "h", texto: g.titulo });
      bloques.push({ t: "lista", items: g.items.map((i) => `${estado.hechos[i.id] ? "[Listo]" : "[Pendiente]"} ${i.texto}${i.donde ? ` (Dónde: ${i.donde})` : ""}${i.costo ? ` (Costo: ${i.costo})` : ""}${estado.notas[i.id] ? ` — Nota: ${estado.notas[i.id]}` : ""}`) });
      const alertas = g.items.filter((i) => !estado.hechos[i.id] && i.alerta);
      for (const a of alertas) bloques.push({ t: "aviso", texto: `${a.texto}: ${a.alerta}` });
    }
    bloques.push({ t: "aviso", texto: "Lista de orientación general, no asesoría jurídica." });
    const doc: DocumentoPdf = { titulo: def.pdf.titulo, subtitulo: def.pdf.subtitulo, archivo: def.clave === "p11" ? "dossier-de-compra" : `lista-${def.clave}`, bloques };
    setMsg("Armando el PDF…");
    setMsg((await descargarPdf(doc, marcaActiva(marca))) ?? "Listo: revisa tus descargas.");
  }

  return (
    <div className="pr-lista">
      <div className="pr-avance" role="group" aria-label={`Avance: ${avance} %`}>
        <div className="pr-avance-texto">
          <p>
            <strong>{avance} %</strong> {def.etiquetaAvance}
          </p>
          <p className="pr-ayuda">
            {hechos} de {total} puntos marcados. Tu avance se guarda solo en este navegador.
          </p>
        </div>
        <div className="pr-barra" role="progressbar" aria-valuenow={avance} aria-valuemin={0} aria-valuemax={100} aria-label={`Avance de ${titulo ?? "la lista"}`}>
          <span style={{ width: `${avance}%` }} />
        </div>
      </div>

      {def.grupos.map((g, gi) => {
        const listos = g.items.filter((i) => estado.hechos[i.id]).length;
        return (
          <fieldset key={gi} className="pr-grupo-lista">
            <legend>
              {g.titulo} <small>{listos} de {g.items.length}</small>
            </legend>
            {g.items.map((it) => (
              <div key={it.id} className={`pr-item${estado.hechos[it.id] ? " pr-item-hecho" : ""}`}>
                <div className="pr-item-fila">
                  <input id={`${def.clave}-${it.id}`} type="checkbox" checked={estado.hechos[it.id] === true} onChange={(e) => marcar(it.id, e.target.checked)} />
                  <label htmlFor={`${def.clave}-${it.id}`}>
                    {it.texto}
                    {it.critico ? <span className="pr-critico"> · Clave</span> : null}
                  </label>
                </div>
                {it.donde || it.costo ? (
                  <p className="pr-item-datos">
                    {it.donde ? <span>Dónde: {it.donde}</span> : null}
                    {it.costo ? <span>Costo: {it.costo}</span> : null}
                  </p>
                ) : null}
                {it.alerta && !estado.hechos[it.id] ? (
                  <p className="pr-item-alerta">
                    <strong>Ojo: </strong>
                    {it.alerta}
                  </p>
                ) : null}
                {it.cita && CITAS[it.cita] ? <p className="pr-item-cita">{citar(it.cita).texto}{citar(it.cita).verificada ? "" : " (pendiente de la biblioteca)"}</p> : null}
                {it.nota ? (
                  <div className="pr-item-nota">
                    <label htmlFor={`n-${def.clave}-${it.id}`} className="pr-ayuda">
                      Nota
                    </label>
                    <textarea id={`n-${def.clave}-${it.id}`} rows={2} maxLength={400} value={estado.notas[it.id] ?? ""} onChange={(e) => cambiar((a) => ({ ...a, notas: { ...a.notas, [it.id]: e.target.value } }))} />
                    {def.fotos ? (
                      <div className="pr-fotos">
                        <label className="pr-btn pr-btn-sec pr-btn-foto">
                          <Icono nombre="mas" tam={18} /> Foto
                          <input type="file" accept="image/*" capture="environment" onChange={(e) => agregarFoto(it.id, e.target.files?.[0])} hidden />
                        </label>
                        {(fotos[it.id] ?? []).map((u, i) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img key={i} src={u} alt={`Foto ${i + 1} de ${it.texto}`} />
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ))}
          </fieldset>
        );
      })}

      {def.fotos ? <p className="pr-ayuda">Las fotos quedan solo en tu teléfono y se pierden al cerrar la página: tómalas durante la visita y, si las necesitas, imprime o guarda la página como PDF.</p> : null}

      <div className="pr-acciones pr-no-imprimir">
        {def.pdf ? (
          <button type="button" className="pr-btn" onClick={pdf}>
            <Icono nombre="descargar" tam={18} /> Descargar PDF
          </button>
        ) : null}
        {def.fotos ? (
          <button type="button" className="pr-btn pr-btn-sec" onClick={() => window.print()}>
            Imprimir con notas y fotos
          </button>
        ) : null}
        <button type="button" className="pr-btn pr-btn-sec" onClick={() => { if (window.confirm("¿Borrar todo el avance de esta lista?")) { reiniciar(); setFotos({}); } }}>
          Reiniciar lista
        </button>
      </div>
      {def.pdf ? <p className="pr-ayuda">Para generar el PDF, el avance y las notas se envían al servidor de Neife, se procesan en memoria y no se guardan.</p> : null}
      <p className="pr-estado" role="status" aria-live="polite">
        {msg}
      </p>
    </div>
  );
}
