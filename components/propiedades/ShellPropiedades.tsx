"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { salir } from "@/lib/acciones/auth";
import { elegirRolAccion } from "@/lib/acciones/propiedades";
import { IconoCrm, type NombreIconoCrm } from "@/components/crm/IconosCrm";
import { MenuCtx } from "@/components/panel/MenuContext";
import { ROLES_PROP, type RolProp } from "@/lib/propiedades/calculo";

type Item = { href: string; texto: string; icono: NombreIconoCrm };

const B = "/propiedades/panel";

/** Accesos de la barra inferior y del menú, según el rol. Pocos y claros: lo justo para administrar un arriendo. */
const NAV: Record<RolProp, Item[]> = {
  propietario: [
    { href: B, texto: "Inicio", icono: "inicio" },
    { href: `${B}/propiedades`, texto: "Propiedades", icono: "edificio" },
    { href: `${B}/pagos`, texto: "Pagos", icono: "billete" },
    { href: `${B}/mantenciones`, texto: "Mantenciones", icono: "herramienta" },
  ],
  corredor: [
    { href: B, texto: "Inicio", icono: "inicio" },
    { href: `${B}/propiedades`, texto: "Cartera", icono: "edificio" },
    { href: `${B}/pagos`, texto: "Pagos", icono: "billete" },
    { href: `${B}/mantenciones`, texto: "Mantenciones", icono: "herramienta" },
  ],
  arrendatario: [
    { href: B, texto: "Mi arriendo", icono: "inicio" },
    { href: `${B}/pagos`, texto: "Pagos", icono: "billete" },
    { href: `${B}/mantenciones`, texto: "Mantenciones", icono: "herramienta" },
  ],
};

const enRuta = (pathname: string, base: string) => pathname === base || pathname.startsWith(base + "/");

/** Marco de Propiedades: mismo menú ☰, barra inferior y estilo que el panel de Neife. */
export function ShellPropiedades({
  nombre,
  email,
  rol,
  roles,
  avisos,
  children,
}: {
  nombre: string;
  email: string;
  rol: RolProp;
  roles: RolProp[];
  avisos: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [abierto, setAbierto] = useState(false);
  useEffect(() => setAbierto(false), [pathname]);
  useEffect(() => {
    if (!abierto) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    window.addEventListener("keydown", tecla);
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", tecla);
      document.body.style.overflow = antes;
    };
  }, [abierto]);
  const menu = useMemo(() => ({ abrir: () => setAbierto(true), avisos }), [avisos]);
  const items = NAV[rol];
  const nombreRol = ROLES_PROP.find((r) => r.clave === rol)?.nombre ?? "";
  const activo = (href: string) => (href === B ? pathname === B : enRuta(pathname, href));

  return (
    <MenuCtx.Provider value={menu}>
      <div className="app panel-shell">
        {abierto ? <button type="button" className="ps-velo" aria-label="Cerrar el menú" onClick={() => setAbierto(false)} /> : null}
        <aside className={`ps-menu${abierto ? " abierto" : ""}`} aria-hidden={!abierto} aria-label="Menú de Propiedades" inert={!abierto}>
          <div className="ps-menu-cab">
            <div>
              <small>{nombreRol}</small>
              <strong>{nombre}</strong>
              <small className="ps-correo">{email}</small>
            </div>
            <button type="button" className="crm-icono-boton" aria-label="Cerrar el menú" onClick={() => setAbierto(false)}>
              <IconoCrm nombre="cerrar" tam={22} />
            </button>
          </div>
          <nav className="ps-menu-nav">
            <section aria-label="Secciones">
              <h2 className="ps-grupo">Propiedades</h2>
              {items.map((i) => (
                <Link key={i.href} href={i.href} aria-current={activo(i.href) ? "page" : undefined}>
                  <IconoCrm nombre={i.icono} tam={22} />
                  <span>{i.texto}</span>
                </Link>
              ))}
            </section>
            <section aria-label="Rol">
              <h2 className="ps-grupo">Usar como</h2>
              {roles
                .filter((r) => r !== rol)
                .map((r) => (
                  <form key={r} action={elegirRolAccion}>
                    <input type="hidden" name="rol" value={r} />
                    <button type="submit" className="ps-salir">
                      <IconoCrm nombre="intercambio" tam={22} />
                      <span>{ROLES_PROP.find((x) => x.clave === r)?.nombre}</span>
                    </button>
                  </form>
                ))}
              {roles.length < 3 ? (
                <Link href={`${B}/rol`}>
                  <IconoCrm nombre="mas" tam={22} />
                  <span>Agregar otro rol</span>
                </Link>
              ) : null}
            </section>
            <section aria-label="Cuenta">
              <Link href="/propiedades">
                <IconoCrm nombre="externo" tam={22} />
                <span>Sobre Propiedades</span>
              </Link>
              <Link href="/">
                <IconoCrm nombre="externo" tam={22} />
                <span>Inicio de Neife</span>
              </Link>
              <form action={salir}>
                <button type="submit" className="ps-salir">
                  <IconoCrm nombre="salir" tam={22} />
                  <span>Salir</span>
                </button>
              </form>
            </section>
          </nav>
        </aside>

        <main id="contenido" className="principal ps-principal">
          {children}
        </main>

        <nav className="ps-nav" aria-label="Secciones principales">
          {items.map((s) => (
            <Link key={s.href} href={s.href} aria-current={activo(s.href) ? "page" : undefined} className={activo(s.href) ? "activa" : undefined}>
              <span className="ps-nav-icono">
                <IconoCrm nombre={s.icono} tam={22} />
              </span>
              <span>{s.texto}</span>
            </Link>
          ))}
        </nav>
      </div>
    </MenuCtx.Provider>
  );
}
