import Link from "next/link";
import { Icono } from "@/components/Iconos";
import { cargarTratados } from "@/lib/tratados/datos";
import { contarConAcuerdo, listarPaises } from "@/lib/tratados/consulta";
import { RUTA_TRATADOS } from "@/lib/tratados/operaciones";

/**
 * Banda que invita a mirar los tratados desde la landing o el simulador de Inversión.
 * Si los datos no cargan, no se muestra nada (nunca rompe la página que la contiene).
 */
export function PuenteLandingTratados({ corto = false }: { corto?: boolean }) {
  const c = cargarTratados();
  if (!c.ok) return null;
  const n = contarConAcuerdo(listarPaises(c.datos));
  return (
    <section className="tr-pagina tr-banda" aria-labelledby="tr-banda-t">
      <Icono nombre="tendencia" tam={24} />
      <p>
        <b id="tr-banda-t">{corto ? "¿Inviertes, exportas o importas con otro país?" : "Tratados internacionales de Chile"}</b>{" "}
        {corto
          ? `Chile tiene acuerdos con ${n} economías. Mira qué dicen sobre aranceles, protección de inversiones y doble tributación.`
          : `Chile tiene acuerdos comerciales con ${n} economías. Mira qué dicen sobre aranceles, inversión y doble tributación, con la fuente de cada dato. Sirve si exportas, importas o inviertes, dentro o fuera de Chile.`}
      </p>
      <Link href={RUTA_TRATADOS} className="btn inv-btn inv-btn-auto">Ver los tratados</Link>
    </section>
  );
}
