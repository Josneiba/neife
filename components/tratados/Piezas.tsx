import Link from "next/link";
import { Icono } from "@/components/Iconos";
import { AVISO_TRATADOS } from "@/lib/tratados/contenido";
import type { Bloque, Fuente, Punto } from "@/lib/tratados/consulta";
import { OPERACIONES, RUTA_COMERCIO_EXTERIOR, RUTA_TRATADOS, conContexto, type Operacion } from "@/lib/tratados/operaciones";
import type { Acuerdo } from "@/lib/tratados/tipos";

const fechaDMA = (iso: string) => iso.split("-").reverse().join("-");

export function AvisoTratadosCorto() {
  return (
    <p className="inv-aviso-corto tr-aviso">
      <Icono nombre="escudo" tam={15} /> {AVISO_TRATADOS}
    </p>
  );
}

export function EnlaceFuente({ f }: { f: Fuente }) {
  return (
    <a className="tr-fuente" href={f.url} target="_blank" rel="noopener noreferrer">
      {f.texto}
      <span className="tr-sr"> (se abre en una pestaña nueva)</span>
    </a>
  );
}

const MARCA: Record<NonNullable<Punto["estado"]>, { simbolo: string; etq: string }> = {
  si: { simbolo: "✓", etq: "Sí consta" },
  no: { simbolo: "–", etq: "No consta" },
  sin_dato: { simbolo: "?", etq: "Sin dato en la fuente" },
};

export function ListaPuntos({ puntos }: { puntos: Punto[] }) {
  return (
    <ul className="tr-puntos">
      {puntos.map((p, i) => (
        <li key={i} data-estado={p.estado ?? "info"}>
          {p.estado ? (
            <span className="tr-marca" title={MARCA[p.estado].etq} aria-label={MARCA[p.estado].etq}>
              {MARCA[p.estado].simbolo}
            </span>
          ) : (
            <span className="tr-marca tr-marca-punto" aria-hidden="true">•</span>
          )}
          <span>
            {p.texto}
            {p.fuente ? (
              <>
                {" "}
                <EnlaceFuente f={p.fuente} />
              </>
            ) : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function BloqueFicha({ b }: { b: Bloque }) {
  return (
    <section className="tr-bloque" aria-labelledby={`b-${b.clave}`}>
      <h3 id={`b-${b.clave}`}>{b.titulo}</h3>
      {b.nota ? <p className="tr-nota">{b.nota}</p> : null}
      <ListaPuntos puntos={b.puntos} />
    </section>
  );
}

/** Tarjeta resumen de un acuerdo. Lleva a su ficha. */
export function TarjetaAcuerdo({ a, op, pais }: { a: Acuerdo; op?: Operacion | null; pais?: string | null }) {
  return (
    <li className="tr-tarjeta">
      <h3>
        <Link href={conContexto(`${RUTA_TRATADOS}/${a.id}`, { op, pais })}>{a.nombre}</Link>
      </h3>
      <p className="tr-tipo">
        {a.tipo_texto.length > 70 ? a.tipo_texto.slice(0, 67) + "…" : a.tipo_texto} · vigente desde {fechaDMA(a.en_vigor)}
      </p>
      <p>{a.resumen}</p>
      <p className="tr-insignias">
        {a.capitulos.inversion === true ? <span className="tr-insignia">Capítulo de inversión</span> : null}
        {a.capitulos.servicios === true ? <span className="tr-insignia">Servicios</span> : null}
        {a.partes.length > 1 ? <span className="tr-insignia">{a.partes.length} economías</span> : null}
      </p>
    </li>
  );
}

/** Formulario GET (funciona sin JavaScript): la situación y el país quedan en la dirección, no en el servidor. */
export function SelectorSituacion({ op, pais, paises, accion = RUTA_TRATADOS }: { op: Operacion | null; pais: string | null; paises: string[]; accion?: string }) {
  return (
    <form method="get" action={accion} className="tr-form">
      <fieldset>
        <legend>¿Qué quieres hacer?</legend>
        <div className="tr-opciones">
          {OPERACIONES.map((o) => (
            <label key={o.clave} className="tr-opcion">
              <input type="radio" name="op" value={o.clave} defaultChecked={op === o.clave} required />
              <span>
                <b>{o.nombre}</b>
                <small>{o.detalle}</small>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="tr-campo">
        <span>¿Con qué país?</span>
        <select name="pais" defaultValue={pais ?? ""}>
          <option value="">Elige un país (opcional)</option>
          {paises.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className="btn inv-btn inv-btn-auto">Ver qué dicen los tratados</button>
    </form>
  );
}

/** Puente hacia la otra sección, conservando lo que la persona ya eligió. */
export function PuenteHaciaCasos({ op, pais }: { op: Operacion | null; pais: string | null }) {
  return (
    <aside className="tr-puente" aria-label="Del lado legal">
      <Icono nombre="balanza" tam={22} />
      <div>
        <h3>¿Y lo legal de esta operación?</h3>
        <p>Qué suele haber que revisar en contratos, trámites y normas, y cómo hablar con un abogado de la materia.</p>
        <Link href={conContexto(RUTA_COMERCIO_EXTERIOR, { op, pais })} className="tr-enlace-fuerte">
          Ver el lado legal <Icono nombre="flecha" tam={15} />
        </Link>
      </div>
    </aside>
  );
}

export function PuenteHaciaTratados({ op, pais }: { op: Operacion | null; pais: string | null }) {
  return (
    <aside className="tr-puente" aria-label="Del lado de los tratados">
      <Icono nombre="tendencia" tam={22} />
      <div>
        <h3>¿Qué dicen los tratados de Chile?</h3>
        <p>Aranceles, protección de inversiones y doble tributación, país por país, con la fuente oficial de cada dato.</p>
        <Link href={conContexto(RUTA_TRATADOS, { op, pais })} className="tr-enlace-fuerte">
          Ver los tratados <Icono nombre="flecha" tam={15} />
        </Link>
      </div>
    </aside>
  );
}
