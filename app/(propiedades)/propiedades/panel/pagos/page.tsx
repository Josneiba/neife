import type { Metadata } from "next";
import { contextoProp } from "@/lib/propiedades/sesion";
import { hoyLocal } from "@/lib/crm/fechas";
import { listarPagos } from "@/lib/propiedades/servicio";
import { clp } from "@/lib/propiedades/calculo";
import { confirmarPagoAccion, deshacerPagoAccion, informarPagoAccion } from "@/lib/acciones/propiedades";
import { BarraApp } from "@/components/panel/BarraApp";
import { Seccion, Vacio } from "@/components/crm/Piezas";
import { AvisoAccion, EtiquetaPago, uno } from "@/components/propiedades/Piezas";

export const metadata: Metadata = { title: "Pagos" };
export const dynamic = "force-dynamic";

const fechaDMA = (f: string) => f.split("-").reverse().join("-");

export default async function Pagos({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { u, rol } = await contextoProp();
  const pagos = await listarPagos(u.id, rol, hoyLocal());
  const porAtender = pagos.filter((p) => p.estado !== "pagado" && (p.visible === "atrasado" || p.estado === "informado"));
  const resto = pagos.filter((p) => !porAtender.includes(p));

  const fila = (g: (typeof pagos)[number]) => (
    <div key={g.id} className="prop-fila">
      <div>
        <strong>
          {g.propiedad} · {g.periodo}
        </strong>
        <small>
          {clp(g.monto)} · vence {fechaDMA(g.vence)}
          {rol !== "arrendatario" ? ` · ${g.arrendatario}` : ""}
          {g.pagadoEn ? ` · pagado ${g.pagadoEn.slice(0, 10).split("-").reverse().join("-")}` : ""}
        </small>
      </div>
      <div className="botones">
        <EtiquetaPago estado={g.visible} />
        {rol === "arrendatario" ? (
          g.estado === "pendiente" ? (
            <form action={informarPagoAccion}>
              <input type="hidden" name="id" value={g.id} />
              <button className="btn btn-primario btn-chico">Ya pagué</button>
            </form>
          ) : null
        ) : g.estado === "pagado" ? (
          <form action={deshacerPagoAccion}>
            <input type="hidden" name="id" value={g.id} />
            <button className="btn btn-secundario btn-chico">Deshacer</button>
          </form>
        ) : (
          <form action={confirmarPagoAccion}>
            <input type="hidden" name="id" value={g.id} />
            <button className="btn btn-primario btn-chico">Confirmar pago</button>
          </form>
        )}
      </div>
    </div>
  );

  return (
    <>
      <BarraApp titulo="Pagos" />
      <div className="crm-pagina">
        <AvisoAccion error={uno(sp.error)} ok={uno(sp.ok)} />
        {pagos.length === 0 ? (
          <Vacio>
            {rol === "arrendatario"
              ? "Aún no hay pagos. Aparecerán cuando tengas un arriendo vinculado."
              : "Aún no hay pagos. Los cobros mensuales se crean solos al registrar el arriendo de una propiedad."}
          </Vacio>
        ) : (
          <>
            {porAtender.length > 0 ? (
              <Seccion titulo={rol === "arrendatario" ? "Por pagar o confirmar" : "Por atender"}>
                <div className="prop-caja">{porAtender.map(fila)}</div>
              </Seccion>
            ) : null}
            <Seccion titulo="Historial">
              <div className="prop-caja">{resto.length ? resto.map(fila) : <p className="crm-vacio">Sin más pagos.</p>}</div>
            </Seccion>
          </>
        )}
      </div>
    </>
  );
}
