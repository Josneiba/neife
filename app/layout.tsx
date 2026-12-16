import type { Metadata, Viewport } from "next";
import "@fontsource-variable/ibm-plex-sans";
import "@fontsource/cinzel/400.css";
import "@fontsource/cinzel/600.css";
import "@fontsource/cinzel/700.css";
import "@fontsource/cormorant-garamond/400.css";
import "@fontsource/cormorant-garamond/400-italic.css";
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/600.css";
import "@fontsource/cormorant-garamond/700.css";
import "./globals.css";
import "./tema.css";
import "./inversion.css";
import "./inversion-tema.css";
import "./tratados.css";
import "./mesa.css";
import "./bolsa.css";
import "./hub.css";
import "./analizar.css";
import "./ranking.css";
import "./sala.css";
import "./resumen.css";
import "./portada.css";
import "./ajustes-ui.css";
import "./panorama-dinamico.css";
import "./motor.css";
import { BarraNavegacion } from "@/components/BarraNavegacion";
import { connection } from "next/server";

export const metadata: Metadata = {
  title: { default: "Neife", template: "%s | Neife" },
  icons: { icon: "/icon.png", apple: "/icon.png" },
  description: "Neife reúne herramientas para ordenar tus casos legales, inversiones y propiedades.",
};

export const viewport: Viewport = {
  themeColor: "#3b4848",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection();
  return (
    <html lang="es-CL">
      <body>
        <a href="#contenido" className="saltar">
          Saltar al contenido
        </a>
        <BarraNavegacion />
        {children}
      </body>
    </html>
  );
}
