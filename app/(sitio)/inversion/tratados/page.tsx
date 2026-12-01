import type { Metadata } from "next";
import Link from "next/link";
import { AvisoTratadosCorto, BloqueFicha, PuenteHaciaCasos, SelectorSituacion, TarjetaAcuerdo } from "@/components/tratados/Piezas";
import { DIAS_AVISO_TRATADOS, cargarTratados, diasDesde } from "@/lib/tratados/datos";
import { buscarPais, conCapituloInversion, contarConAcuerdo, fichaPais, listarPaises } from "@/lib/tratados/consulta";
import { AVISO_TRATADOS_LARGO, LEY_20848, TRATADOS } from "@/lib/tratados/contenido";
import { esOperacion, operacion } from "@/lib/tratados/operaciones";
import { EnlaceFuente } from "@/components/tratados/Piezas";
import { SubnavInversion } from "@/components/inversion/SubnavInversion";

export const metadata: Metadata = {
  title: "Tratados internacionales de Chile",
  description: "Qué dicen los acuerdos de Chile con cada país sobre aranceles, inversión y doble tributación, con la fuente oficial de cada dato. Información educativa.",
};

type Params = Record<string, string | string[] | undefined>;
const primero = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const fechaDMA = (iso: string) => iso.split("-").reverse().join("-");

export default async function PaginaTratados({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const carga = cargarTratados();

  if (!carga.ok) {
    return (
      <div className="inv-pagina">
        <div className="contenedor inv-no-disponible">
          <h1>Esta sección no está disponible por ahora</h1>
          <p>Estamos revisando los datos de los tratados. Vuelve más tarde.</p>
          <Link href="/inversion" className="btn inv-btn">Volver a inversión</Link>
        </div>
      </div>
    );
  }

  const { datos } = carga;
  const paises = listarPaises(datos);
  const opParam = primero(sp.op);
  const op = esOperacion(opParam) ? opParam : null;
  const pais = buscarPais(datos, primero(sp.pais));
  const ficha = pais && op ? fichaPais(datos, pais, op) : null;
  const dias = diasDesde(datos.verificadoEn);
  const nInversion = conCapituloInversion(datos).length;

  return (
    <div className="inv-pagina tr-pagina">
      {dias > DIAS_AVISO_TRATADOS ? (
        <p className="inv-franja" role="status">
          Estos datos se verificaron por última vez el {fechaDMA(datos.verificadoEn)}. Confirma en la fuente oficial antes de usarlos.
        </p>
      ) : null}

      <SubnavInversion actual="tratados" />
      <header className="inv-hero inv-hero-land inv-hero-compacto">
        <div className="contenedor">
          <h1>{TRATADOS.titulo}</h1>
          <p className="inv-bajada">Qué dicen los acuerdos de Chile con cada país, con la fuente de cada dato.</p>
          <AvisoTratadosCorto />
        </div>
      </header>

      <div className="contenedor inv-land-cuerpo">
        <section aria-labelledby="tr-elige">
          <h2 id="tr-elige" className="tr-sr">Elige qué quieres hacer</h2>
          <SelectorSituacion op={op} pais={pais?.nombre ?? null} paises={paises.map((p) => p.nombre)} />
        </section>

        {op && !pais ? (
          <p className="tr-nota" role="status">
            Elegiste «{operacion(op).nombre}». Escoge un país para ver su ficha, o revisa abajo todos los acuerdos.
          </p>
        ) : null}

        {ficha ? (
          <section className="tr-ficha" aria-labelledby="tr-ficha-t">
            <h2 id="tr-ficha-t">
              {operacion(ficha.op).nombre} · {ficha.pais.nombre}
            </h2>
            {ficha.sinAcuerdo ? (
              <p className="tr-nota">
                Chile no tiene un acuerdo comercial vigente con {ficha.pais.nombre} según SUBREI. Abajo ves si existe un convenio tributario.
              </p>
            ) : (
              <p className="inv-sub">
                {ficha.pais.acuerdos.length === 1 ? "Acuerdo vigente" : "Acuerdos vigentes"}:{" "}
                {ficha.pais.acuerdos.map((a, i) => (
                  <span key={a.id}>
                    {i > 0 ? ", " : ""}
                    <Link href={`/inversion/tratados/${a.id}?op=${ficha.op}&pais=${encodeURIComponent(ficha.pais.nombre)}`}>{a.nombre}</Link>
                  </span>
                ))}
                .
              </p>
            )}
            <div className="tr-bloques">
              {ficha.bloques.map((b) => (
                <BloqueFicha key={b.clave + b.titulo} b={b} />
              ))}
              {ficha.op === "invertir_en_chile" ? (
                <section className="tr-bloque" aria-labelledby="b-20848">
                  <h3 id="b-20848">{LEY_20848.titulo}</h3>
                  <ul className="tr-puntos">
                    {LEY_20848.puntos.map((t) => (
                      <li key={t}>
                        <span className="tr-marca tr-marca-punto" aria-hidden="true">•</span>
                        <span>{t}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="tr-nota">{LEY_20848.nota}</p>
                  <p className="tr-fuentes">{LEY_20848.fuentes.map((f) => <EnlaceFuente key={f.url} f={f} />)}</p>
                </section>
              ) : null}
            </div>
            {ficha.op === "invertir_afuera" || ficha.op === "invertir_en_chile" ? (
              <p className="tr-nota">
                <Link href={`/inversion/simulador?pais=${encodeURIComponent(ficha.pais.nombre)}`}>Ver la mesa de inversión con {ficha.pais.nombre} en cuenta</Link>: el simulador suma estos tratados a su lectura.
              </p>
            ) : null}
            <PuenteHaciaCasos op={ficha.op} pais={ficha.pais.nombre} />
          </section>
        ) : null}

        <details className="inv-plegable" aria-labelledby="tr-todos">
          <summary id="tr-todos">Ver los {datos.acuerdos.length} acuerdos vigentes</summary>
          <p className="inv-sub">
            {contarConAcuerdo(paises)} economías tienen acuerdo comercial con Chile; {nInversion} acuerdos tienen capítulo de inversión según el índice oficial; {datos.convenios.length} países tienen convenio para evitar la doble tributación.
          </p>
          <ul className="tr-grilla">
            {datos.acuerdos.map((a) => (
              <TarjetaAcuerdo key={a.id} a={a} op={op} pais={pais?.nombre ?? null} />
            ))}
          </ul>
        </details>

        {!ficha ? <PuenteHaciaCasos op={op} pais={pais?.nombre ?? null} /> : null}

        <details className="inv-plegable inv-aviso-largo">
          <summary>Lo que esto no es · fuentes</summary>
          <ul>
            {AVISO_TRATADOS_LARGO.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <p className="tr-fuentes">
            Fuentes: <EnlaceFuente f={{ texto: datos.fuenteAcuerdos.texto, url: datos.fuenteAcuerdos.url }} /> · <EnlaceFuente f={{ texto: datos.fuenteDoble.texto, url: datos.fuenteDoble.url }} />. Verificado el {fechaDMA(datos.verificadoEn)}.
          </p>
        </details>

        <p className="inv-volver">
          ¿Buscabas orientación legal? <Link href="/casos">Ir a casos legales</Link>
        </p>
      </div>
    </div>
  );
}
