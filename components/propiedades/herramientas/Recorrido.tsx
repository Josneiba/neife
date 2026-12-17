"use client";

import { useCallback, useState } from "react";
import type { Bloque, DefHerramienta } from "@/lib/propiedades/herramientas/tipos";
import { Icono } from "@/components/Iconos";
import { PanelDatos } from "./PanelDatos";
import { VistaHerramienta } from "./VistaHerramienta";
import { descargarPdf } from "./descargas";
import { marcaActiva, useMarca } from "./hooks";

export type PasoRecorrido = { id: string; titulo: string; ayuda: string; def: DefHerramienta };

/** Varias herramientas en una sola pantalla, con un resumen final descargable. */
export function Recorrido({ titulo, pasos, archivo }: { titulo: string; pasos: PasoRecorrido[]; archivo: string }) {
  const [res, setRes] = useState<Record<string, { titulo: string; lineas: string[] } | null>>({});
  const [marca] = useMarca();
  const [msg, setMsg] = useState<string | null>(null);
  const alResultado = useCallback((id: string, t: string, lineas: string[] | null) => {
    setRes((p) => {
      const base = id.split("-")[0];
      const previo = p[base];
      if (!lineas && !previo) return p;
      if (lineas && previo && previo.lineas.join("|") === lineas.join("|")) return p;
      return { ...p, [base]: lineas ? { titulo: t.split(":")[0], lineas } : null };
    });
  }, []);
  const hechos = pasos.filter((p) => res[p.id]).length;

  async function pdf() {
    const bloques: Bloque[] = [{ t: "aviso", texto: "Resumen de orientación general armado con los datos que ingresaste. No es asesoría jurídica, tributaria ni financiera." }];
    for (const p of pasos) {
      const r = res[p.id];
      if (!r) continue;
      bloques.push({ t: "h", texto: p.titulo }, { t: "lista", items: r.lineas });
    }
    setMsg("Armando el PDF…");
    setMsg((await descargarPdf({ titulo, subtitulo: "Resumen de mi recorrido", archivo, bloques }, marcaActiva(marca))) ?? "Listo: revisa tus descargas.");
  }

  return (
    <div className="pr-recorrido">
      <PanelDatos />
      <ol className="pr-pasos">
        {pasos.map((p, i) => (
          <li key={p.id}>
            <details className="pr-paso" open={i === 0}>
              <summary>
                <span className="pr-paso-n" aria-hidden="true">{i + 1}</span>
                <span><strong>{p.titulo}</strong><small>{p.ayuda}</small></span>
                {res[p.id] ? <span className="pr-chip">Con resultado</span> : null}
              </summary>
              <div className="pr-paso-cuerpo"><VistaHerramienta def={p.def} id={p.id} titulo={p.titulo} compacto alResultado={alResultado} /></div>
            </details>
          </li>
        ))}
      </ol>
      <div className="pr-acciones pr-recorrido-fin">
        <p>{hechos} de {pasos.length} pasos con resultado</p>
        <button type="button" className="pr-btn" onClick={pdf} disabled={hechos === 0}><Icono nombre="descargar" tam={18} /> Descargar resumen en PDF</button>
      </div>
      <p className="pr-ayuda">Para generar el PDF, el resumen de tus resultados se envía al servidor de Neife, se procesa en memoria y no se guarda.</p>
      <p className="pr-estado" role="status" aria-live="polite">{msg}</p>
    </div>
  );
}
