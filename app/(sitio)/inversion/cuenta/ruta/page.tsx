import type { Metadata } from "next";
import Link from "next/link";
import { CabeceraEspacio } from "@/components/cuenta/Cabecera";
import { requerirArea } from "@/lib/cuenta/areas";
import { fechaCreado } from "@/lib/motor/formato";
import { NOMBRE_TIPO, progreso } from "@/lib/ruta/etapas";
import { listarProyectos, tareasDe } from "@/lib/ruta/servicio";

export const metadata: Metadata = { title: "Ruta por etapas · Mi espacio", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function ListaRutas() {
  const u = await requerirArea("inversion", "/inversion/cuenta/ruta");
  const proyectos = await listarProyectos(u.id);
  const filas = await Promise.all(proyectos.map(async (p) => ({ p, pr: progreso(await tareasDe(p)) })));
  return (
    <div className="inv-pagina mt-pagina">
      <CabeceraEspacio kicker="Mi espacio" titulo="Ruta por etapas" bajada="Un proyecto avanza por seis etapas: idea, validación, formalización, financiamiento, primera venta y crecimiento." volver={{ href: "/inversion/cuenta", texto: "Mi espacio" }} />
      <div className="contenedor inv-land-cuerpo">
        <p><Link className="inv-btn mt-btn" href="/inversion/cuenta/ruta/nueva">Nuevo proyecto</Link></p>
        {filas.length ? (
          <ul className="ce-proyectos">
            {filas.map(({ p, pr }) => (
              <li key={p.id} className="mt-tarjeta">
                <h2><Link href={`/inversion/cuenta/ruta/${p.id}`}>{p.nombre}</Link></h2>
                <p className="mt-ayuda">{NOMBRE_TIPO[p.tipo]} · creado el {fechaCreado(p.creadoEn)}</p>
                <progress max={pr.total} value={pr.hechas} aria-label={`${pr.hechas} de ${pr.total} tareas hechas`} />
                <p>{pr.hechas} de {pr.total} tareas hechas</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-tarjeta">Todavía no tienes proyectos. Crea el primero, o parte desde una <Link href="/inversion/oportunidades">oportunidad de negocio</Link>.</p>
        )}
      </div>
    </div>
  );
}
