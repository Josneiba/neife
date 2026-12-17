"use client";

import { useId } from "react";
import { DIVISION } from "@/lib/propiedades/herramientas/datos";
import { COMUNAS } from "@/lib/propiedades/herramientas/datos";
import { miles } from "@/lib/propiedades/herramientas/formato";
import type { Campo } from "@/lib/propiedades/herramientas/tipos";

export type Valores = Record<string, unknown>;

export function visible(c: Campo, valores: Valores): boolean {
  if (!c.visibleSi) return true;
  const v = valores[c.visibleSi.campo];
  const igual = c.visibleSi.igual;
  return Array.isArray(igual) ? igual.includes(String(v)) : v === igual;
}

type Props = { campo: Campo; valor: unknown; alCambiar: (v: unknown) => void; valoresPadre?: Valores };

export function CampoUI({ campo, valor, alCambiar, valoresPadre }: Props) {
  const id = useId();
  const ayudaId = campo.ayuda ? `${id}-ayuda` : undefined;
  const etiqueta = (
    <label htmlFor={id} className="pr-etiqueta">
      {campo.etiqueta}
      {campo.opcional ? <span className="pr-opcional"> (opcional)</span> : null}
    </label>
  );
  const ayuda = campo.ayuda ? (
    <p id={ayudaId} className="pr-ayuda">
      {campo.ayuda}
    </p>
  ) : null;

  switch (campo.tipo) {
    case "pesos":
      return (
        <div className="pr-campo">
          {etiqueta}
          <div className="pr-entrada pr-entrada-prefijo">
            <span aria-hidden="true">$</span>
            <input id={id} inputMode="numeric" autoComplete="off" value={String(valor ?? "")} onChange={(e) => alCambiar(miles(e.target.value))} aria-describedby={ayudaId} placeholder="0" />
          </div>
          {ayuda}
        </div>
      );
    case "numero":
    case "entero":
    case "porcentaje": {
      const sufijo = campo.tipo === "porcentaje" ? "%" : campo.sufijo;
      return (
        <div className="pr-campo">
          {etiqueta}
          <div className="pr-entrada pr-entrada-sufijo">
            <input id={id} inputMode={campo.tipo === "entero" ? "numeric" : "decimal"} autoComplete="off" value={String(valor ?? "")} onChange={(e) => alCambiar(e.target.value.replace(/[^\d.,]/g, ""))} aria-describedby={ayudaId} />
            {sufijo ? <span aria-hidden="true">{sufijo}</span> : null}
          </div>
          {ayuda}
        </div>
      );
    }
    case "opcion":
      return (
        <div className="pr-campo">
          {etiqueta}
          <select id={id} value={String(valor ?? "")} onChange={(e) => alCambiar(e.target.value)} aria-describedby={ayudaId}>
            {campo.defecto === undefined ? <option value="">Elige una opción</option> : null}
            {campo.opciones.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.texto}
              </option>
            ))}
          </select>
          {ayuda}
        </div>
      );
    case "si_no":
      return (
        <div className="pr-campo pr-campo-check">
          <input id={id} type="checkbox" checked={valor === true} onChange={(e) => alCambiar(e.target.checked)} aria-describedby={ayudaId} />
          <label htmlFor={id}>{campo.etiqueta}</label>
          {ayuda}
        </div>
      );
    case "fecha":
      return (
        <div className="pr-campo">
          {etiqueta}
          <input id={id} type="date" value={String(valor ?? "")} onChange={(e) => alCambiar(e.target.value)} aria-describedby={ayudaId} />
          {ayuda}
        </div>
      );
    case "comuna":
      return (
        <div className="pr-campo">
          {etiqueta}
          <select id={id} value={String(valor ?? "")} onChange={(e) => alCambiar(e.target.value)} aria-describedby={ayudaId}>
            <option value="">Elige tu comuna</option>
            {DIVISION.regiones.map((r) => (
              <optgroup key={r.id} label={r.corto}>
                {COMUNAS.filter((c) => c.regionId === r.id)
                  .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          {ayuda}
        </div>
      );
    case "texto":
      return (
        <div className="pr-campo">
          {etiqueta}
          {campo.multilinea ? (
            <textarea id={id} rows={3} maxLength={campo.max} value={String(valor ?? "")} onChange={(e) => alCambiar(e.target.value)} placeholder={campo.marcador} aria-describedby={ayudaId} />
          ) : (
            <input id={id} type="text" maxLength={campo.max} value={String(valor ?? "")} onChange={(e) => alCambiar(e.target.value)} placeholder={campo.marcador} autoComplete="off" aria-describedby={ayudaId} />
          )}
          {ayuda}
        </div>
      );
    case "filas": {
      const filas = (Array.isArray(valor) ? valor : []) as Valores[];
      const cambiarFila = (i: number, col: string, v: unknown) => alCambiar(filas.map((f, j) => (j === i ? { ...f, [col]: v } : f)));
      return (
        <fieldset className="pr-filas">
          <legend className="pr-etiqueta">{campo.etiqueta}</legend>
          {filas.map((fila, i) => (
            <div key={i} className="pr-fila" role="group" aria-label={`${campo.etiqueta} ${i + 1}`}>
              <p className="pr-fila-titulo">{i + 1}</p>
              <div className="pr-fila-campos">
                {campo.columnas.map((col) => {
                  const ctx = { ...(valoresPadre ?? {}), ...fila };
                  if (!visible(col, ctx)) return null;
                  return <CampoUI key={col.id} campo={col} valor={fila[col.id]} alCambiar={(v) => cambiarFila(i, col.id, v)} valoresPadre={valoresPadre} />;
                })}
              </div>
              {filas.length > campo.min ? (
                <button type="button" className="pr-btn-texto" onClick={() => alCambiar(filas.filter((_, j) => j !== i))} aria-label={`Quitar ${campo.etiqueta.toLowerCase()} ${i + 1}`}>
                  Quitar
                </button>
              ) : null}
            </div>
          ))}
          {filas.length < campo.max ? (
            <button type="button" className="pr-btn pr-btn-sec" onClick={() => alCambiar([...filas, {}])}>
              {campo.textoAgregar ?? "Agregar"}
            </button>
          ) : null}
        </fieldset>
      );
    }
  }
}
