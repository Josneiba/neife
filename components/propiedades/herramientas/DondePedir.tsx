"use client";

import { dondePedirEn } from "@/lib/propiedades/herramientas/donde-pedir";
import { useDatosPropiedad } from "./hooks";

/** Para el dossier de compra: a quién pedirle cada certificado, según la comuna guardada en «Mis datos». */
export function DondePedir() {
  const [d] = useDatosPropiedad();
  const r = dondePedirEn(d.comuna);
  return (
    <section className="pr-plegable pr-donde" aria-labelledby="pr-donde-t">
      <h2 id="pr-donde-t">Dónde pedirlos{r.comuna ? ` en ${r.comuna}` : ""}</h2>
      {!r.comuna ? <p className="pr-ayuda">Elige tu comuna en «Mis datos de la propiedad» para ver la municipalidad y el Conservador que corresponden.</p> : null}
      <ul className="pr-citas">
        {r.comuna ? (
          <li>
            <strong>Municipalidad de {r.comuna}</strong>
            <span className="pr-cita-tema">Dirección de Obras Municipales (recepción final, certificado de número, informaciones previas). Busca el sitio de tu municipalidad.</span>
          </li>
        ) : null}
        {r.comuna ? (
          <li>
            <strong>Conservador de Bienes Raíces</strong>
            {r.conservador ? (
              <span className="pr-cita-tema"><a href={r.conservador.url} rel="noopener noreferrer">{r.conservador.conservador}</a> (verificado el {r.conservador.verificado_en})</span>
            ) : (
              <span className="pr-cita-tema">Aún no verificamos qué Conservador atiende {r.comuna} (cobertura: {r.cobertura.conDato} de {r.cobertura.total} comunas). Consúltalo en tu municipalidad o en el Conservador más cercano; no suponemos el dato.</span>
            )}
          </li>
        ) : null}
        {r.generales.map((g) => (
          <li key={g.id}>
            <strong><a href={g.url} rel="noopener noreferrer">{g.nombre}</a></strong>
            <span className="pr-cita-tema">{g.sirve_para}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
