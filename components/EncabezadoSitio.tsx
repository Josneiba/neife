import Link from "next/link";
import { registroAbierto } from "@/lib/cuenta/registro";
import { usuarioActual } from "@/lib/auth";
import { salir } from "@/lib/acciones/auth";
import { Logo } from "./Logo";
import { EnlaceCuenta, NavSitio } from "./NavEnlaces";
import { Icono } from "./Iconos";
import { AccionLanding } from "./AccionLanding";

export async function EncabezadoSitio() {
  const usuario = await usuarioActual();
  const destino = usuario?.rol === "admin" ? "/admin" : usuario?.rol === "abogado" ? "/panel" : "/cuenta";

  return (
    <header className="encabezado">
      <div className="contenedor encabezado-interior">
        <Logo />
        <nav className="nav" aria-label="Principal">
          <NavSitio
            enlaces={[
              { href: "/casos", texto: "Casos legales", opcional: true },
              { href: "/inversion", texto: "Inversión", opcional: true },
              { href: "/propiedades", texto: "Propiedades", opcional: true },
              { href: "/asesoria", texto: "Asesores", opcional: true, compacto: true },
              { href: "/casos#contacto", texto: "Contacto", opcional: true },
              { href: "/seguir", texto: "Seguir mi caso", soloCasos: true },
            ]}
          />
          <span className="nav-sep" aria-hidden="true" />
          {usuario ? (
            <>
              <EnlaceCuenta
                href={destino}
                hrefInversion={usuario.rol === "cliente" ? "/inversion/cuenta" : destino}
                texto={usuario.rol === "cliente" ? "Mi cuenta" : "Mi panel"}
                textoInversion={usuario.rol === "cliente" ? "Mi espacio" : "Mi panel"}
              />
              <form action={salir}>
                <button type="submit" className="nav-boton nav-icono" aria-label="Salir" title="Salir">
                  <Icono nombre="salir" tam={20} className="solo-movil" />
                  <span className="txt-escritorio">Salir</span>
                </button>
              </form>
            </>
          ) : (
            <>
              <EnlaceCuenta
                href="/ingresar"
                hrefInversion="/ingresar?siguiente=%2Finversion%2Fcuenta"
                texto="Ingresar"
                textoInversion="Ingresar"
              />
              {registroAbierto() ? (
                <Link href="/registro" className="btn btn-secundario btn-chico nav-opcional">
                  Crear cuenta
                </Link>
              ) : null}
              <AccionLanding ubicacion="encabezado" />
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
