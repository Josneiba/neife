import type { Metadata } from "next";
import Link from "next/link";
import { contextoProp } from "@/lib/propiedades/sesion";
import { hoyLocal, nombreMes } from "@/lib/crm/fechas";
import { arriendosDelArrendatario, resumen, solicitudesCorredor } from "@/lib/propiedades/servicio";
import { clp, diasParaTermino } from "@/lib/propiedades/calculo";
import { responderCorredorAccion } from "@/lib/acciones/propiedades";
import { BarraApp, IconoBarra } from "@/components/panel/BarraApp";
import { Baldosa, Seccion, Vacio } from "@/components/crm/Piezas";
import { AvisoAccion, TarjetaKpi, uno } from "@/components/propiedades/Piezas";
import { MesaPanel } from "@/components/mesa/MesaPanel";
import { mesaPropiedades } from "@/lib/mesa/mesas/propiedades";

export const metadata: Metadata = { title: "Inicio" };
export const dynamic = "force-dynamic";

export default async function InicioPropiedades({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { u, rol } = await contextoProp();
  const hoy = hoyLocal();
  const r = await resumen(u.id, rol, hoy);
  const solicitudes = rol === "corredor" ? await solicitudesCorredor(u.id) : [];
  const arriendos = rol === "arrendatario" ? await arriendosDelArrendatario(u.id) : [];
  const p = r.pendientes;

  return (
    <>
      <BarraApp titulo={rol === "arrendatario" ? "Mi arriendo" : "Inicio"} acciones={rol === "arrendatario" ? undefined : <IconoBarra href="/propiedades/panel/propiedades/nueva" icono="mas" etiqueta="Agregar propiedad" />} />
      <div className="crm-pagina">
        <AvisoAccion error={uno(sp.error)} ok={uno(sp.ok)} />

        {(rol === "arrendatario" ? arriendos.length > 0 : r.propiedades > 0) ? (
          <MesaPanel mesa={mesaPropiedades(r, rol)} titulo={rol === "arrendatario" ? "La mesa de tu arriendo" : "La mesa de tu cartera"} icono="edificio" />
        ) : null}

        {solicitudes.length > 0 ? (
          <Seccion titulo="Solicitudes para administrar">
            {solicitudes.map((s) => (
              <div key={s.id} className="prop-fila">
                <div>
                  <strong>{s.nombre}</strong>
                  <small>
                    {s.direccion} · de {s.dueno} · comisión {s.pct}%
                  </small>
                </div>
                <div className="botones">
                  <form action={responderCorredorAccion}>
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="respuesta" value="aceptar" />
                    <button className="btn btn-primario btn-chico">Aceptar</button>
                  </form>
                  <form action={responderCorredorAccion}>
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="respuesta" value="rechazar" />
                    <button className="btn btn-secundario btn-chico">Rechazar</button>
                  </form>
                </div>
              </div>
            ))}
          </Seccion>
        ) : null}

        {rol === "arrendatario" ? (
          arriendos.length === 0 ? (
            <Vacio>Todavía no tienes un arriendo vinculado. Abre el enlace que te envió tu propietario o corredor.</Vacio>
          ) : (
            <Seccion titulo="Mi contrato">
              {arriendos.map((a) => (
                <div key={a.id} className="prop-caja" style={{ marginBottom: 10 }}>
                  <h3 style={{ margin: "0 0 10px" }}>{a.propiedad}</h3>
                  <dl className="prop-datos">
                    <div><dt>Dirección</dt><dd>{a.direccion}</dd></div>
                    <div><dt>Renta mensual</dt><dd>{clp(a.renta)}</dd></div>
                    <div><dt>Pago hasta el día</dt><dd>{a.diaPago} de cada mes</dd></div>
                    <div><dt>Contrato hasta</dt><dd>{a.termino.split("-").reverse().join("-")} ({Math.max(diasParaTermino(a.termino, hoy), 0)} días)</dd></div>
                    <div><dt>Garantía</dt><dd>{a.garantia ? clp(a.garantia) : "—"}</dd></div>
                    <div><dt>Contacto</dt><dd>{a.contacto}</dd></div>
                  </dl>
                </div>
              ))}
            </Seccion>
          )
        ) : null}

        {rol !== "arrendatario" && r.propiedades === 0 ? (
          <Vacio>
            Aún no hay propiedades. <Link href="/propiedades/panel/propiedades/nueva">Agrega la primera</Link> para ver tus indicadores.
          </Vacio>
        ) : null}

        {(rol === "arrendatario" ? arriendos.length > 0 : r.propiedades > 0) ? (
          <Seccion titulo="Indicadores clave" id="indicadores">
            <p className="crm-periodo">{nombreMes(`${r.periodo}-01`)}</p>
            <div className="crm-kpis">
              {r.indicadores.map((i) => (
                <TarjetaKpi key={i.clave} i={i} />
              ))}
            </div>
          </Seccion>
        ) : null}

        {rol === "arrendatario" ? (
          <Seccion titulo="¿Qué necesitas?">
            <div className="crm-baldosas">
              <Baldosa href="/propiedades/panel/pagos" icono="billete" texto="Mis pagos" n={p.atrasados} />
              <Baldosa href="/propiedades/panel/mantenciones" icono="herramienta" texto="Reportar o ver mantenciones" n={p.mantencionesAbiertas} />
            </div>
          </Seccion>
        ) : r.propiedades > 0 ? (
          <Seccion titulo="Por atender">
            <div className="crm-baldosas">
              <Baldosa href="/propiedades/panel/pagos" icono="check" texto="Pagos por confirmar" n={p.porConfirmar} />
              <Baldosa href="/propiedades/panel/pagos" icono="alerta" texto="Pagos atrasados" n={p.atrasados} />
              <Baldosa href="/propiedades/panel/mantenciones" icono="herramienta" texto="Mantenciones abiertas" n={p.mantencionesAbiertas} />
              <Baldosa href="/propiedades/panel/propiedades" icono="documento" texto="Contratos por vencer (60 días)" n={p.contratosPorVencer} />
            </div>
          </Seccion>
        ) : null}
      </div>
    </>
  );
}
