"use client";

import { useEffect, useMemo, useState } from "react";
import { PanelAnalisis } from "@/components/bolsa/PanelAnalisis";
import { Visor } from "@/components/bolsa/Visor";
import { ImportarDatosLocal } from "@/components/bolsa/ImportarDatosLocal";
import { PanelFundamentosMercado } from "@/components/fundamentos/PanelFundamentosMercado";
import type { Nivel } from "@/components/bolsa/GraficoVelas";
import { velasDemo } from "@/lib/bolsa/demo";
import type { Activo } from "@/lib/bolsa/enlace";
import { leerCorto, leerLargo } from "@/lib/bolsa/lectura";
import type { Calidad, Horizonte, Mercado } from "@/lib/bolsa/tipos";
import type { Candle } from "@/lib/bolsa/motor/types";
import { mesaBolsa } from "@/lib/mesa/mesas/bolsa";

type Datos = {
  velas: Candle[];
  tfMs: number;
  calidad: Calidad;
  fuente: string;
  ahora: number;
  alternativa: { fuenteSolicitada: string; simboloUsado: string } | null;
};

type Carga = Datos & { clave: string };
type EstadoAvisos = { clave: string; mensajes: string[] };
type EstadoCarga = { clave: string; cargando: boolean };
const INTERVALO: Record<Horizonte, string> = { intradia: "15", swing: "D", largo: "W" };
const NOMBRE_MERCADO: Record<Mercado, string> = { accion: "Acción", etf: "ETF", cripto: "Criptomoneda", divisa: "Par de divisas" };
const esNumero = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const esRegistro = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null;

function esVela(x: unknown): x is Candle {
  return esRegistro(x) && esNumero(x.t) && esNumero(x.o) && esNumero(x.h) && esNumero(x.l) && esNumero(x.c) && esNumero(x.v);
}

function esDatos(x: unknown): x is Datos {
  if (!esRegistro(x) || !Array.isArray(x.velas) || !x.velas.every(esVela) || !esNumero(x.tfMs) || !esNumero(x.ahora) || typeof x.fuente !== "string" || !esRegistro(x.calidad)) return false;
  const q = x.calidad;
  if (![q.invalidas, q.duplicadas, q.huecos, q.velasFaltantes].every(esNumero)) return false;
  return x.alternativa === null || (
    esRegistro(x.alternativa) && typeof x.alternativa.fuenteSolicitada === "string" && typeof x.alternativa.simboloUsado === "string"
  );
}

function leerRespuesta(x: unknown): Datos {
  if (!esRegistro(x)) throw new Error("La fuente local devolvió una respuesta inválida.");
  if (x.ok !== true) throw new Error(typeof x.message === "string" ? x.message : "No se pudieron cargar las velas.");
  if (!esDatos(x.data)) throw new Error("La fuente local devolvió datos incompletos.");
  return x.data;
}

export function ResultadoAutomatico({ activo, demo, horizonte, dividendo, q, avisoInicial, tv, abrirEn }: {
  activo: Activo | null;
  demo: boolean;
  horizonte: Horizonte;
  dividendo: number | null;
  q: string;
  avisoInicial: string[];
  tv: string | null;
  abrirEn: { texto: string; href: string } | null;
}) {
  const [carga, setCarga] = useState<Carga | null>(null);
  const [estadoAvisos, setEstadoAvisos] = useState<EstadoAvisos | null>(null);
  const [estadoCarga, setEstadoCarga] = useState<EstadoCarga | null>(null);
  const clave = demo
    ? `demo|${horizonte}`
    : activo?.datos
      ? `${activo.datos.fuente}|${activo.datos.simbolo}|${activo.mercado}|${horizonte}`
      : `${activo?.simbolo ?? "sin-activo"}|${horizonte}`;
  const cargaActual = carga?.clave === clave ? carga : null;
  const cargando = estadoCarga?.clave === clave ? estadoCarga.cargando : Boolean(demo || activo?.datos);
  const avisosBase = estadoAvisos?.clave === clave ? estadoAvisos.mensajes : avisoInicial;
  const avisos = activo && !demo && !activo.datos && activo.sinDatos
    ? [...avisosBase, activo.sinDatos]
    : avisosBase;

  useEffect(() => {
    let vigente = true;
    setCarga(null);
    setEstadoAvisos({ clave, mensajes: avisoInicial });

    if (demo) {
      const ahora = Date.now();
      const d = velasDemo(horizonte, ahora);
      setCarga({
        ...d,
        clave,
        calidad: { invalidas: 0, duplicadas: 0, huecos: 0, velasFaltantes: 0 },
        fuente: "Datos ficticios de demostración",
        ahora,
        alternativa: null,
      });
      setEstadoCarga({ clave, cargando: false });
      return () => { vigente = false; };
    }

    if (!activo) {
      setEstadoCarga({ clave, cargando: false });
      return () => { vigente = false; };
    }

    if (!activo.datos) {
      setEstadoCarga({ clave, cargando: false });
      return () => { vigente = false; };
    }

    const controller = new AbortController();
    const params = new URLSearchParams({
      fuente: activo.datos.fuente,
      simbolo: activo.datos.simbolo,
      horizonte,
      mercado: activo.mercado,
    });
    setEstadoCarga({ clave, cargando: true });
    void fetch(`/api/inversion/velas?${params}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        let body: unknown;
        try {
          body = await response.json();
        } catch {
          throw new Error("La fuente local devolvió una respuesta ilegible.");
        }
        return leerRespuesta(body);
      })
      .then((data) => {
        if (vigente) setCarga({ ...data, clave });
      })
      .catch((error: unknown) => {
        if (!vigente || (error instanceof Error && error.name === "AbortError")) return;
        const mensaje = error instanceof Error ? error.message : "No se pudieron cargar las velas.";
        setEstadoAvisos({ clave, mensajes: [...avisoInicial, mensaje] });
      })
      .finally(() => {
        if (vigente) setEstadoCarga({ clave, cargando: false });
      });

    return () => {
      vigente = false;
      controller.abort();
    };
  }, [activo, avisoInicial, clave, demo, horizonte]);

  const resultado = useMemo(() => {
    if (!activo || !cargaActual) return null;
    const corto = horizonte === "largo" ? undefined : leerCorto(cargaActual.velas, cargaActual.tfMs, horizonte, activo.mercado);
    const largo = horizonte === "largo" ? leerLargo(cargaActual.velas, activo.mercado, dividendo) : undefined;
    const mesa = mesaBolsa({
      activo: activo.simbolo,
      mercado: activo.mercado,
      fuente: cargaActual.fuente,
      horizonte,
      corto,
      largo,
      calidad: cargaActual.calidad,
      tfMs: cargaActual.tfMs,
      edadHoras: (cargaActual.ahora - (cargaActual.velas[cargaActual.velas.length - 1]!.t + cargaActual.tfMs)) / 36e5,
      datosDemo: demo,
    });
    const niveles: Nivel[] = [];
    if (corto?.escenario.estado === "confirmado") {
      const escenario = corto.escenario;
      if (escenario.zonaInteres) niveles.push({ etiqueta: "Zona de interés", precio: escenario.zonaInteres, tipo: "interes" });
      if (escenario.invalidacion) niveles.push({ etiqueta: "Invalida", precio: escenario.invalidacion, tipo: "invalidacion" });
      escenario.referencias.forEach((x, i) => niveles.push({ etiqueta: `Ref. ${i + 1}`, precio: x.precio, tipo: "referencia" }));
    }
    if (largo?.sma200) niveles.push({ etiqueta: "Media 200d", precio: largo.sma200, tipo: "media" });
    if (largo?.sma50) niveles.push({ etiqueta: "Media 50d", precio: largo.sma50, tipo: "media" });
    return { corto, largo, mesa, niveles };
  }, [activo, cargaActual, dividendo, demo, horizonte]);

  const ultimo = cargaActual?.velas[cargaActual.velas.length - 1];
  return (
    <div className="ana-terminal">
      <div className="ana-terminal-chart">
        <Visor
          tv={tv}
          intervalo={INTERVALO[horizonte]}
          velas={cargaActual?.velas ?? null}
          niveles={resultado?.niveles ?? []}
          abrirEn={abrirEn}
        />
        {cargaActual ? (
          <p className="ana-fuente-chart">
            Datos del motor: {cargaActual.fuente} · última vela {new Date(ultimo!.t).toISOString().slice(0, 16).replace("T", " ")} UTC. El gráfico muestra estas mismas velas.
          </p>
        ) : null}
      </div>
      <aside className="ana-terminal-tools" aria-label="Herramientas de análisis">
        {cargando ? (
          <p className="ana-terminal-estado" role="status">Consultando datos históricos para el análisis. Puedes seguir viendo el gráfico mientras carga.</p>
        ) : null}
        {avisos.map((aviso, i) => <p key={`${i}-${aviso}`} className="ana-terminal-estado" role="status">{aviso}</p>)}
        {cargaActual?.alternativa ? (
          <p className="ana-terminal-estado" role="status">
            {cargaActual.alternativa.fuenteSolicitada} no entregó velas válidas; se usaron datos de {cargaActual.fuente} para {cargaActual.alternativa.simboloUsado}. La cotización puede variar ligeramente entre proveedores.
          </p>
        ) : null}
        {resultado && activo && ultimo ? (
          <PanelAnalisis
            mesa={resultado.mesa}
            corto={resultado.corto}
            largo={resultado.largo}
            simbolo={activo.simbolo}
            ultimo={ultimo.c}
            fecha={new Date(ultimo.t).toISOString().slice(0, 10)}
            fuente={cargaActual!.fuente}
            mercado={NOMBRE_MERCADO[activo.mercado]}
            dividendoVista={Boolean(resultado.largo && (activo.mercado === "accion" || activo.mercado === "etf"))}
            accionDividendo={{ q, h: horizonte, valor: dividendo ? String(dividendo) : "" }}
            datosDemo={demo}
            tema="mercado"
          />
        ) : null}
        {activo?.mercado === "accion" && !demo && ultimo ? (
          <PanelFundamentosMercado
            simbolo={activo.simbolo}
            precio={ultimo.c}
            fecha={new Date(ultimo.t).toISOString().slice(0, 10)}
          />
        ) : null}
        {activo && !demo ? (
          <ImportarDatosLocal simbolo={activo.simbolo} mercado={activo.mercado} enlaceOriginal={activo.urlOriginal} />
        ) : null}
        {!activo && !avisos.length ? <p className="ana-terminal-estado">Elige un activo para ver el gráfico y sus herramientas.</p> : null}
      </aside>
    </div>
  );
}
