import type { Metadata } from "next";
import Link from "next/link";
import { Icono } from "@/components/Iconos";
import { BarraEnlace } from "@/components/bolsa/BarraEnlace";
import { MercadoVivo } from "@/components/bolsa/MercadoVivo";
import { AvisoCorto } from "@/components/inversion/AvisoInversion";
import type { NombreIcono } from "@/components/Iconos";

export const metadata: Metadata = {
  title: "Inversión",
  description: "Mide si tu meta de inversión es realista, lee una acción, ETF o cripto con datos reales y revisa los tratados de Chile. Herramientas educativas, sin comisiones y sin guardar lo que escribes.",
};

type Tarea = { id: string; icono: NombreIcono; titulo: string; texto: string; acciones: { texto: string; href: string; secundaria?: boolean }[] };

const TAREAS: Tarea[] = [
  { id: "mercado", icono: "tendencia", titulo: "Analizar el mercado", texto: "Acciones, ETF, criptomonedas y divisas con el gráfico, las velas y las herramientas de análisis en un mismo espacio.", acciones: [{ texto: "Abrir mercado", href: "/inversion/analizar" }] },
  { id: "meta", icono: "tendencia", titulo: "¿Es realista mi objetivo de inversión?", texto: "Compara tu capital, aporte, objetivo y plazo con distintos escenarios históricos.", acciones: [{ texto: "Evaluar mi objetivo", href: "/inversion/simulador" }] },
  { id: "invertir", icono: "balanza", titulo: "Invertir entre Chile y otro país", texto: "Acuerdos, doble tributación y fuentes oficiales.", acciones: [{ texto: "Invierto afuera", href: "/inversion/tratados?op=invertir_afuera" }, { texto: "Invierto en Chile", href: "/inversion/tratados?op=invertir_en_chile", secundaria: true }] },
  { id: "comercio", icono: "edificio", titulo: "Exportar o importar", texto: "Aranceles y acuerdos por país, y su lado legal.", acciones: [{ texto: "Exporto", href: "/inversion/tratados?op=exportar" }, { texto: "Importo", href: "/inversion/tratados?op=importar", secundaria: true }] },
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

      <MercadoVivo cinta titulo="Mercado ahora" />
      <div className="contenedor inv-land-cuerpo">
        <ul className="hub-tareas" aria-label="Qué quieres hacer">
          {TAREAS.map((t) => (
            <li key={t.id} className={`hub-tarea${t.id === "mercado" ? " hub-tarea-principal" : ""}`}>
              <Icono nombre={t.icono} tam={26} />
              <h2>{t.titulo}</h2>
              <p>{t.texto}</p>
              <div className="hub-acciones">
                {t.acciones.map((a) => (
                  <Link key={a.href} href={a.href} className={`btn inv-btn inv-btn-auto${a.secundaria ? " hub-sec" : ""}`}>{a.texto}</Link>
                ))}
              </div>
            </li>
          ))}
        </ul>

        <ul className="hub-confianza" aria-label="Lo que incluye">
          {["Herramienta educativa", "Sin comisiones", "No guarda lo que escribes", "No toca tu dinero"].map((t) => (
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
