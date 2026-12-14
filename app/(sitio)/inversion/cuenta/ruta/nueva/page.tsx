import type { Metadata } from "next";
import { Aviso, CabeceraEspacio } from "@/components/cuenta/Cabecera";
import { resolverPlantilla } from "@/lib/descubrimiento/resolver";
import { crearProyectoAccion } from "@/lib/acciones/mi-espacio";
import { requerirArea } from "@/lib/cuenta/areas";
import { NOMBRE_TIPO, tareasDeOportunidad } from "@/lib/ruta/etapas";

export const metadata: Metadata = { title: "Nuevo proyecto · Mi espacio", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function NuevoProyecto({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  await requerirArea("inversion", "/inversion/cuenta/ruta/nueva");
  const op = sp.oportunidad ? await resolverPlantilla(sp.oportunidad) : null;
  const extra = op ? tareasDeOportunidad(op.id, op).length : 0;
  return (
    <div className="inv-pagina mt-pagina">
      <CabeceraEspacio kicker="Mi espacio · Ruta por etapas" titulo="Nuevo proyecto" volver={{ href: "/inversion/cuenta/ruta", texto: "Mis proyectos" }} />
      <div className="contenedor inv-land-cuerpo">
        <Aviso error={sp.error} />
        {op ? <p className="mt-ok">Partes desde la oportunidad <b>{op.nombre}</b>: se sumarán {extra} tareas de validación, permisos y riesgos que ya conocemos de ese rubro.</p> : null}
        <form action={crearProyectoAccion} className="mt-form mt-form-ancho">
          {op ? <input type="hidden" name="oportunidad" value={op.id} /> : null}
          <label className="mt-campo">
            <span>Nombre del proyecto</span>
            <input name="nombre" required minLength={2} maxLength={80} defaultValue={op ? op.nombre : ""} autoComplete="off" />
          </label>
          <fieldset className="mt-opciones">
            <legend>¿Qué tipo de proyecto es?</legend>
            {(Object.keys(NOMBRE_TIPO) as (keyof typeof NOMBRE_TIPO)[]).map((t) => (
              <label key={t}><input type="radio" name="tipo" value={t} required /> {NOMBRE_TIPO[t]}</label>
            ))}
            <p className="mt-ayuda">El tipo define qué tareas aparecen (por ejemplo, las de aduana en una importación). Tú decides cuál es.</p>
          </fieldset>
          <button className="inv-btn mt-btn" type="submit">Crear proyecto</button>
        </form>
      </div>
    </div>
  );
}
