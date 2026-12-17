"use client";

import { useState } from "react";
import { Icono } from "@/components/Iconos";
import { logoDesdeArchivo } from "./descargas";
import { useMarca } from "./hooks";

/** Datos del corredor que salen en el encabezado de todos sus PDF. Se guardan solo en este navegador. */
export function MarcaEditor() {
  const [m, set, borrar] = useMarca();
  const [error, setError] = useState<string | null>(null);
  return (
    <section className="pr-marca" aria-labelledby="pr-marca-t">
      <h2 id="pr-marca-t">Tu marca en los PDF</h2>
      <p className="pr-ayuda">Se guarda solo en este navegador y aparece en el encabezado de todos los PDF que descargues aquí.</p>
      <div className="pr-datos-grid">
        <div className="pr-campo"><label className="pr-etiqueta" htmlFor="mc-n">Nombre o empresa</label><input id="mc-n" value={m.nombre} maxLength={80} onChange={(e) => set({ nombre: e.target.value })} autoComplete="organization" /></div>
        <div className="pr-campo"><label className="pr-etiqueta" htmlFor="mc-t">Teléfono</label><input id="mc-t" inputMode="tel" value={m.telefono} maxLength={30} onChange={(e) => set({ telefono: e.target.value })} autoComplete="tel" /></div>
        <div className="pr-campo"><label className="pr-etiqueta" htmlFor="mc-c">Correo</label><input id="mc-c" type="email" value={m.correo} maxLength={120} onChange={(e) => set({ correo: e.target.value })} autoComplete="email" /></div>
        <div className="pr-campo">
          <span className="pr-etiqueta">Logo (PNG o JPG)</span>
          <div className="pr-logo">
            {m.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={m.logo} alt="Vista previa de tu logo" />
            ) : null}
            <label className="pr-btn pr-btn-sec"><Icono nombre="subir" tam={18} /> {m.logo ? "Cambiar logo" : "Subir logo"}
              <input type="file" accept="image/png,image/jpeg" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; try { setError(null); set({ logo: await logoDesdeArchivo(f) }); } catch (er) { setError(er instanceof Error ? er.message : "No se pudo cargar el logo."); } }} />
            </label>
            {m.logo ? <button type="button" className="pr-btn-texto" onClick={() => set((a) => { const { logo: _l, ...resto } = a; return resto; })}>Quitar logo</button> : null}
          </div>
          {error ? <p className="pr-aviso pr-aviso-atencion" role="alert">{error}</p> : null}
        </div>
      </div>
      <button type="button" className="pr-btn-texto" onClick={borrar}>Borrar mi marca</button>
    </section>
  );
}
