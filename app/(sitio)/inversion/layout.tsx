import type { Viewport } from "next";

/**
 * Todo lo que vive bajo /inversion lleva data-seccion="inversion": con eso el encabezado y el pie del sitio
 * toman el color de la sección (ver app/inversion-tema.css). El color del navegador en el teléfono también.
 */
export const viewport: Viewport = { themeColor: "#496d7d" };

export default function InversionLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="sec-inversion" data-seccion="inversion">
      {children}
    </div>
  );
}
