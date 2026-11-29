import type { Metadata } from "next";
import { contextoProp } from "@/lib/propiedades/sesion";
import { listarMantenciones, propiedadesParaMantencion } from "@/lib/propiedades/servicio";
import { NOMBRE_MANT, clp } from "@/lib/propiedades/calculo";
import { cambiarEstadoMantencionAccion, crearMantencionAccion } from "@/lib/acciones/propiedades";
import { BarraApp } from "@/components/panel/BarraApp";
import { Seccion, Vacio } from "@/components/crm/Piezas";
import { BotonEnviar } from "@/components/BotonEnviar";
import { AvisoAccion, uno } from "@/components/propiedades/Piezas";

export const metadata: Metadata = { title: "Mantenciones" };
export const dynamic = "force-dynamic";

export default async function Mantenciones({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { u, rol } = await contextoProp();
  const [lista, props] = await Promise.all([listarMantenciones(u.id, rol), propiedadesParaMantencion(u.id, rol)]);
  const gestiona = rol !== "arrendatario";
  return (
    <>
      <BarraApp titulo="Mantenciones" />
      <div className="crm-pagina">
        <AvisoAccion error={uno(sp.error)} ok={uno(sp.ok)} />

        {props.length > 0 ? (
          <Seccion titulo="Reportar un problema">
            <form action={crearMantencionAccion} className="prop-form">
              <div className="dos">
                <div className="campo">
                  <label htmlFor="propiedad">Propiedad</label>
                  <select id="propiedad" name="propiedad" className="entrada" required>
                    {props.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="campo">
                  <label htmlFor="urgencia">Urgencia</label>
                  <select id="urgencia" name="urgencia" className="entrada" defaultValue="normal">
                    <option value="normal">Normal</option>
                    <option value="urgente">Urgente</option>
                  </select>
                </div>
              </div>
              <div className="campo">
                <label htmlFor="titulo">¿Qué pasó?</label>
                <input id="titulo" name="titulo" className="entrada" required maxLength={100} placeholder="Gotera en el baño" />
              </div>
              <div className="campo">
                <label htmlFor="detalle">Detalle (opcional)</label>
                <textarea id="detalle" name="detalle" className="entrada" rows={3} maxLength={1000} />
              </div>
              <BotonEnviar>Enviar reporte</BotonEnviar>
            </form>
          </Seccion>
        ) : null}

        <Seccion titulo="Seguimiento">
          {lista.length === 0 ? (
            <Vacio>No hay mantenciones registradas.</Vacio>
          ) : (
            <div className="prop-caja">
              {lista.map((m) => (
                <div key={m.id} className="prop-fila">
                  <div>
                    <strong>
                      {m.titulo} {m.urgencia === "urgente" ? "· urgente" : ""}
                    </strong>
                    <small>
                      {m.propiedad} · {m.creadoEn.slice(0, 10).split("-").reverse().join("-")}
                      {m.reporta ? ` · ${m.reporta}` : ""}
                      {m.costo != null ? ` · costo ${clp(m.costo)}` : ""}
                    </small>
                    {m.detalle ? <small>{m.detalle}</small> : null}
                  </div>
                  {gestiona ? (
                    <form action={cambiarEstadoMantencionAccion} className="prop-pie-form">
                      <input type="hidden" name="id" value={m.id} />
                      <select name="estado" className="entrada" defaultValue={m.estado} aria-label="Estado">
                        {(Object.keys(NOMBRE_MANT) as (keyof typeof NOMBRE_MANT)[]).map((e) => (
                          <option key={e} value={e}>
                            {NOMBRE_MANT[e]}
                          </option>
                        ))}
                      </select>
                      <input name="costo" className="entrada" inputMode="numeric" placeholder="Costo" defaultValue={m.costo ?? ""} aria-label="Costo en pesos" style={{ width: 110 }} />
                      <button className="btn btn-secundario btn-chico">Guardar</button>
                    </form>
                  ) : (
                    <span className={`etiqueta ${m.estado === "resuelta" ? "etiqueta-activo" : "etiqueta-pendiente"}`}>{NOMBRE_MANT[m.estado]}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </Seccion>
      </div>
    </>
  );
}
