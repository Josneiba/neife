import type { Metadata } from "next";
import Link from "next/link";
import { contextoProp } from "@/lib/propiedades/sesion";
import { listarPropiedades } from "@/lib/propiedades/servicio";
import { NOMBRE_TIPO, clp } from "@/lib/propiedades/calculo";
import { BarraApp, IconoBarra } from "@/components/panel/BarraApp";
import { Vacio } from "@/components/crm/Piezas";
import { AvisoAccion, uno } from "@/components/propiedades/Piezas";

export const metadata: Metadata = { title: "Propiedades" };
export const dynamic = "force-dynamic";

export default async function ListaPropiedades({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { u, rol } = await contextoProp();
  if (rol === "arrendatario") return <Vacio>Esta sección es para propietarios y corredores.</Vacio>;
  const lista = await listarPropiedades(u.id, rol);
  return (
    <>
      <BarraApp titulo={rol === "corredor" ? "Cartera" : "Propiedades"} acciones={<IconoBarra href="/propiedades/panel/propiedades/nueva" icono="mas" etiqueta="Agregar propiedad" />} />
      <div className="crm-pagina">
        <AvisoAccion error={uno(sp.error)} ok={uno(sp.ok)} />
        {lista.length === 0 ? (
          <Vacio>
            Todavía no hay propiedades. <Link href="/propiedades/panel/propiedades/nueva">Agrega la primera</Link>.
          </Vacio>
        ) : (
          <div className="prop-caja">
            {lista.map((p) => (
              <div key={p.id} className="prop-fila">
                <Link href={`/propiedades/panel/propiedades/${p.id}`} className="prop-enlace">
                  <strong>{p.nombre}</strong>
                  <small>
                    {NOMBRE_TIPO[p.tipo]} · {p.direccion}
                    {p.comuna ? `, ${p.comuna}` : ""}
                  </small>
                  <small>
                    {p.arriendoId ? `Arrendada a ${p.arrendatario} · ${clp(p.renta)}` : p.rentaObjetivo ? `Disponible · renta esperada ${clp(p.rentaObjetivo)}` : "Disponible"}
                    {rol === "corredor" && p.propietarioId !== u.id ? ` · dueño: ${p.propietarioNombre}` : ""}
                    {p.corredorEstado === "pendiente" ? " · corredor por confirmar" : ""}
                  </small>
                </Link>
                <span className={`etiqueta ${p.arriendoId ? "etiqueta-activo" : "etiqueta-pendiente"}`}>{p.arriendoId ? "Arrendada" : "Disponible"}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
