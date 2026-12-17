"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GRUPOS, HERRAMIENTAS, fichaPorSlug, herramientasDeGrupo, URL_HERRAMIENTA } from "@/lib/propiedades/herramientas/catalogo";
import type { GrupoId } from "@/lib/propiedades/herramientas/tipos";
import { Icono, type NombreIcono } from "@/components/Iconos";

const INF: Record<GrupoId, NombreIcono> = { propietario: "propiedad", arrendatario: "usuario", comprar: "edificio", vender: "negocio", corredores: "usuarios", todos: "globo" };
const BARRA: { href: string; texto: string; icono: NombreIcono; grupo?: GrupoId }[] = [
  { href: "/propiedades", texto: "Inicio", icono: "propiedad" },
  { href: "/propiedades/herramientas?grupo=propietario", texto: "Dueño", icono: "usuario", grupo: "propietario" },
  { href: "/propiedades/herramientas?grupo=arrendatario", texto: "Arriendo", icono: "lista", grupo: "arrendatario" },
  { href: "/propiedades/herramientas?grupo=comprar", texto: "Comprar", icono: "edificio", grupo: "comprar" },
  { href: "/propiedades/herramientas", texto: "Más", icono: "menu" },
];

/** Grupo activo según la dirección: una herramienta pertenece a su grupo. */
function grupoActivo(pathname: string): GrupoId | null {
  const m = /^\/propiedades\/herramientas\/([^/?#]+)/.exec(pathname);
  if (m) return fichaPorSlug(m[1])?.grupo ?? null;
  const r = /^\/propiedades\/recorridos\/([^/?#]+)/.exec(pathname);
  if (r) return r[1] === "comprar" ? "comprar" : r[1] === "vender" ? "vender" : r[1] === "arrendar" ? "arrendatario" : "propietario";
  if (pathname.startsWith("/propiedades/corredores")) return "corredores";
  return null;
}

export function BuscadorPropiedades() {
  return (
    <form className="pr-buscador" action="/propiedades/herramientas" role="search" aria-label="Buscar herramientas">
      <label htmlFor="pr-q" className="pr-sr">Buscar una herramienta</label>
      <Icono nombre="buscar" tam={18} />
      <input id="pr-q" name="q" type="search" placeholder="Buscar: garantía, contrato, dividendo…" autoComplete="off" />
      <button type="submit" className="pr-btn pr-btn-sec">Buscar</button>
    </form>
  );
}

/** Tres formatos con la misma información: barra inferior (teléfono), pestañas por rol (tablet) y lateral (escritorio). */
export function NavPropiedades() {
  const pathname = usePathname();
  const activo = grupoActivo(pathname);
  const slugActual = /^\/propiedades\/herramientas\/([^/?#]+)/.exec(pathname)?.[1];
  const esPortada = pathname === "/propiedades";
  const esHub = pathname === "/propiedades/herramientas";
  return (
    <>
      <div className="pr-subnav" role="navigation" aria-label="Roles de Propiedades">
        <div className="contenedor pr-subnav-int">
          <BuscadorPropiedades />
          <ul className="pr-tabs">
            {GRUPOS.map((g) => (
              <li key={g.id}>
                <Link href={`/propiedades/herramientas?grupo=${g.id}`} aria-current={activo === g.id ? "true" : undefined}>{g.corto}</Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <nav className="pr-lateral" aria-label="Herramientas por rol">
        {GRUPOS.map((g) => (
          <div key={g.id} className="pr-lateral-grupo">
            <p><Icono nombre={INF[g.id]} tam={16} /> {g.nombre}</p>
            <ul>
              {herramientasDeGrupo(g.id).map((h) => (
                <li key={`${g.id}-${h.id}`}>
                  <Link href={URL_HERRAMIENTA(h)} aria-current={slugActual === h.slug && activo === g.id ? "page" : undefined}>{h.tituloEnGrupo}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <nav className="pr-barra-inferior" aria-label="Accesos de Propiedades">
        <ul>
          {BARRA.map((b) => {
            const actual = b.grupo ? activo === b.grupo : b.href === "/propiedades" ? esPortada : esHub || (activo !== null && !["propietario", "arrendatario", "comprar"].includes(activo));
            return (
              <li key={b.texto}>
                <Link href={b.href} aria-current={actual ? "page" : undefined}>
                  <Icono nombre={b.icono} tam={22} />
                  <span>{b.texto}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

export const TOTAL_HERRAMIENTAS = HERRAMIENTAS.length;
