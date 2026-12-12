import type { Metadata } from "next";
import Link from "next/link";
import { Icono } from "@/components/Iconos";
import { BarraEnlace } from "@/components/bolsa/BarraEnlace";
import { PanoramaHoy } from "@/components/inversion/PanoramaHoy";
import { AvisoCorto } from "@/components/inversion/AvisoInversion";
import type { NombreIcono } from "@/components/Iconos";

export const metadata: Metadata = {
  title: "Inversión",
  description: "Mide si tu meta de inversión es realista, analiza mercados y negocios, y revisa los tratados de Chile. Herramientas educativas y sin comisiones.",
};

type Tarea = { id: string; icono: NombreIcono; titulo: string; texto: string; acciones: { texto: string; href: string; secundaria?: boolean }[] };

const TAREAS: Tarea[] = [
  { id: "mercado", icono: "mercado", titulo: "Analizar el mercado", texto: "Gráficos, velas, motores, indicadores y day trading; además de resultados y fundamentos de la empresa.", acciones: [{ texto: "Abrir mercado", href: "/inversion/analizar" }] },
  { id: "meta", icono: "objetivo", titulo: "¿Es realista mi objetivo de inversión?", texto: "Compara tu capital, aporte, objetivo y plazo con distintos escenarios históricos.", acciones: [{ texto: "Evaluar mi objetivo", href: "/inversion/simulador" }] },
  { id: "oportunidades", icono: "mercado", titulo: "Oportunidades de negocio en Chile", texto: "Negocios y servicios que se necesitan ahora, detectados en noticias recientes, con su fundamento, la inversión inicial y la rentabilidad estimada.", acciones: [{ texto: "Ver oportunidades", href: "/inversion/oportunidades" }] },
  { id: "negocio", icono: "negocio", titulo: "Evaluar o mejorar un negocio", texto: "Escenarios, punto de equilibrio y capital necesario. Compara lo que estimaste con lo que realmente pasó para mejorar cada estudio.", acciones: [{ texto: "Estimación rápida", href: "/inversion/motor/rapido" }, { texto: "Estudio completo", href: "/inversion/motor", secundaria: true }] },
  { id: "fundamentos", icono: "fundamentos", titulo: "Analizar fundamentos", texto: "Consulta resultados de empresas y revisa valoración, calidad, deuda y riesgos.", acciones: [{ texto: "Ver fundamentos", href: "/inversion/fundamentos" }] },
  { id: "invertir", icono: "globo", titulo: "Invertir entre Chile y otro país", texto: "Acuerdos, doble tributación y fuentes oficiales.", acciones: [{ texto: "Invierto afuera", href: "/inversion/tratados?op=invertir_afuera" }, { texto: "Invierto en Chile", href: "/inversion/tratados?op=invertir_en_chile", secundaria: true }] },
  { id: "comercio", icono: "comercio", titulo: "Exportar o importar", texto: "Aranceles y acuerdos por país, y su lado legal.", acciones: [{ texto: "Exporto", href: "/inversion/tratados?op=exportar" }, { texto: "Importo", href: "/inversion/tratados?op=importar", secundaria: true }] },
];

export default function LandingInversion() {
  return (
    <div className="inv-pagina">
      <header className="inv-hero inv-hero-land inv-hero-compacto">
        <div className="contenedor">
          <p className="sala-kicker">Inversión</p>
          <h1>¿Qué quieres mirar hoy?</h1>
          <div className="sala-buscar"><BarraEnlace grande /></div>
        </div>
      </header>

      <div className="contenedor inv-land-cuerpo">
        <PanoramaHoy />
        <ul className="hub-tareas" aria-label="Qué quieres hacer">
          {TAREAS.map((t) => {
            const una = t.acciones.length === 1 ? t.acciones[0]! : null;
            return (
              <li key={t.id} className={`hub-tarea${t.id === "mercado" ? " hub-tarea-principal" : ""}${una ? " hub-tarea-enlace" : ""}`}>
                <Icono nombre={t.icono} tam={26} />
                <h2>{una ? <Link href={una.href} className="hub-total">{t.titulo}</Link> : t.titulo}</h2>
                <p>{t.texto}</p>
                <div className="hub-acciones">
                  {una ? (
                    <span className="btn inv-btn inv-btn-auto" aria-hidden="true">{una.texto}</span>
                  ) : (
                    t.acciones.map((a) => (
                      <Link key={a.href} href={a.href} className={`btn inv-btn inv-btn-auto${a.secundaria ? " hub-sec" : ""}`}>{a.texto}</Link>
                    ))
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        <ul className="hub-confianza" aria-label="Lo que incluye">
          {["Herramienta educativa", "Sin comisiones", "Mercado y simulador no guardan tus datos", "No toca tu dinero"].map((t) => (
            <li key={t}><Icono nombre="check" tam={16} />{t}</li>
          ))}
        </ul>

        <AvisoCorto />
        <p className="inv-volver">
          ¿Buscabas orientación legal? <Link href="/casos">Ir a casos legales</Link>.
        </p>
      </div>
    </div>
  );
}
