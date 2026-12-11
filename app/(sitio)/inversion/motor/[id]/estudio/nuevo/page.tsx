import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FormEstudio } from "@/components/motor/FormEstudio";
import { SUPUESTOS_INICIALES, aCamposFormulario } from "@/lib/motor/entrada";
import { clp, numero } from "@/lib/motor/formato";
import { periodoDe, sumarMeses } from "@/lib/motor/periodos";
import { requerirUsuarioMotor } from "@/lib/motor/acceso";
import { aprendizajeDe, listarEstudios, listarReales, obtenerEstudio, obtenerNegocio } from "@/lib/motor/servicio";

export const metadata: Metadata = { title: "Nuevo estudio · Motor de negocios", robots: { index: false, follow: false } };

export default async function PaginaNuevoEstudio({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ desde?: string }> }) {
  const id = Number((await params).id);
  const u = await requerirUsuarioMotor(`/inversion/motor/${Number.isInteger(id) ? id : ""}/estudio/nuevo`);
  if (!Number.isInteger(id) || id < 1) notFound();
  const negocio = await obtenerNegocio(u.id, id);
  if (!negocio) notFound();
  const sp = await searchParams;
  const [versiones, ap, reales] = await Promise.all([listarEstudios(id), aprendizajeDe(id), listarReales(id)]);
  const desde = Number(sp.desde) || versiones[0]?.version;
  const previo = desde ? await obtenerEstudio(id, desde) : null;

  const proximoMes = sumarMeses(periodoDe(new Date()), 1);
  const ultimoReal = reales.map((r) => r.periodo).sort().at(-1);
  const inicioSugerido = ultimoReal && sumarMeses(ultimoReal, 1) > proximoMes ? sumarMeses(ultimoReal, 1) : proximoMes;

  const ejemplos = Object.fromEntries(Object.entries(aCamposFormulario(SUPUESTOS_INICIALES)).map(([k, v]) => [k, /^\d{4,}$/.test(v) ? Number(v).toLocaleString("es-CL") : v]));
  let inicial: Record<string, string>;
  if (previo) {
    inicial = { ...aCamposFormulario(previo.supuestos), inicioPeriodo: inicioSugerido };
  } else {
    // Primer estudio: los montos parten vacíos para no anclar a la persona en números de ejemplo, y la señal de demanda sin elegir.
    inicial = { ...aCamposFormulario(SUPUESTOS_INICIALES), inicioPeriodo: inicioSugerido, tipo: negocio.modo === "existente" ? "existente" : "desde_cero", senalDemanda: "" };
    for (const k of ["inversionInicial", "capitalDisponible", "precioUnitario", "costoVariableUnitario", "costosFijosMensuales", "unidadesMesCentral"]) inicial[k] = "";
  }

  const pistas: Record<string, string> = {};
  if (ap.factor && Number(inicial.factorRealismo) === 1) {
    inicial.factorRealismo = String(ap.factor.factor);
    pistas.factorRealismo = `Precargado con la sugerencia de tu historial (${ap.factor.n} meses comparados, ${ap.factor.base}). Es un supuesto: cámbialo si no estás de acuerdo.`;
  }
  const ult3 = [...new Set(reales.filter((r) => r.metrica === "unidades").map((r) => r.periodo))].sort().slice(-3);
  if (ult3.length) {
    const prom = ult3.reduce((a, p) => a + (reales.find((r) => r.periodo === p && r.metrica === "unidades")?.valor ?? 0), 0) / ult3.length;
    pistas.unidadesMesCentral = `Tus últimos ${ult3.length} meses reales promediaron ${numero(prom)} unidades por mes.`;
  } else {
    const v3 = [...new Set(reales.filter((r) => r.metrica === "ventas").map((r) => r.periodo))].sort().slice(-3);
    if (v3.length) {
      const prom = v3.reduce((a, p) => a + (reales.find((r) => r.periodo === p && r.metrica === "ventas")?.valor ?? 0), 0) / v3.length;
      pistas.unidadesMesCentral = `Tus ventas reales de los últimos ${v3.length} meses promediaron ${clp(prom)} al mes.`;
    }
  }

  return (
    <div className="inv-pagina mt-pagina">
      <header className="inv-hero inv-hero-land inv-hero-compacto">
        <div className="contenedor">
          <p className="sala-kicker"><Link href={`/inversion/motor/${id}`}>{negocio.nombre}</Link> · Nuevo estudio</p>
          <h1>{previo ? `Estudio ${versiones.length + 1}` : "Primer estudio"}</h1>
          <p className="inv-bajada">{previo ? `Parte con los supuestos del estudio ${previo.version}. Cambia lo que haya cambiado; el anterior no se modifica.` : "Ingresa tus números. Si no sabes uno con certeza, pon tu mejor estimación: el motor la trata como supuesto y distingue lo que sabes de lo que imaginas."}</p>
        </div>
      </header>
      <div className="contenedor inv-land-cuerpo">
        <FormEstudio negocioId={id} inicial={inicial} ejemplos={ejemplos} pistas={pistas} />
        <p className="inv-volver"><Link href={`/inversion/motor/${id}`}>← Volver al negocio</Link></p>
      </div>
    </div>
  );
}
