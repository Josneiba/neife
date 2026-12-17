"use client";

import { useId, useState } from "react";
import { fechaLarga } from "@/lib/propiedades/herramientas/formato";
import type { Salida } from "@/lib/propiedades/herramientas/tipos";
import { Icono } from "@/components/Iconos";
import { PanelCitas, PanelParametros } from "./Respaldo";
import { copiar, descargarIcs, descargarPdf } from "./descargas";
import { marcaActiva, useMarca } from "./hooks";

const ROTULO_NIVEL = { info: "Dato", atencion: "Atención", alerta: "Importante" } as const;

export function Resultado({ salida, textoPdf, compacto }: { salida: Salida; textoPdf?: string; compacto?: boolean }) {
  const [abierto, setAbierto] = useState(false);
  const [estado, setEstado] = useState<string | null>(null);
  const [copiada, setCopiada] = useState<number | null>(null);
  const [marca] = useMarca();
  const idCuerpo = useId();

  async function pdf() {
    if (!salida.documento) return;
    setEstado("Armando el PDF…");
    setEstado((await descargarPdf(salida.documento, marcaActiva(marca))) ?? "Listo: revisa tus descargas.");
  }

  return (
    <section className={`pr-resultado${compacto ? " pr-resultado-compacto" : ""}`} data-abierto={abierto} aria-label="Resultado">
      <div className="pr-res-cabecera">
        <div role="status" aria-live="polite" className={`pr-principal${salida.principal.tono ? ` pr-tono-${salida.principal.tono}` : ""}`}>
          <p className="pr-principal-etiqueta">{salida.principal.etiqueta}</p>
          <p className="pr-principal-valor">{salida.principal.valor}</p>
          {salida.principal.nota ? <p className="pr-principal-nota">{salida.principal.nota}</p> : null}
        </div>
        <button type="button" className="pr-btn pr-btn-sec pr-res-toggle" aria-expanded={abierto} aria-controls={idCuerpo} onClick={() => setAbierto((v) => !v)}>
          {abierto ? "Ocultar detalle" : "Ver detalle"}
        </button>
      </div>

      <div id={idCuerpo} className="pr-res-cuerpo">
        {salida.filas?.length ? (
          <dl className="pr-filas-res">
            {salida.filas.map((f, i) => (
              <div key={i} className={f.destacado ? "pr-fila-destacada" : undefined}>
                <dt>{f.etiqueta}</dt>
                <dd>
                  {f.valor}
                  {f.nota ? <small>{f.nota}</small> : null}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}

        {salida.avisos?.length ? (
          <ul className="pr-avisos">
            {salida.avisos.map((a, i) => (
              <li key={i} className={`pr-aviso pr-aviso-${a.nivel}`}>
                <strong>{ROTULO_NIVEL[a.nivel]}: </strong>
                {a.texto}
              </li>
            ))}
          </ul>
        ) : null}

        {salida.linea?.length ? (
          <ol className="pr-linea">
            {salida.linea.map((p, i) => (
              <li key={i} data-tipo={p.tipo}>
                <p className="pr-linea-fecha">{p.fecha ? fechaLarga(p.fecha) : "Según el caso"}</p>
                <p className="pr-linea-titulo">{p.titulo}</p>
                <p className="pr-linea-detalle">{p.detalle}</p>
              </li>
            ))}
          </ol>
        ) : null}

        {salida.cartas?.map((c, i) => (
          <details key={i} className="pr-plegable">
            <summary>{c.titulo}</summary>
            <pre className="pr-carta">{c.texto}</pre>
            <button
              type="button"
              className="pr-btn pr-btn-sec"
              onClick={async () => {
                setCopiada((await copiar(c.texto)) ? i : null);
                setTimeout(() => setCopiada(null), 2500);
              }}
            >
              <Icono nombre="copiar" tam={18} /> {copiada === i ? "Copiada" : "Copiar texto"}
            </button>
          </details>
        ))}

        <div className="pr-acciones">
          {salida.documento ? (
            <button type="button" className="pr-btn" onClick={pdf}>
              <Icono nombre="descargar" tam={18} /> {textoPdf ?? "Descargar PDF"}
            </button>
          ) : null}
          {salida.calendario?.length ? (
            <button type="button" className="pr-btn pr-btn-sec" onClick={() => descargarIcs(salida.calendario!)}>
              <Icono nombre="descargar" tam={18} /> Agregar a mi calendario (.ics)
            </button>
          ) : null}
        </div>
        {salida.documento ? <p className="pr-ayuda">Para generar el PDF, sus datos se envían al servidor de Neife, se procesan en memoria y no se guardan.</p> : null}
        <p className="pr-estado" role="status" aria-live="polite">
          {estado}
        </p>

        {salida.como?.length || salida.citas?.length || salida.parametros?.length ? (
          <details className="pr-plegable">
            <summary>Cómo se calculó y en qué se apoya</summary>
            {salida.como?.length ? (
              <ol className="pr-como">
                {salida.como.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ol>
            ) : null}
            {salida.parametros?.length ? (
              <>
                <p className="pr-subtitulo">Cifras y su fuente</p>
                <PanelParametros claves={salida.parametros} />
              </>
            ) : null}
            {salida.citas?.length ? (
              <>
                <p className="pr-subtitulo">Artículos</p>
                <PanelCitas ids={salida.citas} />
              </>
            ) : null}
          </details>
        ) : null}
      </div>
    </section>
  );
}
