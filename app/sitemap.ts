import type { MetadataRoute } from "next";
import { urlSitio } from "@/lib/sitio";
import { MATERIAS } from "@/lib/materias";
import { listarAsesoresPublicos } from "@/lib/datos";
import { cargarTratados } from "@/lib/tratados/datos";
import { HERRAMIENTAS, RECORRIDOS } from "@/lib/propiedades/herramientas/catalogo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = urlSitio();
  const estaticas = ["", "/casos", "/asesoria", "/calculadoras", "/inversion", "/inversion/analizar", "/inversion/simulador", "/inversion/motor", "/inversion/motor/rapido", "/inversion/oportunidades", "/inversion/oportunidades/local", "/inversion/tratados", "/casos/comercio-exterior", "/propiedades", "/propiedades/herramientas", "/propiedades/corredores", ...RECORRIDOS.map((r) => `/propiedades/recorridos/${r.nombre}`), ...HERRAMIENTAS.map((h) => `/propiedades/herramientas/${h.slug}`), "/terminos", "/privacidad", "/cookies"].map((ruta) => ({
    url: `${base}${ruta}`,
    changeFrequency: "monthly" as const,
    priority: ruta === "" ? 1 : 0.6,
  }));
  const cargaTratados = cargarTratados();
  const fichasTratados: MetadataRoute.Sitemap = cargaTratados.ok
    ? cargaTratados.datos.acuerdos.map((acuerdo) => ({
        url: `${base}/inversion/tratados/${acuerdo.id}`,
        changeFrequency: "monthly" as const,
        priority: 0.5,
      }))
    : [];
  const guias = MATERIAS.map((materia) => ({
    url: `${base}/guia/${materia.clave}`,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));
  let asesores: MetadataRoute.Sitemap = [];
  try {
    asesores = (await listarAsesoresPublicos()).map((asesor) => ({
      url: `${base}/a/${asesor.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.5,
    }));
  } catch (error) {
    console.error("No se pudieron incluir los perfiles públicos en el sitemap.", error);
  }
  return [...estaticas, ...guias, ...fichasTratados, ...asesores];
}
