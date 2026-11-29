import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { contextoProp } from "@/lib/propiedades/sesion";
import { hoyLocal } from "@/lib/crm/fechas";
import { urlSitio } from "@/lib/sitio";
import * as prop from "@/lib/propiedades/servicio";
import { NOMBRE_TIPO, clp, diasParaTermino } from "@/lib/propiedades/calculo";
import {
  archivarPropiedadAccion,
  asignarCorredorAccion,
  crearArriendoAccion,
  nuevaInvitacionAccion,
  quitarCorredorAccion,
  terminarArriendoAccion,
} from "@/lib/acciones/propiedades";
import { BarraApp } from "@/components/panel/BarraApp";
import { Seccion } from "@/components/crm/Piezas";
import { BotonCopiar } from "@/components/BotonCopiar";
import { BotonEnviar } from "@/components/BotonEnviar";
import { AvisoAccion, EtiquetaPago, uno } from "@/components/propiedades/Piezas";

export const metadata: Metadata = { title: "Propiedad" };
export const dynamic = "force-dynamic";

const fechaDMA = (f: string) => f.split("-").reverse().join("-");

export default async function DetallePropiedad({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id: idTxt } = await params;
  const sp = await searchParams;
  const { u, rol } = await contextoProp();
  const id = Number(idTxt);
  if (!Number.isInteger(id) || rol === "arrendatario") notFound();
  let p: prop.Propiedad;
  try {
    p = await prop.propiedadGestionable(u.id, id);
  } catch (error) {
    if (error instanceof prop.ErrorProp) notFound();
    throw error;
  }
  const hoy = hoyLocal();
  const arriendo = await prop.arriendoVigenteDePropiedad(u.id, id);
  if (arriendo) await prop.asegurarPagosArriendo(arriendo.id, hoy);
  const pagos = arriendo ? (await prop.listarPagos(u.id, rol, hoy, 200)).filter((x) => x.propiedadId === id).slice(0, 6) : [];
  const esDueno = p.propietarioId === u.id;
  const token = uno(sp.invitacion);
  const enlace = token && /^[a-f0-9]{48}$/.test(token) ? `${urlSitio()}/propiedades/invitacion/${token}` : null;

  return (
    <>
      <BarraApp titulo={p.nombre} volver="/propiedades/panel/propiedades" />
      <div className="crm-pagina">
        <AvisoAccion error={uno(sp.error)} ok={uno(sp.ok)} />
        <div className="prop-caja">
          <dl className="prop-datos">
            <div><dt>Dirección</dt><dd>{p.direccion}{p.comuna ? `, ${p.comuna}` : ""}</dd></div>
            <div><dt>Tipo</dt><dd>{NOMBRE_TIPO[p.tipo]}</dd></div>
            <div><dt>Dueño</dt><dd>{p.propietarioNombre}</dd></div>
            <div><dt>Renta esperada</dt><dd>{p.rentaObjetivo ? clp(p.rentaObjetivo) : "—"}</dd></div>
          </dl>
        </div>

        {enlace ? (
          <Seccion titulo="Enlace para el arrendatario">
            <p>Envíale este enlace a {arriendo?.arrendatario ?? "tu arrendatario"}. Sirve 30 días y se muestra solo ahora.</p>
            <p className="prop-enlace-invitacion">{enlace}</p>
            <p style={{ marginTop: 8 }}>
              <BotonCopiar texto="Copiar enlace" valor={enlace} />
            </p>
          </Seccion>
        ) : null}

        <Seccion titulo="Arriendo">
          {arriendo ? (
            <div className="prop-caja">
              <dl className="prop-datos">
                <div><dt>Arrendatario</dt><dd>{arriendo.arrendatario}{arriendo.vinculado ? "" : " (sin cuenta vinculada)"}</dd></div>
                <div><dt>Renta</dt><dd>{clp(arriendo.renta)}</dd></div>
                <div><dt>Día de pago</dt><dd>{arriendo.diaPago}</dd></div>
                <div><dt>Contrato</dt><dd>{fechaDMA(arriendo.inicio)} a {fechaDMA(arriendo.termino)} ({Math.max(diasParaTermino(arriendo.termino, hoy), 0)} días)</dd></div>
                <div><dt>Garantía</dt><dd>{arriendo.garantia ? clp(arriendo.garantia) : "—"}</dd></div>
                <div><dt>Correo</dt><dd>{arriendo.email || "—"}</dd></div>
              </dl>
              <div className="prop-pie-form" style={{ marginTop: 14 }}>
                {arriendo.vinculado ? null : (
                  <form action={nuevaInvitacionAccion}>
                    <input type="hidden" name="id" value={arriendo.id} />
                    <input type="hidden" name="propiedad" value={p.id} />
                    <button className="btn btn-secundario btn-chico">Generar enlace de invitación</button>
                  </form>
                )}
                <form action={terminarArriendoAccion}>
                  <input type="hidden" name="id" value={arriendo.id} />
                  <input type="hidden" name="propiedad" value={p.id} />
                  <button className="btn btn-secundario btn-chico">Terminar arriendo</button>
                </form>
              </div>
            </div>
          ) : (
            <form action={crearArriendoAccion} className="prop-form">
              <input type="hidden" name="id" value={p.id} />
              <div className="campo">
                <label htmlFor="nombre">Nombre del arrendatario</label>
                <input id="nombre" name="nombre" className="entrada" required maxLength={100} />
              </div>
              <div className="campo">
                <label htmlFor="email">Correo del arrendatario (opcional)</label>
                <input id="email" name="email" type="email" className="entrada" maxLength={160} />
              </div>
              <div className="dos">
                <div className="campo">
                  <label htmlFor="renta">Renta mensual (CLP)</label>
                  <input id="renta" name="renta" className="entrada" inputMode="numeric" required defaultValue={p.rentaObjetivo || ""} />
                </div>
                <div className="campo">
                  <label htmlFor="dia_pago">Día de pago (1 a 28)</label>
                  <input id="dia_pago" name="dia_pago" type="number" min={1} max={28} className="entrada" required defaultValue={5} />
                </div>
              </div>
              <div className="dos">
                <div className="campo">
                  <label htmlFor="inicio">Inicio del contrato</label>
                  <input id="inicio" name="inicio" type="date" className="entrada" required defaultValue={hoy} />
                </div>
                <div className="campo">
                  <label htmlFor="termino">Término del contrato</label>
                  <input id="termino" name="termino" type="date" className="entrada" required />
                </div>
              </div>
              <div className="campo">
                <label htmlFor="garantia">Garantía (CLP, opcional)</label>
                <input id="garantia" name="garantia" className="entrada" inputMode="numeric" defaultValue="0" />
              </div>
              <BotonEnviar>Registrar arriendo</BotonEnviar>
            </form>
          )}
        </Seccion>

        {pagos.length > 0 ? (
          <Seccion titulo="Últimos pagos" enlace={{ href: "/propiedades/panel/pagos", texto: "Ver todos" }}>
            <div className="prop-caja">
              {pagos.map((g) => (
                <div key={g.id} className="prop-fila">
                  <div>
                    <strong>{g.periodo}</strong>
                    <small>{clp(g.monto)} · vence {fechaDMA(g.vence)}</small>
                  </div>
                  <EtiquetaPago estado={g.visible} />
                </div>
              ))}
            </div>
          </Seccion>
        ) : null}

        <Seccion titulo="Corredor">
          {p.corredorId ? (
            <div className="prop-caja">
              <p>
                <strong>{p.corredorNombre}</strong> · comisión {p.comisionPct}% ·{" "}
                {p.corredorEstado === "activo" ? "administra esta propiedad" : "esperando que acepte"}
              </p>
              <form action={quitarCorredorAccion} style={{ marginTop: 10 }}>
                <input type="hidden" name="id" value={p.id} />
                <button className="btn btn-secundario btn-chico">{esDueno ? "Quitar corredor" : "Dejar de administrar"}</button>
              </form>
            </div>
          ) : esDueno ? (
            <form action={asignarCorredorAccion} className="prop-form">
              <input type="hidden" name="id" value={p.id} />
              <p className="ayuda">Si trabajas con un corredor, ingresa el correo con el que se registró en Neife. Él debe aceptar la solicitud.</p>
              <div className="dos">
                <div className="campo">
                  <label htmlFor="email_corredor">Correo del corredor</label>
                  <input id="email_corredor" name="email" type="email" className="entrada" required />
                </div>
                <div className="campo">
                  <label htmlFor="comision">Comisión (% de la renta)</label>
                  <input id="comision" name="comision" type="number" min={0} max={30} className="entrada" required defaultValue={8} />
                </div>
              </div>
              <BotonEnviar className="btn btn-secundario">Enviar solicitud</BotonEnviar>
            </form>
          ) : (
            <p className="crm-vacio">Sin corredor asignado.</p>
          )}
        </Seccion>

        {esDueno ? (
          <form action={archivarPropiedadAccion} style={{ marginTop: 24 }}>
            <input type="hidden" name="id" value={p.id} />
            <button className="btn btn-secundario btn-chico">Archivar propiedad</button>
          </form>
        ) : null}
      </div>
    </>
  );
}
