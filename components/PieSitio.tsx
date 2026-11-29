import Link from "next/link";
import { SITIO } from "@/lib/contenido";
import { Logo } from "./Logo";
import { AccionLanding } from "./AccionLanding";

export function PieSitio() {
  return (
    <footer className="pie">
      <div className="contenedor pie-interior">
        <div className="pie-marca">
          <Logo />
          <p>© {new Date().getFullYear()} {SITIO.nombre}. Casos legales, inversión educativa y propiedades, en {SITIO.ciudad}. Orientación general: no reemplaza a un abogado ni a un asesor financiero.</p>
        </div>
        <nav className="pie-enlaces" aria-label="Información">
          <Link href="/casos">Casos legales</Link>
          <Link href="/propiedades">Propiedades</Link>
          <AccionLanding ubicacion="pie" />
          <Link href="/calculadoras">Calculadoras</Link>
          <Link href="/inversion">Inversión</Link>
          <Link href="/privacidad">Privacidad</Link>
          <Link href="/terminos">Términos</Link>
          <Link href="/cookies">Cookies</Link>
          <Link href="/ingresar">Ingresar</Link>
        </nav>
      </div>
    </footer>
  );
}
