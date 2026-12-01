import type { Metadata } from "next";
import Link from "next/link";
import { Icono } from "@/components/Iconos";
import { EnlaceFuente, ListaPuntos, PuenteHaciaTratados, SelectorSituacion } from "@/components/tratados/Piezas";
import { buscarArticulos, type Resultado } from "@/lib/normas";
import { cargarTratados } from "@/lib/tratados/datos";
import { buscarPais, fichaPais, listarPaises } from "@/lib/tratados/consulta";
import { CASOS_COMERCIO, LEY_20848, PASOS_REVISION } from "@/lib/tratados/contenido";
import { RUTA_COMERCIO_EXTERIOR, esOperacion, type Operacion } from "@/lib/tratados/operaciones";

export const metadata: Metadata = {
  title: "Comercio exterior e inversión internacional",
  description: "Qué suele haber que revisar en lo legal al exportar, importar o invertir entre Chile y otros países, y qué tratados pueden aplicar. Orientación general.",
};

type Params = Record<string, string | string[] | undefined>;
const primero = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Palabras con las que se busca en la biblioteca legal, según la situación. */
const CONSULTA_BIBLIOTECA: Record<Operacion, string> = {
  exportar: "exportación aduana arancel mercancías",
  importar: "importación aduana arancel mercancías",
  invertir_en_chile: "inversión extranjera certificado inversionista capital",
  invertir_afuera: "inversión extranjera capitales exterior",
};
/** Solo se muestran normas del tema: la búsqueda general podría traer artículos sin relación. */
const NORMA_DEL_TEMA = /20\.?848|inversi[oó]n extranjera|aduan|exportaci|importaci|cambios internacionales/i;

async function normasDelTema(op: Operacion): Promise<{ ok: boolean; items: Resultado[] }> {
  try {
    const r = await buscarArticulos(CONSULTA_BIBLIOTECA[op], { limite: 12 });
    return { ok: true, items: r.filter((x) => NORMA_DEL_TEMA.test(x.norma)).slice(0, 4) };
  } catch (error) {
    console.error("No se pudieron consultar las normas de comercio exterior en la biblioteca.", error);
    return { ok: false, items: [] };
  }
}

export default async function ComercioExterior({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const opParam = primero(sp.op);
  const op = esOperacion(opParam) ? opParam : null;
  const carga = cargarTratados();
  const datos = carga.ok ? carga.datos : null;
  const paises = datos ? listarPaises(datos) : [];
  const pais = datos ? buscarPais(datos, primero(sp.pais)) : null;
  const ficha = datos && pais && op ? fichaPais(datos, pais, op) : null;
  const normas = op ? await normasDelTema(op) : null;

  return (
    <div className="contenedor inicio-sec tr-pagina tr-casos">
      <p className="etiqueta-sup">Orientación legal en Chile</p>
      <h1>{CASOS_COMERCIO.titulo}</h1>
      <p className="inicio-bajada">{CASOS_COMERCIO.bajada}</p>

      <section aria-labelledby="tc-elige">
        <h2 id="tc-elige">¿Qué quieres hacer?</h2>
        <SelectorSituacion op={op} pais={pais?.nombre ?? null} paises={paises.map((p) => p.nombre)} accion={RUTA_COMERCIO_EXTERIOR} />
      </section>

      {op ? (
        <>
          <section className="tr-bloque" aria-labelledby="tc-pasos">
            <h2 id="tc-pasos">{PASOS_REVISION[op].titulo}: qué suele haber que revisar</h2>
            <p className="tr-nota">Es una lista para ordenar tus dudas, no un trámite completo ni una opinión legal.</p>
            <ListaPuntos puntos={PASOS_REVISION[op].pasos.map((p) => ({ texto: p.texto, fuente: p.fuente }))} />
          </section>

          {ficha ? (
            <section aria-labelledby="tc-pais">
              <h2 id="tc-pais">Tratados con {ficha.pais.nombre}</h2>
              {ficha.sinAcuerdo ? <p className="tr-nota">Chile no tiene acuerdo comercial vigente con {ficha.pais.nombre} según SUBREI.</p> : null}
              <div className="tr-bloques">
                {ficha.bloques.map((b) => (
                  <section key={b.clave + b.titulo} className="tr-bloque">
                    <h3>{b.titulo}</h3>
                    <ListaPuntos puntos={b.puntos} />
                  </section>
                ))}
              </div>
            </section>
          ) : (
            <p className="tr-nota">Elige un país arriba para ver sus tratados con Chile aquí mismo.</p>
          )}

          {op === "invertir_en_chile" ? (
            <section className="tr-bloque" aria-labelledby="tc-20848">
              <h2 id="tc-20848">{LEY_20848.titulo}</h2>
              <ul className="tr-puntos">
                {LEY_20848.puntos.map((t) => (
                  <li key={t}><span className="tr-marca tr-marca-punto" aria-hidden="true">•</span><span>{t}</span></li>
                ))}
              </ul>
              <p className="tr-nota">{LEY_20848.nota}</p>
              <p className="tr-fuentes">{LEY_20848.fuentes.map((f) => <EnlaceFuente key={f.url} f={f} />)}</p>
            </section>
          ) : null}

          <section aria-labelledby="tc-biblioteca">
            <h2 id="tc-biblioteca">Normas de la biblioteca de Neife sobre este tema</h2>
            {normas && normas.items.length > 0 ? (
              <ul className="tr-normas">
                {normas.items.map((n) => (
                  <li key={n.id}>
                    <b>{n.norma}</b> · artículo {n.numero}
                    <p>{n.texto.length > 280 ? n.texto.slice(0, 277) + "…" : n.texto}</p>
                    <span className="tr-nota">Fuente: {n.fuente || "biblioteca de Neife"}{n.version ? `, versión ${n.version}` : ""}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="tr-nota">
                {normas && !normas.ok
                  ? "La biblioteca no está disponible ahora."
                  : "Todavía no hay normas de este tema cargadas en la biblioteca. El administrador puede importarlas desde LeyChile (por ejemplo, la Ley 20.848, idNorma 1078789)."}
              </p>
            )}
          </section>

          <section className="tr-cta" aria-labelledby="tc-abogado">
            <Icono nombre="balanza" tam={24} />
            <div>
              <h2 id="tc-abogado">¿Quieres que un abogado lo revise?</h2>
              <p>Cuéntanos tu situación y te orientamos. No hace falta crear una cuenta.</p>
              <Link href={`/asesoria/solicitar?materia=otra`} className="btn btn-primario">Contar mi caso</Link>
            </div>
          </section>

          <PuenteHaciaTratados op={op} pais={pais?.nombre ?? null} />
        </>
      ) : (
        <PuenteHaciaTratados op={null} pais={null} />
      )}

      <p className="ayuda">
        Orientación general: no reemplaza a un abogado. <Link href="/casos">Volver a casos legales</Link>.
      </p>
    </div>
  );
}
