"use client";

import { useState, type FormEvent } from "react";
import { GraficoVelas } from "@/components/bolsa/GraficoVelas";
import { PanelAnalisis } from "@/components/bolsa/PanelAnalisis";
import { closedOnly } from "@/lib/bolsa/motor/candles";
import { TF_1D } from "@/lib/bolsa/tipos";
import { leerEmpresaCsv, leerHistorialCsv, resumirEmpresa, type CalidadImportada, type ResumenEmpresa } from "@/lib/bolsa/importacion-local";
import { leerLargo } from "@/lib/bolsa/lectura";
import type { Mercado } from "@/lib/bolsa/tipos";
import { mesaBolsa } from "@/lib/mesa/mesas/bolsa";

const MAX_ARCHIVO = 1_000_000;
const MONEDA_MERCADO: Record<Mercado, string> = { accion: "Acción", etf: "ETF", cripto: "Criptomoneda", divisa: "Par de divisas", materia: "Materia prima", indice: "Índice" };
const fmt = (n: number, d = 2) => n.toLocaleString("es-CL", { maximumFractionDigits: d });
const fmtPct = (n: number | null) => n === null ? "Sin datos suficientes" : `${fmt(n, 1)} %`;
const fmtMonto = (n: number | null, moneda: string) => n === null ? "Sin datos suficientes" : `${moneda === "No especificada" ? "" : `${moneda} `}${fmt(n, 2)}`;

type InformeLocal = {
  velas: CalidadImportada["velas"];
  calidad: CalidadImportada;
  lectura: ReturnType<typeof leerLargo>;
  mesa: ReturnType<typeof mesaBolsa>;
  fuente: string;
};

function puntosEmpresa(resumen: ResumenEmpresa): string[] {
  const puntos: string[] = [];
  if (resumen.cambioIngresosPct !== null) {
    puntos.push(`Los ingresos variaron ${fmtPct(resumen.cambioIngresosPct)} frente al período anterior disponible.`);
  }
  if (resumen.margenOperativoPct !== null) {
    puntos.push(`El resultado operativo equivale a ${fmtPct(resumen.margenOperativoPct)} de los ingresos del período.`);
  }
  if (resumen.margenNetoPct !== null) {
    puntos.push(`El resultado neto equivale a ${fmtPct(resumen.margenNetoPct)} de los ingresos del período.`);
  }
  if (resumen.margenFlujoCajaPct !== null) {
    puntos.push(`El flujo de caja libre equivale a ${fmtPct(resumen.margenFlujoCajaPct)} de los ingresos.`);
  }
  if (resumen.deudaNeta !== null) {
    puntos.push(resumen.deudaNeta > 0
      ? `La deuda supera el efectivo en ${fmtMonto(resumen.deudaNeta, resumen.actual.moneda)}.`
      : `El efectivo supera la deuda en ${fmtMonto(Math.abs(resumen.deudaNeta), resumen.actual.moneda)}.`);
  }
  return puntos;
}

export function ImportarDatosLocal({ simbolo, mercado, enlaceOriginal }: {
  simbolo: string;
  mercado: Mercado;
  enlaceOriginal: string | null;
}) {
  const [csvHistorial, setCsvHistorial] = useState("");
  const [csvEmpresa, setCsvEmpresa] = useState("");
  const [informe, setInforme] = useState<InformeLocal | null>(null);
  const [empresa, setEmpresa] = useState<ResumenEmpresa | null>(null);
  const [error, setError] = useState("");
  const ticker = mercado === "divisa" && /^[A-Z]{3}\/[A-Z]{3}$/.test(simbolo)
    ? `${simbolo.replace("/", "")}=X`
    : simbolo.replace(/\//g, "-");
  const baseYahoo = `https://finance.yahoo.com/quote/${encodeURIComponent(ticker)}`;

  const cargarArchivo = async (archivo: File | undefined) => {
    if (!archivo) return;
    if (archivo.size > MAX_ARCHIVO) {
      setError("El archivo supera el límite local de 1 MB.");
      return;
    }
    try {
      setCsvHistorial(await archivo.text());
      setError("");
    } catch {
      setError("No se pudo leer el archivo seleccionado.");
    }
  };

  const analizar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setInforme(null);
    setEmpresa(null);
    try {
      if (!csvHistorial.trim() && !csvEmpresa.trim()) {
        throw new Error("Pega un historial de precios o una tabla de cifras de la empresa.");
      }

      if (csvHistorial.trim()) {
        const importado = leerHistorialCsv(csvHistorial, mercado);
        const ahora = Date.now();
        const velas = closedOnly(importado.velas, TF_1D, ahora).slice(-2_500);
        if (velas.length < 60) throw new Error(`Solo hay ${velas.length} velas diarias cerradas; se necesitan al menos 60.`);
        const lectura = leerLargo(velas, mercado);
        const calidad = {
          invalidas: importado.invalidas,
          duplicadas: importado.duplicadas,
          huecos: importado.huecos,
          velasFaltantes: importado.velasFaltantes,
        };
        const mesa = mesaBolsa({
          activo: simbolo,
          mercado,
          fuente: "Archivo o tabla importada localmente",
          horizonte: "largo",
          largo: lectura,
          calidad,
          edadHoras: (ahora - (velas[velas.length - 1]!.t + TF_1D)) / 36e5,
          tfMs: TF_1D,
        });
        setInforme({ velas, calidad: importado, lectura, mesa, fuente: "Importación local" });
      }

      if (csvEmpresa.trim()) setEmpresa(resumirEmpresa(leerEmpresaCsv(csvEmpresa)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudieron analizar los datos pegados.");
    }
  };

  return (
    <section className="ana-importar ana-tool" aria-labelledby="ana-importar-titulo">
      <header className="ana-importar-cab">
        <div>
          <p className="ana-importar-kicker">Importación manual · cálculo local</p>
          <h2 id="ana-importar-titulo">Importar datos</h2>
          <p>Abre una fuente en otra pestaña, descarga o copia sus tablas y pégalas aquí. El análisis se calcula en este navegador; no se envían ni guardan los datos.</p>
        </div>
        <nav className="ana-importar-enlaces" aria-label="Fuentes externas para consultar">
          {enlaceOriginal ? <a href={enlaceOriginal} target="_blank" rel="noopener noreferrer">Abrir enlace original</a> : null}
          <a href={`${baseYahoo}/history/`} target="_blank" rel="noopener noreferrer">Historial de precios</a>
          {mercado === "accion" ? (
            <>
              <a href={`${baseYahoo}/financials/`} target="_blank" rel="noopener noreferrer">Resultados financieros</a>
              <a href={`${baseYahoo}/balance-sheet/`} target="_blank" rel="noopener noreferrer">Balance</a>
            </>
          ) : null}
        </nav>
      </header>

      <details className="ana-tool-detalle">
        <summary>Elegir archivo o pegar historial</summary>
        <form className="ana-importar-form" onSubmit={analizar}>
          <div className="ana-importar-precios">
            <label htmlFor="ana-csv-precios">Historial diario CSV (Date, Open, High, Low, Close, Volume)</label>
            <input type="file" accept=".csv,text/csv" onChange={(event) => void cargarArchivo(event.currentTarget.files?.[0])} />
            <textarea
              id="ana-csv-precios"
              value={csvHistorial}
              onChange={(event) => setCsvHistorial(event.currentTarget.value)}
              maxLength={MAX_ARCHIVO}
              rows={7}
              placeholder={"Date,Open,High,Low,Close,Volume\n2024-01-02,10,11,9,10.5,1000"}
            />
          </div>
          {mercado === "accion" ? (
            <div className="ana-importar-finanzas">
              <label htmlFor="ana-csv-empresa">Cifras de la empresa (period, revenue, operatingIncome, netIncome, totalDebt, cash, freeCashFlow)</label>
              <textarea
                id="ana-csv-empresa"
                value={csvEmpresa}
                onChange={(event) => setCsvEmpresa(event.currentTarget.value)}
                maxLength={MAX_ARCHIVO}
                rows={5}
                placeholder={"period,revenue,operatingIncome,netIncome,totalDebt,cash,freeCashFlow,currency\n2024,1000000,200000,120000,400000,150000,90000,USD\n2023,900000,160000,100000,350000,140000,70000,USD"}
              />
              <p>Usa la misma moneda y escala en todos los períodos. También se aceptan encabezados en español.</p>
            </div>
          ) : null}
          {error ? <p className="ana-importar-error" role="alert">{error}</p> : null}
          <button type="submit" className="ana-boton">Analizar datos importados</button>
        </form>
      </details>

      {informe ? (
        <section className="ana-importar-resultado" aria-label="Análisis del historial importado">
          <p className="ana-importar-nota">
            Se analizaron {informe.velas.length.toLocaleString("es-CL")} velas cerradas de {new Date(informe.velas[0]!.t).toISOString().slice(0, 10)} a {new Date(informe.velas[informe.velas.length - 1]!.t).toISOString().slice(0, 10)}. Se descartaron {informe.calidad.invalidas} filas inválidas y {informe.calidad.duplicadas} duplicadas; las brechas no se rellenan.
          </p>
          <div className="ana-espacio ana-importar-espacio">
            <div className="ana-niveles">
              <GraficoVelas velas={informe.velas} titulo={`Historial importado de ${simbolo}`} max={220} />
            </div>
            <PanelAnalisis
              mesa={informe.mesa}
              largo={informe.lectura}
              simbolo={simbolo}
              ultimo={informe.velas[informe.velas.length - 1]!.c}
              fecha={new Date(informe.velas[informe.velas.length - 1]!.t).toISOString().slice(0, 10)}
              fuente={informe.fuente}
              mercado={MONEDA_MERCADO[mercado]}
            />
          </div>
        </section>
      ) : null}

      {empresa ? (
        <section className="ana-empresa-local" aria-label="Resumen de cifras financieras importadas">
          <header>
            <h3>Cifras de empresa · {empresa.actual.periodo}</h3>
            <p>Valores y períodos proporcionados por ti; Neife no los verifica con la página externa.</p>
          </header>
          <dl className="ana-empresa-metricas">
            <div><dt>Ingresos</dt><dd>{fmtMonto(empresa.actual.ingresos ?? null, empresa.actual.moneda)}</dd></div>
            <div><dt>Cambio de ingresos vs. período anterior</dt><dd>{fmtPct(empresa.cambioIngresosPct)}</dd></div>
            <div><dt>Margen operativo</dt><dd>{fmtPct(empresa.margenOperativoPct)}</dd></div>
            <div><dt>Margen neto</dt><dd>{fmtPct(empresa.margenNetoPct)}</dd></div>
            <div><dt>Margen de flujo de caja libre</dt><dd>{fmtPct(empresa.margenFlujoCajaPct)}</dd></div>
            <div><dt>Deuda neta (deuda menos efectivo)</dt><dd>{fmtMonto(empresa.deudaNeta, empresa.actual.moneda)}</dd></div>
          </dl>
          <ul className="ana-empresa-puntos">
            {puntosEmpresa(empresa).map((punto) => <li key={punto}>{punto}</li>)}
            {!puntosEmpresa(empresa).length ? <li>La tabla no contiene suficientes cifras para calcular márgenes o variaciones.</li> : null}
          </ul>
          <p className="ana-importar-nota">Estos cálculos describen los datos pegados, no valoran la empresa ni constituyen una recomendación.</p>
        </section>
      ) : null}
    </section>
  );
}
