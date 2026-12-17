"use client";

import { COMUNAS, DIVISION } from "@/lib/propiedades/herramientas/datos";
import { leerNumero, miles } from "@/lib/propiedades/herramientas/formato";
import { useDatosPropiedad } from "./hooks";

/** Datos que se comparten entre herramientas: se escriben una vez y se guardan solo en este navegador. */
export function PanelDatos({ abierto }: { abierto?: boolean }) {
  const [d, set, borrar] = useDatosPropiedad();
  return (
    <details className="pr-plegable pr-datos" open={abierto}>
      <summary>Mis datos de la propiedad (se reutilizan en las herramientas)</summary>
      <div className="pr-datos-grid">
        <div className="pr-campo">
          <label className="pr-etiqueta" htmlFor="pd-comuna">Comuna</label>
          <select id="pd-comuna" value={d.comuna} onChange={(e) => set({ comuna: e.target.value })}>
            <option value="">Elige tu comuna</option>
            {DIVISION.regiones.map((r) => (
              <optgroup key={r.id} label={r.corto}>
                {COMUNAS.filter((c) => c.regionId === r.id).sort((a, b) => a.nombre.localeCompare(b.nombre, "es")).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </optgroup>
            ))}
          </select>
        </div>
        <div className="pr-campo">
          <label className="pr-etiqueta" htmlFor="pd-tipo">Tipo</label>
          <select id="pd-tipo" value={d.tipo} onChange={(e) => set({ tipo: e.target.value as typeof d.tipo })}>
            <option value="">Sin indicar</option>
            <option value="casa">Casa</option>
            <option value="departamento">Departamento</option>
            <option value="otro">Otro</option>
          </select>
        </div>
        <div className="pr-campo">
          <label className="pr-etiqueta" htmlFor="pd-precio">Precio</label>
          <div className="pr-entrada pr-entrada-prefijo"><span aria-hidden="true">$</span><input id="pd-precio" inputMode="numeric" value={d.precio ? miles(String(d.precio)) : ""} onChange={(e) => set({ precio: leerNumero(e.target.value) })} /></div>
        </div>
        <div className="pr-campo">
          <label className="pr-etiqueta" htmlFor="pd-renta">Renta mensual</label>
          <div className="pr-entrada pr-entrada-prefijo"><span aria-hidden="true">$</span><input id="pd-renta" inputMode="numeric" value={d.renta ? miles(String(d.renta)) : ""} onChange={(e) => set({ renta: leerNumero(e.target.value) })} /></div>
        </div>
        <div className="pr-campo">
          <label className="pr-etiqueta" htmlFor="pd-sup">Superficie</label>
          <div className="pr-entrada pr-entrada-sufijo"><input id="pd-sup" inputMode="decimal" value={d.superficie ?? ""} onChange={(e) => set({ superficie: leerNumero(e.target.value) })} /><span aria-hidden="true">m²</span></div>
        </div>
      </div>
      <button type="button" className="pr-btn-texto" onClick={borrar}>Borrar estos datos</button>
    </details>
  );
}
