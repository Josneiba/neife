import Link from "next/link";
import { Icono } from "@/components/Iconos";
import { INVERSION } from "@/lib/inversion/contenido";

/**
 * Bloque de la página de inicio, separado a propósito del resto (que es de casos legales).
 * La landing solo enlaza al simulador para no poner montos ingresados en la URL.
 */
export function SeccionInversion() {
  return (
    <section className="inv-banda" aria-labelledby="t-inv">
      <div className="contenedor inv-banda-interior">
        <div className="inv-banda-texto">
          <Icono nombre="balanza" tam={26} />
          <h2 id="t-inv">{INVERSION.banda.titulo}</h2>
          <p>{INVERSION.banda.texto}</p>
          <p className="inv-banda-aviso">Herramienta educativa. No es asesoría de inversión.</p>
        </div>
        <div className="inv-banda-acceso">
          <p>Define tu capital, tu meta y el plazo dentro del simulador. Con JavaScript, los cálculos se quedan en tu navegador.</p>
          <Link href="/inversion" className="btn inv-btn">Abrir el simulador</Link>
        </div>
      </div>
    </section>
  );
}
