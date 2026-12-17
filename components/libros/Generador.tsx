"use client";

import { useMemo, useState } from "react";
import { Icono } from "@/components/Iconos";
import { generarTexto, type Plantilla } from "@/lib/libros/documentos";
import { hoyChile } from "@/lib/libros/fechas";
import { copiarTexto, descargarTexto, imprimirTexto } from "./util";

/** Formulario de una carta modelo. Todo se arma en el navegador: lo que escribes aquí no se envía a ninguna parte. */
export function Generador({ plantilla, inicial }: { plantilla: Plantilla; inicial?: Record<string, string> }) {
  const [v, setV] = useState<Record<string, string>>(inicial ?? {});
  const [aviso, setAviso] = useState("");
  const hoy = useMemo(() => hoyChile(), []);
  const texto = useMemo(() => generarTexto(plantilla, v, hoy), [plantilla, v, hoy]);

  async function copiar() {
    setAviso((await copiarTexto(texto)) ? "Copiado. Pégalo en tu correo o documento." : "No se pudo copiar: selecciona el texto y cópialo.");
  }

  return (
    <div className="lb-gen">
      <p className="lb-uso">{plantilla.uso}</p>
      <p className="lb-chica">Este documento se arma solo en tu dispositivo: nada de lo que escribes se envía. Evita datos de terceras personas.</p>
      {plantilla.campos.map((c) => {
        const id = `${plantilla.id}-${c.nombre}`;
        return (
          <div className="lb-campo" key={c.nombre}>
            <label htmlFor={id}>{c.etiqueta}{c.opcional ? " (opcional)" : ""}</label>
            {c.largo ? (
              <textarea id={id} value={v[c.nombre] ?? ""} placeholder={c.ejemplo ? `Ej.: ${c.ejemplo}` : undefined} onChange={(e) => setV({ ...v, [c.nombre]: e.target.value })} />
            ) : (
              <input id={id} value={v[c.nombre] ?? ""} placeholder={c.ejemplo ? `Ej.: ${c.ejemplo}` : undefined} autoComplete="off" onChange={(e) => setV({ ...v, [c.nombre]: e.target.value })} />
            )}
            {c.ayuda ? <span className="lb-chica">{c.ayuda}</span> : null}
          </div>
        );
      })}
      <div>
        <p className="lb-etiqueta" style={{ marginBottom: 6 }}>Vista previa</p>
        <div className="lb-vista" aria-live="polite">{texto}</div>
      </div>
      <div className="lb-fila-acciones" style={{ flexWrap: "wrap" }}>
        <button type="button" className="btn btn-primario" onClick={copiar}><Icono nombre="copiar" tam={17} /> Copiar</button>
        <button type="button" className="btn btn-secundario" onClick={() => descargarTexto(plantilla.titulo, texto)}><Icono nombre="descargar" tam={17} /> Descargar</button>
        <button type="button" className="btn btn-secundario" onClick={() => imprimirTexto(plantilla.titulo, texto)}><Icono nombre="informe" tam={17} /> Imprimir o guardar PDF</button>
      </div>
      {aviso ? <p className="lb-chica" role="status">{aviso}</p> : null}
    </div>
  );
}
