import type { Metadata } from "next";
import { contextoProp } from "@/lib/propiedades/sesion";
import { crearPropiedadAccion } from "@/lib/acciones/propiedades";
import { NOMBRE_TIPO, TIPOS_PROPIEDAD } from "@/lib/propiedades/calculo";
import { BarraApp } from "@/components/panel/BarraApp";
import { BotonEnviar } from "@/components/BotonEnviar";
import { AvisoAccion, uno } from "@/components/propiedades/Piezas";

export const metadata: Metadata = { title: "Agregar propiedad" };
export const dynamic = "force-dynamic";

export default async function NuevaPropiedad({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { rol } = await contextoProp();
  return (
    <>
      <BarraApp titulo="Agregar propiedad" volver="/propiedades/panel/propiedades" />
      <div className="crm-pagina">
        <AvisoAccion error={uno(sp.error)} />
        <form action={crearPropiedadAccion} className="prop-form">
          <div className="campo">
            <label htmlFor="nombre">Nombre</label>
            <input id="nombre" name="nombre" className="entrada" required maxLength={80} placeholder="Depto Providencia" />
          </div>
          <div className="campo">
            <label htmlFor="direccion">Dirección</label>
            <input id="direccion" name="direccion" className="entrada" required maxLength={160} />
          </div>
          <div className="dos">
            <div className="campo">
              <label htmlFor="comuna">Comuna</label>
              <input id="comuna" name="comuna" className="entrada" maxLength={80} />
            </div>
            <div className="campo">
              <label htmlFor="tipo">Tipo</label>
              <select id="tipo" name="tipo" className="entrada" defaultValue="departamento">
                {TIPOS_PROPIEDAD.map((t) => (
                  <option key={t} value={t}>
                    {NOMBRE_TIPO[t]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="campo">
            <label htmlFor="renta_objetivo">Renta mensual esperada (CLP, opcional)</label>
            <input id="renta_objetivo" name="renta_objetivo" className="entrada" inputMode="numeric" defaultValue="0" />
          </div>
          {rol === "corredor" ? (
            <div className="campo">
              <label htmlFor="propietario_nombre">Nombre del dueño (opcional)</label>
              <input id="propietario_nombre" name="propietario_nombre" className="entrada" maxLength={100} />
            </div>
          ) : null}
          <BotonEnviar>Guardar propiedad</BotonEnviar>
        </form>
      </div>
    </>
  );
}
