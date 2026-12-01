import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icono } from "@/components/Iconos";
import { AvisoTratadosCorto, EnlaceFuente, ListaPuntos, PuenteHaciaCasos } from "@/components/tratados/Piezas";
import { cargarTratados } from "@/lib/tratados/datos";
import { buscarPais, normalizarPais } from "@/lib/tratados/consulta";
import { esOperacion, conContexto, RUTA_TRATADOS } from "@/lib/tratados/operaciones";
import { SubnavInversion } from "@/components/inversion/SubnavInversion";
import type { Acuerdo } from "@/lib/tratados/tipos";

type Params = Record<string, string | string[] | undefined>;
const primero = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const fechaDMA = (iso: string) => iso.split("-").reverse().join("-");

const CAPITULOS: { clave: keyof Acuerdo["capitulos"]; etiqueta: string }[] = [
  { clave: "bienes", etiqueta: "Comercio de bienes y aranceles" },
  { clave: "inversion", etiqueta: "Inversión" },
  { clave: "servicios", etiqueta: "Servicios" },
  { clave: "personas_negocios", etiqueta: "Entrada temporal de personas de negocios" },
  { clave: "compras_publicas", etiqueta: "Compras públicas" },
  { clave: "comercio_digital", etiqueta: "Comercio digital" },
  { clave: "propiedad_intelectual", etiqueta: "Propiedad intelectual" },
];

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const c = cargarTratados();
  const a = c.ok ? c.datos.acuerdos.find((x) => x.id === id) : null;
  return { title: a ? `${a.nombre} · tratados` : "Tratado", description: a?.resumen };
}

export default async function FichaAcuerdo({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Params> }) {
  const { id } = await params;
  const sp = await searchParams;
  const carga = cargarTratados();
  if (!carga.ok) notFound();
  const a = carga.datos.acuerdos.find((x) => x.id === id);
  if (!a) notFound();

  const opParam = primero(sp.op);
  const op = esOperacion(opParam) ? opParam : null;
  const pais = buscarPais(carga.datos, primero(sp.pais));
  const e = a.enlaces;
  const documentos = [
    e.texto_completo && { texto: "Texto completo del acuerdo", url: e.texto_completo },
    e.capitulo_inversion && { texto: "Capítulo de inversión", url: e.capitulo_inversion },
    e.desgravacion && { texto: "Listas de desgravación arancelaria", url: e.desgravacion },
    e.buscador_aranceles && { texto: "Buscador de aranceles (SUBREI)", url: e.buscador_aranceles },
    { texto: `Página oficial en SUBREI`, url: e.pagina },
  ].filter((x): x is { texto: string; url: string } => Boolean(x));

  return (
    <div className="inv-pagina tr-pagina">
      <SubnavInversion actual="tratados" />
      <header className="inv-hero inv-hero-land">
        <div className="contenedor">
          <Icono nombre="tendencia" tam={34} />
          <h1>{a.nombre}</h1>
          <p className="inv-bajada">{a.resumen}</p>
          <AvisoTratadosCorto />
        </div>
      </header>

      <div className="contenedor inv-land-cuerpo">
        <dl className="tr-datos">
          <div><dt>Tipo</dt><dd>{a.tipo_texto}</dd></div>
          <div><dt>En vigor desde</dt><dd>{fechaDMA(a.en_vigor)}</dd></div>
          {a.firma ? <div><dt>Firma</dt><dd>{fechaDMA(a.firma)}</dd></div> : null}
          {a.bloque ? <div><dt>Bloque</dt><dd>{a.bloque}</dd></div> : null}
          {a.origen ? <div><dt>Certificación de origen</dt><dd>{a.origen}</dd></div> : null}
        </dl>

        {a.partes.length > 0 ? (
          <section aria-labelledby="tr-partes">
            <h2 id="tr-partes">{a.partes.length === 1 ? "País" : `Economías incluidas (${a.partes.length})`}</h2>
            <ul className="tr-chips">
              {a.partes.map((p) => (
                <li key={p}>
                  <Link href={conContexto(RUTA_TRATADOS, { op: op ?? "exportar", pais: normalizarPais(p) })}>{p}</Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section aria-labelledby="tr-aranceles">
          <h2 id="tr-aranceles">Aranceles</h2>
          <ListaPuntos
            puntos={[
              { texto: a.arancel.resumen ?? "La página oficial no detalla los porcentajes de desgravación. Consulta el buscador de aranceles con el producto exacto.", estado: a.arancel.resumen ? undefined : "sin_dato", fuente: { texto: "SUBREI", url: e.pagina } },
              ...(a.arancel.libre_arancel_pct !== null ? [{ texto: `Cifra que informa SUBREI: ${a.arancel.libre_arancel_pct} % del comercio con arancel cero.`, fuente: { texto: "SUBREI", url: e.pagina } }] : []),
              ...(a.arancel.plazo_completo ? [{ texto: `Plazo de la desgravación: ${a.arancel.plazo_completo}.`, fuente: { texto: "SUBREI", url: e.pagina } }] : []),
            ]}
          />
        </section>

        <section aria-labelledby="tr-capitulos">
          <h2 id="tr-capitulos">Qué temas cubre</h2>
          <p className="inv-sub">Según el índice de capítulos que publica SUBREI. «Sin dato» significa que la página no trae índice, no que el tema no exista.</p>
          <ListaPuntos
            puntos={CAPITULOS.map(({ clave, etiqueta }) => {
              const v = a.capitulos[clave];
              return {
                texto: etiqueta,
                estado: v === true ? ("si" as const) : v === false ? ("no" as const) : ("sin_dato" as const),
                fuente: clave === "inversion" && e.capitulo_inversion ? { texto: "Ver capítulo", url: e.capitulo_inversion } : undefined,
              };
            })}
          />
        </section>

        {a.hitos.length ? (
          <section aria-labelledby="tr-hitos">
            <h2 id="tr-hitos">Fechas importantes</h2>
            <ul className="tr-puntos">
              {a.hitos.map((h) => (
                <li key={h}><span className="tr-marca tr-marca-punto" aria-hidden="true">•</span><span>{h}</span></li>
              ))}
            </ul>
          </section>
        ) : null}

        <section aria-labelledby="tr-fuentes">
          <h2 id="tr-fuentes">Fuentes y documentos</h2>
          <ul className="tr-puntos">
            {documentos.map((d) => (
              <li key={d.url}><span className="tr-marca tr-marca-punto" aria-hidden="true">•</span><EnlaceFuente f={d} /></li>
            ))}
          </ul>
          <p className="tr-nota">Datos verificados el {fechaDMA(a.verificado_en)}. Si algo difiere, vale el texto del tratado.</p>
        </section>

        <PuenteHaciaCasos op={op} pais={pais?.nombre ?? (a.partes.length === 1 ? normalizarPais(a.partes[0]) : null)} />

        <p className="inv-volver">
          <Link href={conContexto(RUTA_TRATADOS, { op, pais: pais?.nombre })}>Volver a los tratados</Link> · <Link href="/inversion">Inversión</Link>
        </p>
      </div>
    </div>
  );
}
