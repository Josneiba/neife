import { SubnavInversion } from "@/components/inversion/SubnavInversion";

export default function LoadingFundamentos() {
  return (
    <div className="ana">
      <SubnavInversion actual="fundamentos" />
      <div className="ana-avisos contenedor" role="status">
        <p>Consultando cifras públicas y preparando los indicadores. Si la fuente no responde, podrás ingresar los datos manualmente.</p>
      </div>
    </div>
  );
}
