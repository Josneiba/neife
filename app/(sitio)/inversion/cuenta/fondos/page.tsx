import type { Metadata } from "next";
import { CabeceraEspacio } from "@/components/cuenta/Cabecera";
import { requerirArea } from "@/lib/cuenta/areas";
import { buscarFondos, leerPerfil, NOMBRE_ETAPA, NOMBRE_TIPO } from "@/lib/fondos/buscar";

export const metadata: Metadata = { title: "Buscador de fondos y subsidios · Mi espacio", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Fondos({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  await requerirArea("inversion", "/inversion/cuenta/fondos");
  const perfil = leerPerfil(sp);
  const consultado = Object.keys(sp).some((k) => ["etapa", "tipo"].includes(k));
  const res = perfil ? buscarFondos(perfil) : [];
  return (
    <div className="inv-pagina mt-pagina">
      <CabeceraEspacio
        kicker="Mi espacio"
        titulo="Buscador de fondos y subsidios"
        bajada="Responde unas preguntas y ve qué apoyos públicos y de financiamiento calzan con tu situación, con su enlace oficial."
        volver={{ href: "/inversion/cuenta", texto: "Mi espacio" }}
      />
      <div className="contenedor inv-land-cuerpo">
        <form method="get" className="mt-form mt-form-ancho">
          <fieldset className="mt-opciones">
            <legend>¿En qué etapa estás?</legend>
            {(Object.keys(NOMBRE_ETAPA) as (keyof typeof NOMBRE_ETAPA)[]).map((e) => <label key={e}><input type="radio" name="etapa" value={e} defaultChecked={sp.etapa === e} required /> {NOMBRE_ETAPA[e]}</label>)}
          </fieldset>
          <fieldset className="mt-opciones">
            <legend>¿Qué tipo de proyecto es?</legend>
            {(Object.keys(NOMBRE_TIPO) as (keyof typeof NOMBRE_TIPO)[]).map((t) => <label key={t}><input type="radio" name="tipo" value={t} defaultChecked={sp.tipo === t} required /> {NOMBRE_TIPO[t]}</label>)}
          </fieldset>
          <fieldset className="mt-opciones">
            <legend>Cuéntame más (marca lo que corresponda)</legend>
            <label><input type="checkbox" name="formalizado" value="si" defaultChecked={sp.formalizado === "si"} /> Ya tengo inicio de actividades en el SII</label>
            <label><input type="checkbox" name="cesante" value="si" defaultChecked={sp.cesante === "si"} /> Estoy sin empleo</label>
            <label><input type="checkbox" name="mujer" value="si" defaultChecked={sp.mujer === "si"} /> El negocio lo lidera una mujer</label>
          </fieldset>
          <button className="inv-btn mt-btn" type="submit">Ver a qué calzo</button>
        </form>

        {consultado && !perfil ? <p className="mt-error" role="alert">Elige tu etapa y el tipo de proyecto.</p> : null}

        {perfil ? (
          <section aria-labelledby="fo-res">
            <h2 id="fo-res" className="inv-sub">{res.filter((r) => r.fondo.id !== "chile-emprende").length} {res.filter((r) => r.fondo.id !== "chile-emprende").length === 1 ? "apoyo calza" : "apoyos calzan"} con lo que me contaste</h2>
            <ul className="ce-fondos">
              {res.map((r) => (
                <li key={r.fondo.id} className="mt-tarjeta">
                  <p className="sala-kicker">{r.fondo.institucion} · {r.fondo.tipoApoyo}</p>
                  <h3>{r.fondo.nombre} {r.nivel === "casi" ? <span className="ce-casi">Te falta un paso</span> : null}</h3>
                  <p>{r.fondo.queEs}</p>
                  <p><b>Para quién:</b> {r.fondo.paraQuien}</p>
                  {r.razones.length ? <ul className="ce-razones">{r.razones.map((x) => <li key={x}>{x}</li>)}</ul> : null}
                  {r.faltan.length ? <p className="mt-ayuda"><b>Te falta:</b> {r.faltan.join(" ")}</p> : null}
                  {r.fondo.referencia ? <p className="mt-ayuda"><b>Referencia (convocatoria pasada, puede cambiar):</b> {r.fondo.referencia}</p> : null}
                  <p className="mt-ayuda"><b>Ojo:</b> {r.fondo.ojo}</p>
                  <p>{r.cierre ? <b>Cierra el {r.cierre.split("-").reverse().join("-")}. </b> : <span className="mt-ayuda">Revisa las fechas vigentes en el sitio oficial. </span>}<a href={r.fondo.url} target="_blank" rel="noopener noreferrer">Sitio oficial ↗</a></p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <p className="mt-ayuda">Es una guía para orientarte, no el listado oficial: requisitos, montos y fechas cambian en cada convocatoria. Confirma siempre en el sitio de cada institución y en Chile Emprende. Última revisión del catálogo: diciembre de 2026.</p>
      </div>
    </div>
  );
}
