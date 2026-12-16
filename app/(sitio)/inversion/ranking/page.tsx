import type { Metadata } from "next";
import { PanelRanking } from "@/components/ranking/PanelRanking";

export const metadata: Metadata = {
  title: "Explorador de activos",
  description: "Puntuación cuantitativa de acciones, ETF, materias primas, divisas y cripto con potencial a 12 meses.",
  robots: { index: false, follow: false },
};

export default function PaginaRanking() {
  return (
    <div className="ana">
      <PanelRanking />
    </div>
  );
}
