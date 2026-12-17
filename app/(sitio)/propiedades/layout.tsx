import type { Viewport } from "next";
import "@/app/propiedades-tema.css";
import "@/app/propiedades-herramientas.css";
import { NavPropiedades } from "@/components/propiedades/herramientas/NavPropiedades";

/**
 * Todo lo que vive bajo /propiedades (sitio público) lleva data-seccion="propiedades": con eso el encabezado y el pie
 * toman los colores de la sección (ver app/propiedades-tema.css). El panel con cuenta (/propiedades/panel) tiene su
 * propio layout y no pasa por aquí.
 */
export const viewport: Viewport = { themeColor: "#94503f" };

export default function PropiedadesLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="sec-propiedades" data-seccion="propiedades">
      <NavPropiedades />
      <div className="pr-area">{children}</div>
    </div>
  );
}
