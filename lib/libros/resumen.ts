import type { Resultado } from "./tipos";
import { fechaLegible, fechaCortaCL, pesosCL } from "./fechas";
import { AVISO_LEGAL } from "./contenido";

const nombres: Record<string, string> = { laboral: "Laboral", arriendo: "Arriendos", consumidor: "Consumidor", familia: "Familia", deudas: "Deudas y cobros" };

/** Resumen en texto plano para copiar, descargar o imprimir. No incluye datos personales: solo lo que se calculó. */
export function textoResumen(res: Resultado, hoy: string): string {
  const L: string[] = [];
  L.push(`ORIENTACIÓN: ${nombres[res.libro] ?? res.libro} · ${res.situacion}`);
  L.push(`Generado el ${fechaCortaCL(hoy)} en Neife. Es una guía general, no asesoría legal.`);
  L.push("");
  if (res.resumen.length) { L.push(...res.resumen, ""); }
  if (res.alertas.length) { L.push("OJO CON ESTO"); res.alertas.forEach((a) => L.push(`- ${a.texto}`)); L.push(""); }
  if (res.favor.length) { L.push("TE FAVORECE"); res.favor.forEach((h) => L.push(`- ${h.texto}${h.norma ? ` (${h.norma})` : ""}`)); L.push(""); }
  if (res.contra.length) { L.push("PODRÍA PERJUDICARTE"); res.contra.forEach((h) => L.push(`- ${h.texto}${h.norma ? ` (${h.norma})` : ""}`)); L.push(""); }
  if (res.calculo) {
    L.push(res.calculo.titulo.toUpperCase());
    res.calculo.lineas.forEach((l) => L.push(`- ${l.concepto}: ${pesosCL(l.monto)}`));
    L.push(`Total referencial: ${pesosCL(res.calculo.total)}`);
    if (res.calculo.alternativo) {
      L.push(res.calculo.alternativo.titulo);
      res.calculo.alternativo.lineas.forEach((l) => L.push(`- ${l.concepto}: ${pesosCL(l.monto)}`));
      L.push(`Total referencial: ${pesosCL(res.calculo.alternativo.total)}`);
    }
    res.calculo.avisos.forEach((a) => L.push(`* ${a}`));
    L.push("");
  }
  if (res.acciones.length) { L.push("QUÉ HACER AHORA"); res.acciones.forEach((a, i) => L.push(`${i + 1}. [${a.cuando}] ${a.texto}`)); L.push(""); }
  if (res.plazos.length) { L.push("PLAZOS"); res.plazos.forEach((p) => L.push(`- ${p.titulo}: ${p.texto} (${fechaLegible(p.fecha)}). ${p.base}`)); L.push(""); }
  if (res.pruebas.length) { L.push("RESPALDOS"); res.pruebas.forEach((p) => L.push(`[${p.tengo ? "x" : " "}] ${p.texto}`)); L.push(""); }
  if (res.fuentes.length) { L.push("NORMAS EN QUE SE BASA"); res.fuentes.forEach((f) => L.push(`- ${f.nombre}: ${f.url}`)); L.push(""); }
  L.push(AVISO_LEGAL);
  return L.join("\n").trim() + "\n";
}
