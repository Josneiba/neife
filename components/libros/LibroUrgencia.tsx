import Link from "next/link";
import { Icono } from "@/components/Iconos";
import { EMERGENCIA, URGENCIAS } from "@/lib/libros/urgencia";
import { VIAS } from "@/lib/libros/instituciones";
import { NORMAS } from "@/lib/libros/normas";
import { AVISO_LEGAL } from "@/lib/libros/contenido";

/** Libro de urgencia: sin preguntas. Cada tarjeta dice qué hacer ahora, qué evitar y a quién llamar. */
export function LibroUrgencia() {
  return (
    <>
      <p className="lb-emergencia" role="note">{EMERGENCIA}</p>
      <div className="lb-urg-lista">
        {URGENCIAS.map((u) => (
          <details className="lb-urg" key={u.id} data-critica={u.critica ? "true" : undefined}>
            <summary>
              <strong>{u.titulo}</strong>
              <span>{u.cuando}</span>
            </summary>
            <div className="lb-urg-cuerpo">
              <div>
                <h3>Haz ahora</h3>
                <ul>{u.haz.map((x) => <li key={x}>{x}</li>)}</ul>
              </div>
              <div className="lb-urg-no">
                <h3>Evita</h3>
                <ul>{u.evita.map((x) => <li key={x}>{x}</li>)}</ul>
              </div>
              {u.plazo ? <p className="lb-banner"><strong>Plazo</strong>{u.plazo}</p> : null}
              <div>
                <h3>Llama o acude</h3>
                <ul className="lb-vias" style={{ paddingLeft: 0 }}>
                  {u.vias.map((id) => {
                    const v = VIAS[id];
                    if (!v) return null;
                    return (
                      <li className="lb-via" key={id}>
                        <h3 style={{ fontFamily: "var(--f-texto)", fontSize: "1.25rem", letterSpacing: 0, textTransform: "none" }}>{v.nombre} {v.gratis ? <span className="lb-etq">Gratis</span> : null}</h3>
                        <p>{v.paraQue}</p>
                        <div className="lb-enlaces">
                          {v.fono && /^[\d ]+$/.test(v.fono) ? <a className="btn btn-primario" href={`tel:${v.fono.replace(/\s/g, "")}`}><Icono nombre="telefono" tam={16} /> {v.fono}</a> : v.fono ? <span className="lb-etq">Fono {v.fono}</span> : null}
                          {v.url ? <a className="btn btn-secundario" href={v.url} target="_blank" rel="noopener noreferrer"><Icono nombre="externo" tam={16} /> Sitio oficial</a> : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
              {u.normas.length ? (
                <p className="lb-chica">Se basa en: {u.normas.map((n, i) => NORMAS[n] ? <span key={n}>{i ? ", " : ""}<a href={NORMAS[n].url} target="_blank" rel="noopener noreferrer">{NORMAS[n].nombre}</a></span> : null)}</p>
              ) : null}
              {u.libro ? <p><Link className="btn btn-claro" href={`/casos/libros/${u.libro.clave}`}>{u.libro.texto}</Link></p> : null}
            </div>
          </details>
        ))}
      </div>
      <p className="lb-aviso-legal">{AVISO_LEGAL} Los números y sitios pueden cambiar: verifícalos en el sitio oficial.</p>
    </>
  );
}
