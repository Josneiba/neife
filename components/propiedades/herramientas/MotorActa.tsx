"use client";

import { useState } from "react";
import type { DefActa } from "@/lib/propiedades/herramientas/tipos";
import { Icono } from "@/components/Iconos";
import { useAlmacen } from "./almacen";

type Estado = { direccion: string; arrendador: string; arrendatario: string; fecha: string; llaves: string; luz: string; agua: string; gas: string; estados: Record<string, string>; notas: Record<string, string> };
const VACIO: Estado = { direccion: "", arrendador: "", arrendatario: "", fecha: "", llaves: "", luz: "", agua: "", gas: "", estados: {}, notas: {} };
const OPCIONES = [["", "Sin revisar"], ["bueno", "Bueno"], ["regular", "Regular"], ["malo", "Con daño"], ["na", "No aplica"]] as const;
const TEXTO_ESTADO: Record<string, string> = Object.fromEntries(OPCIONES);

export function MotorActa({ def }: { def: DefActa }) {
  const [e, cambiar, reiniciar] = useAlmacen<Estado>("neife:prop:acta:v1", VACIO);
  const [fotos, setFotos] = useState<Record<string, string[]>>({});

  function foto(h: string, f: File | undefined) {
    if (!f || !/^image\//.test(f.type)) return;
    setFotos((p) => ({ ...p, [h]: [...(p[h] ?? []), URL.createObjectURL(f)] }));
  }
  const campo = (k: keyof Estado, etiqueta: string, tipo = "text") => (
    <div className="pr-campo">
      <label className="pr-etiqueta" htmlFor={`acta-${k}`}>{etiqueta}</label>
      <input id={`acta-${k}`} type={tipo} value={String(e[k] ?? "")} onChange={(ev) => cambiar({ [k]: ev.target.value } as Partial<Estado>)} maxLength={160} />
    </div>
  );

  return (
    <div className="pr-acta">
      <div className="pr-no-imprimir pr-aviso pr-aviso-info">
        <strong>Dato: </strong>Los textos se guardan en este navegador. Las fotos se quedan en tu teléfono y no se suben: al terminar, imprime o guarda como PDF para llevártelas.
      </div>
      <h2 className="pr-solo-imprimir">Acta de entrega de inmueble</h2>
      <section className="pr-acta-datos">
        {campo("direccion", "Dirección de la propiedad")}
        {campo("arrendador", "Arrendador")}
        {campo("arrendatario", "Arrendatario")}
        {campo("fecha", "Fecha de entrega", "date")}
        {campo("llaves", "Llaves entregadas (cantidad)")}
        {campo("luz", "Medidor de luz (lectura)")}
        {campo("agua", "Medidor de agua (lectura)")}
        {campo("gas", "Medidor de gas (lectura)")}
      </section>

      {def.habitaciones.map((h) => (
        <fieldset key={h} className="pr-acta-hab">
          <legend>{h}</legend>
          {def.elementos.map((el) => {
            const k = `${h}|${el}`;
            return (
              <div key={k} className="pr-acta-fila">
                <label htmlFor={`s-${k}`}>{el}</label>
                <select id={`s-${k}`} value={e.estados[k] ?? ""} onChange={(ev) => cambiar((a) => ({ ...a, estados: { ...a.estados, [k]: ev.target.value } }))} className="pr-no-imprimir">
                  {OPCIONES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                </select>
                <span className="pr-solo-imprimir">{TEXTO_ESTADO[e.estados[k] ?? ""]}</span>
              </div>
            );
          })}
          <div className="pr-campo">
            <label className="pr-etiqueta" htmlFor={`o-${h}`}>Observaciones</label>
            <textarea id={`o-${h}`} rows={2} maxLength={500} value={e.notas[h] ?? ""} onChange={(ev) => cambiar((a) => ({ ...a, notas: { ...a.notas, [h]: ev.target.value } }))} />
          </div>
          <div className="pr-fotos">
            <label className="pr-btn pr-btn-sec pr-btn-foto pr-no-imprimir">
              <Icono nombre="mas" tam={18} /> Foto de {h.toLowerCase()}
              <input type="file" accept="image/*" capture="environment" hidden onChange={(ev) => { foto(h, ev.target.files?.[0]); ev.target.value = ""; }} />
            </label>
            {(fotos[h] ?? []).map((u, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={u} alt={`Foto ${i + 1}: ${h}`} />
            ))}
          </div>
        </fieldset>
      ))}

      <div className="pr-firmas pr-solo-imprimir">
        <div><span /> Arrendador</div>
        <div><span /> Arrendatario</div>
      </div>

      <div className="pr-acciones pr-no-imprimir">
        <button type="button" className="pr-btn" onClick={() => window.print()}><Icono nombre="descargar" tam={18} /> Imprimir o guardar como PDF</button>
        <button type="button" className="pr-btn pr-btn-sec" onClick={() => { if (window.confirm("¿Borrar todos los datos del acta?")) { reiniciar(); setFotos({}); } }}>Empezar de nuevo</button>
      </div>
    </div>
  );
}
