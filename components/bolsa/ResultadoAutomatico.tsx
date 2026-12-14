"use client";

import { useEffect, useMemo, useState } from "react";
import { PanelMotores } from "@/components/bolsa/PanelMotores";
import { PanelIndicadores } from "@/components/bolsa/PanelIndicadores";
import { PanelEmpresa } from "@/components/bolsa/PanelEmpresa";
import { PanelResumen } from "@/components/bolsa/PanelResumen";
import { useEmpresa } from "@/components/bolsa/useEmpresa";
import { useValoracion } from "@/components/bolsa/useValoracion";
import { resumirMercado } from "@/lib/bolsa/resumen";
import { PanelDayTrading } from "@/components/bolsa/PanelDayTrading";
import { useDayTrading } from "@/components/bolsa/useDayTrading";
import { leerDayTrading } from "@/lib/bolsa/daytrading";
import { Visor } from "@/components/bolsa/Visor";
import { ImportarDatosLocal } from "@/components/bolsa/ImportarDatosLocal";
import { PanelFundamentosMercado } from "@/components/fundamentos/PanelFundamentosMercado";
import type { Nivel } from "@/components/bolsa/GraficoVelas";
import { velasDemo } from "@/lib/bolsa/demo";
import type { Activo } from "@/lib/bolsa/enlace";
import { leerCorto, leerLargo } from "@/lib/bolsa/lectura";
import type { Calidad, Horizonte, Mercado, MetaActivo } from "@/lib/bolsa/tipos";
import { cotizacion, rango52 } from "@/lib/bolsa/indicadores";
import type { Candle } from "@/lib/bolsa/motor/types";
import { mesaBolsa } from "@/lib/mesa/mesas/bolsa";

type Datos = {
  velas: Candle[];
  tfMs: number;
  calidad: Calidad;
  fuente: string;
  ahora: number;
  alternativa: { fuenteSolicitada: string; simboloUsado: string } | null;
  meta: MetaActivo | null;
};

type Carga = Datos & { clave: string };
type EstadoAvisos = { clave: string; mensajes: string[] };
type EstadoCarga = { clave: string; cargando: boolean };
type Pestana = "resumen" | "motores" | "day" | "indicadores" | "empresa" | "fundamentos" | "datos";
const INTERVALO: Record<Horizonte, string> = { intradia: "15", swing: "D", largo: "W" };
const NOMBRE_MERCADO: Record<Mercado, string> = { accion: "Acción", etf: "ETF", cripto: "Criptomoneda", divisa: "Par de divisas", materia: "Materia prima", indice: "Índice" };
const esNumero = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const esRegistro = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null;

function esVela(x: unknown): x is Candle {
  return esRegistro(x) && esNumero(x.t) && esNumero(x.o) && esNumero(x.h) && esNumero(x.l) && esNumero(x.c) && esNumero(x.v);
}

function esDatos(x: unknown): x is Datos {
  if (!esRegistro(x) || !Array.isArray(x.velas) || !x.velas.every(esVela) || !esNumero(x.tfMs) || !esNumero(x.ahora) || typeof x.fuente !== "string" || !esRegistro(x.calidad)) return false;
  const q = x.calidad;
  if (![q.invalidas, q.duplicadas, q.huecos, q.velasFaltantes].every(esNumero)) return false;
  if (x.meta !== undefined && x.meta !== null && !esRegistro(x.meta)) return false;
  return x.alternativa === null || (
    esRegistro(x.alternativa) && typeof x.alternativa.fuenteSolicitada === "string" && typeof x.alternativa.simboloUsado === "string"
  );
}

function leerRespuesta(x: unknown): Datos {
  if (!esRegistro(x)) throw new Error("La fuente local devolvió una respuesta inválida.");
  if (x.ok !== true) throw new Error(typeof x.message === "string" ? x.message : "No se pudieron cargar las velas.");
  if (!esDatos(x.data)) throw new Error("La fuente local devolvió datos incompletos.");
  return { ...x.data, meta: (x.data as { meta?: MetaActivo | null }).meta ?? null };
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
  const [pestana, setPestana] = useState<Pestana>("resumen");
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
        meta: null,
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
  const meta = cargaActual?.meta ?? null;
  const cot = cargaActual ? cotizacion(cargaActual.velas, meta, cargaActual.tfMs, cargaActual.ahora) : null;
  const r52 = cargaActual ? rango52(cargaActual.velas, meta) : null;
  const decs = (cot?.precio ?? 1) < 1 ? 5 : (cot?.precio ?? 1) < 10 ? 4 : 2;
  const n = (x: number, d = decs) => x.toLocaleString("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d });
  const grande = (v: number) => (v >= 1e9 ? `${n(v / 1e9, 2)} G` : v >= 1e6 ? `${n(v / 1e6, 2)} M` : v >= 1e3 ? `${n(v / 1e3, 1)} k` : n(v, 0));
  const nombre = activo?.nombre ?? meta?.nombre ?? undefined;
  const esAccion = activo?.mercado === "accion" && !demo;
  const puedeDia = !demo && Boolean(activo?.datos) && activo?.datos?.fuente !== "stooq";
  const ult = ultimo;
  const precioResumen = cot?.precio ?? ult?.c ?? null;
  const pestanas: { id: Pestana; texto: string }[] = [
    { id: "resumen", texto: "Resumen" },
    { id: "motores", texto: "Detalle" },
    ...(puedeDia ? [{ id: "day" as const, texto: "Day trading" }] : []),
    { id: "indicadores", texto: "Indicadores" },
    ...(!demo && activo ? [{ id: "empresa" as const, texto: "Empresa" }] : []),
    ...(esAccion ? [{ id: "fundamentos" as const, texto: "Fundamentos" }] : []),
    { id: "datos", texto: "Datos" },
  ];
  const pestanaActiva = pestanas.some((p) => p.id === pestana) ? pestana : "resumen";
  const empresa = useEmpresa(!demo && Boolean(activo) && (pestanaActiva === "resumen" || pestanaActiva === "empresa"), activo?.datos?.simbolo ?? activo?.simbolo ?? "", activo?.mercado ?? "accion", nombre, activo?.nota, tv ?? undefined);
  const valoracion = useValoracion(esAccion && horizonte !== "intradia" && pestanaActiva === "resumen", activo?.simbolo ?? "", precioResumen);
  const dia = useDayTrading(pestanaActiva === "day" && puedeDia, activo?.datos ?? null, activo?.mercado ?? "accion");
  const lecturaDia = useMemo(
    () => (activo && dia.datos ? leerDayTrading(dia.datos.velas, dia.datos.tfMs, activo.mercado, dia.datos.ahora, dia.datos.meta?.precio, dia.datos.meta?.precioT) : null),
    [activo, dia.datos],
  );
  const nivelesDia = useMemo<Nivel[]>(() => {
    if (!lecturaDia) return [];
    const x: Nivel[] = [];
    if (lecturaDia.niveles.vwap) x.push({ etiqueta: "VWAP", precio: lecturaDia.niveles.vwap, tipo: "media" });
    if (lecturaDia.niveles.maxPrevio) x.push({ etiqueta: "Máx. previo", precio: lecturaDia.niveles.maxPrevio, tipo: "referencia" });
    if (lecturaDia.niveles.minPrevio) x.push({ etiqueta: "Mín. previo", precio: lecturaDia.niveles.minPrevio, tipo: "referencia" });
    if (lecturaDia.escenario) { x.push({ etiqueta: "Invalida", precio: lecturaDia.escenario.invalida, tipo: "invalidacion" }); x.push({ etiqueta: "Objetivo 2 R", precio: lecturaDia.escenario.objetivo, tipo: "interes" }); }
    return x;
  }, [lecturaDia]);
  const nivelesResumen = useMemo<Nivel[] | null>(() => {
    if (pestanaActiva !== "resumen" || !cargaActual || !activo || !resultado) return null;
    const r = resumirMercado({ velas: cargaActual.velas, horizonte, mercado: activo.mercado, precio: precioResumen ?? undefined, corto: resultado.corto, largo: resultado.largo, fund: valoracion.fund });
    if (!r?.entrada.zona) return null;
    const x: Nivel[] = [{ etiqueta: "Zona técnica", precio: r.entrada.zona.ideal, tipo: "interes" }];
    if (r.entrada.invalida !== null) x.push({ etiqueta: "Cambio de lectura", precio: r.entrada.invalida, tipo: "invalidacion" });
    r.entrada.objetivos.forEach((o, i) => x.push({ etiqueta: `Resistencia ${i + 1}`, precio: o.precio, tipo: "referencia" }));
    for (const m of resultado.niveles) if (m.tipo === "media") x.push(m);
    return x;
  }, [pestanaActiva, cargaActual, activo, resultado, horizonte, precioResumen, valoracion.fund]);
  const verDia = pestanaActiva === "day" && dia.datos !== null;
  const zonas = resultado?.corto?.zonas ?? [];
  const href = tv ? `https://www.tradingview.com/chart/?symbol=${encodeURIComponent(tv)}` : abrirEn?.href;
  const simboloTxt = activo?.simbolo ?? "Activo";

  return (
    <div className="ana-terminal">

      {cargando ? <p className="ana-terminal-estado" role="status">Consultando datos históricos para el análisis…</p> : null}
      {avisos.map((aviso, i) => <p key={`${i}-${aviso}`} className="ana-terminal-estado" role="status">{aviso}</p>)}
      {cargaActual?.alternativa ? (
        <p className="ana-terminal-estado" role="status">
          {cargaActual.alternativa.fuenteSolicitada} no entregó velas válidas; se usaron datos de {cargaActual.fuente} para {cargaActual.alternativa.simboloUsado}. La cotización puede variar ligeramente entre proveedores.
        </p>
      ) : null}

      <div className="ana-terminal-cuerpo">
        <div className="ana-terminal-chart">
          <section className="ana-cabecera ana-cabecera-tarjeta" aria-label="Resumen del activo">
            <div className="ana-id">
              <h1 className="ana-simbolo">{simboloTxt}</h1>
              <div className="ana-id-texto">
                <p className="ana-nombre">{nombre ?? (demo ? "Datos ficticios de demostración" : "")}</p>
                <p className="ana-tipo">
                  {activo ? <span className="ana-etq">{NOMBRE_MERCADO[activo.mercado]}</span> : null}
                  {meta?.bolsa ? <span>{meta.bolsa}</span> : null}
                  {meta?.moneda ? <span>{meta.moneda}</span> : null}
                  {activo?.nota ? <span title={activo.nota}>{activo.nota}</span> : null}
                </p>
              </div>
            </div>
            {cot ? (
              <div className="ana-cotiza" data-sube={cot.cambio >= 0}>
                <p className="ana-precio-grande">{n(cot.precio)}</p>
                <p className="ana-cambio"><span aria-hidden="true">{cot.cambio >= 0 ? "▲" : "▼"}</span> {n(Math.abs(cot.cambio))} ({n(Math.abs(cot.cambioPct), 2)} %)</p>
                <p className="ana-cotiza-nota">{cot.nota}</p>
              </div>
            ) : cargando ? <p className="ana-cotiza-nota" role="status">Consultando cotización…</p> : null}
            {ult ? (
              <dl className="ana-cifras" aria-label="Cifras de la última vela y del año">
                <div><dt>Apertura</dt><dd>{n(ult.o)}</dd></div>
                <div><dt>Máx.</dt><dd>{n(ult.h)}</dd></div>
                <div><dt>Mín.</dt><dd>{n(ult.l)}</dd></div>
                {ult.v > 0 ? <div><dt>Volumen</dt><dd>{grande(ult.v)}</dd></div> : null}
                {r52 ? (
                  <div className="ana-cifra-rango">
                    <dt>Rango 52 sem.</dt>
                    <dd><span className="ana-mini-rango" aria-hidden="true"><i style={{ left: `${r52.posicion * 100}%` }} /></span><small>{n(r52.min)} – {n(r52.max)}</small></dd>
                  </div>
                ) : null}
              </dl>
            ) : null}
            <div className="ana-cab-acciones">
              {cargaActual ? <p className="ana-fuente-chart">Fuente: {cargaActual.fuente}</p> : null}
              {href ? <a className="ana-externo" href={href} target="_blank" rel="noopener noreferrer">{tv ? "TradingView ↗" : abrirEn?.texto}</a> : null}
            </div>
          </section>
          <Visor
            simbolo={simboloTxt}
            intervalo={verDia ? "5" : INTERVALO[horizonte]}
            velas={verDia ? dia.datos!.velas : cargaActual?.velas ?? null}
            niveles={verDia ? nivelesDia : nivelesResumen ?? resultado?.niveles ?? []}
            zonas={verDia ? [] : zonas}
            moneda={meta?.moneda}
            cargando={cargando}
          />
        </div>
        <aside className="ana-terminal-tools" aria-label="Herramientas de análisis">
          {activo ? (
            <>
              <div className="ana-tabs" role="tablist" aria-label="Herramientas">
                {pestanas.map((p) => (
                  <button key={p.id} type="button" role="tab" id={`tab-${p.id}`} aria-selected={pestanaActiva === p.id} aria-controls={`panel-${p.id}`} onClick={() => setPestana(p.id)}>{p.id === "day" ? <i className="ana-pt" aria-hidden="true" /> : null}{p.texto}</button>
                ))}
              </div>
              <div className="ana-tab-panel" role="tabpanel" id={`panel-${pestanaActiva}`} aria-labelledby={`tab-${pestanaActiva}`}>
                {pestanaActiva === "resumen" ? (
                  resultado && ult && cargaActual ? (
                    <PanelResumen
                      simbolo={simboloTxt} mercado={activo.mercado} horizonte={horizonte} velas={cargaActual.velas} precio={precioResumen ?? ult.c}
                      corto={resultado.corto} largo={resultado.largo} valoracion={valoracion} empresa={empresa} demo={demo}
                      irA={(p) => setPestana(p)}
                    />
                  ) : <p className="emp-estado" role="status">{cargando ? "El resumen aparece cuando llegan las velas…" : "Sin velas, no hay nada que resumir."}</p>
                ) : null}
                {pestanaActiva === "motores" ? (
                  resultado && ult ? (
                    <PanelMotores
                      mesa={resultado.mesa}
                      corto={resultado.corto}
                      largo={resultado.largo}
                      datosDemo={demo}
                      dividendoVista={Boolean(resultado.largo && (activo.mercado === "accion" || activo.mercado === "etf"))}
                      accionDividendo={{ q, h: horizonte, valor: dividendo ? String(dividendo) : "" }}
                    />
                  ) : <p className="emp-estado" role="status">{cargando ? "Los motores se activan cuando llegan las velas…" : "Sin velas, los motores no pueden leer este activo."}</p>
                ) : null}
                {pestanaActiva === "day" && activo?.datos ? (
                  <PanelDayTrading datos={dia.datos} cargando={dia.cargando} error={dia.error} pausa={dia.pausa} setPausa={dia.setPausa} cuenta={dia.cuenta} analizarAhora={dia.analizarAhora} mercado={activo.mercado} simbolo={simboloTxt} lectura={lecturaDia} instante={dia.datos?.ahora ?? 0} />
                ) : null}
                {pestanaActiva === "indicadores" ? (
                  cargaActual ? <PanelIndicadores velas={cargaActual.velas} meta={meta} intradia={horizonte === "intradia"} /> : <p className="emp-estado">Disponible cuando haya velas.</p>
                ) : null}
                {pestanaActiva === "empresa" ? <PanelEmpresa simbolo={activo.datos?.simbolo ?? activo.simbolo} nombre={nombre} estado={empresa} /> : null}
                {pestanaActiva === "fundamentos" && ult ? (
                  <PanelFundamentosMercado simbolo={activo.simbolo} precio={ult.c} fecha={new Date(ult.t).toISOString().slice(0, 10)} />
                ) : null}
                {pestanaActiva === "datos" ? (
                  <div className="dat">
                    {cargaActual ? (
                      <ul className="dat-lista">
                        <li><span>Fuente</span><b>{cargaActual.fuente}</b></li>
                        <li><span>Velas</span><b>{cargaActual.velas.length.toLocaleString("es-CL")}</b></li>
                        <li><span>Última vela</span><b>{new Date(ult!.t).toISOString().slice(0, 16).replace("T", " ")} UTC</b></li>
                        <li><span>Huecos / duplicadas / inválidas</span><b>{cargaActual.calidad.huecos} / {cargaActual.calidad.duplicadas} / {cargaActual.calidad.invalidas}</b></li>
                      </ul>
                    ) : null}
                    {!demo ? <ImportarDatosLocal simbolo={activo.simbolo} mercado={activo.mercado} enlaceOriginal={activo.urlOriginal} /> : null}
                  </div>
                ) : null}
              </div>
            </>
          ) : !avisos.length ? <p className="ana-terminal-estado">Elige un activo para ver el gráfico y sus herramientas.</p> : null}
        </aside>
      </div>
    </div>
  );
}
