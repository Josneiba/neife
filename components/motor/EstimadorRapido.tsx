"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { leerNumero } from "@/lib/inversion/simulador";
import { guardarRapidoAccion, type EstadoForm } from "@/lib/acciones/motor";
import { ESTADOS, NOTA_ESTADOS } from "@/lib/motor/contenido";
import { SENALES } from "@/lib/motor/entrada";
import { contextoSiiDe, type CargaContextoSii } from "@/lib/motor/estadisticas";
import { clp, numero } from "@/lib/motor/formato";
import { MAX_CARACTERES_IDEA, NOMBRE_CANAL, NOMBRE_MODELO, analizarIdea } from "@/lib/motor/idea";
import { AVANZADOS_INICIALES, CAMPOS_BASICOS, ETIQUETA_CAMPO, PERFILES, calcularRapido, entradaVacia, faltantes, frasesClave, perfilPorId, sugerenciaDe, unidadesDe, valoresDePartida, type CampoBasico, type EntradaRapida, type ModeloEntrada, type PerfilNegocio } from "@/lib/motor/rapido";
import type { NombreEscenario } from "@/lib/motor/tipos";
import { Etiq } from "./Etiq";
import { Mensajes } from "./Mensajes";

const INICIAL: EstadoForm = { errores: [], valores: {} };

/** Textos cortos para la señal de demanda (los largos están en el estudio completo). */
const SENAL_CORTA: Record<string, string> = { ninguna: "Ninguna", supuesto: "Es un cálculo mío", prueba_propia: "Ya vendí algo", historial: "Ya opera" };

const ESC: { id: NombreEscenario; nombre: string }[] = [
  { id: "adverso", nombre: "Si sale peor" },
  { id: "central", nombre: "Lo esperado" },
  { id: "favorable", nombre: "Si sale mejor" },
];

type Tono = "no" | "medio" | "ok" | "neutro";
type Calculo = Extract<ReturnType<typeof calcularRapido>, { ok: true }>;
type Avanzado = keyof typeof AVANZADOS_INICIALES;

const AVANZADOS: { k: Avanzado; etiqueta: string; unidad: string }[] = [
  { k: "horizonteMeses", etiqueta: "Plazo que quieres mirar", unidad: "meses" },
  { k: "mesesRampa", etiqueta: "Meses hasta vender al ritmo normal", unidad: "meses" },
  { k: "rampaInicialPct", etiqueta: "Ventas del primer mes", unidad: "% del ritmo normal" },
  { k: "impuestoPct", etiqueta: "Impuesto sobre la ganancia", unidad: "%" },
  { k: "diasCobro", etiqueta: "Días que tardas en cobrar", unidad: "días" },
  { k: "diasPago", etiqueta: "Días que tardas en pagar a proveedores", unidad: "días" },
  { k: "advVolumen", etiqueta: "Ventas si sale peor", unidad: "% de lo esperado" },
  { k: "favVolumen", etiqueta: "Ventas si sale mejor", unidad: "% de lo esperado" },
];

/** Muestra «1.500.000» al salir del campo si lo escrito es un número; si no, lo deja como está. */
function ordenar(v: string): string {
  const n = leerNumero(v);
  return n === null ? v : n.toLocaleString("es-CL", { maximumFractionDigits: 2 });
}
const fmt = (n: number) => n.toLocaleString("es-CL", { maximumFractionDigits: 2 });

type CampoProps = { nombre: string; etiqueta: string; unidad: string; ayuda?: string; valor: string; alCambiar: (v: string) => void; nota?: string; sugerido?: string | null; alUsar?: () => void; partida?: boolean };
function CampoNum({ nombre, etiqueta, unidad, ayuda, valor, alCambiar, nota, sugerido, alUsar, partida }: CampoProps) {
  return (
    <label className="mt-campo">
      <span>{etiqueta} <small>({unidad})</small></span>
      <input name={nombre} value={valor} onChange={(e) => alCambiar(e.target.value.slice(0, 20))} onBlur={(e) => alCambiar(ordenar(e.target.value))} inputMode="decimal" autoComplete="off" />
      {ayuda ? <em className="mt-ayuda">{ayuda}</em> : null}
      {nota ? <em className="mt-pista">{nota}</em> : null}
      {partida ? <em className="mt-ayuda">Valor de partida del motor: cámbialo si lo sabes.</em> : null}
      {sugerido && alUsar ? <button type="button" className="mt-usar" onClick={alUsar}>Usar referencia genérica: {sugerido}</button> : null}
    </label>
  );
}

/** Espectro ilustrativo de la referencia, no un promedio medido de mercado. */
function Espectro({ p }: { p: PerfilNegocio }) {
  const margen = 100 - p.costoVariablePct;
  const nivel = margen >= 70 ? 0 : margen >= 45 ? 1 : 2;
  const pasos = ["Margen alto: casi todo lo que cobras queda para cubrir gastos", "Margen medio: la mitad de lo que cobras se va en producir o comprar", "Margen bajo: se gana poco por venta, hay que vender mucho"];
  return (
    <div className="mt-espectro" role="group" aria-label="Espectro ilustrativo de margen del tipo de negocio">
      <p className="mt-ayuda">Referencia ilustrativa, no dato de mercado.</p>
      {pasos.map((x, i) => (
        <span key={i} className={i === nivel ? "mt-espectro-activo" : undefined} aria-current={i === nivel ? "true" : undefined}>{x}</span>
      ))}
    </div>
  );
}

function ContextoSii({ carga, perfilId }: { carga: CargaContextoSii; perfilId: string }) {
  if (!carga.ok) return <p className="mt-aviso">{carga.motivo}</p>;
  const dato = contextoSiiDe(carga.contexto, perfilId);
  if (!dato) return <p className="mt-ayuda">No hay una actividad SII comparable para este perfil. Usa tus propios datos y cotizaciones.</p>;
  return (
    <details className="mt-avanzado">
      <summary>Contexto oficial SII · Chile · {carga.contexto.periodo}</summary>
      <p className="mt-ayuda">
        <b>{dato.actividadCodigo} · {dato.actividadNombre}</b>.{" "}
        {dato.coincidencia === "directa" ? "Actividad directamente relacionada con el perfil." : "Actividad aproximada: el perfil reúne casos más amplios que esta actividad SII."}
      </p>
      <ul className="mt-fichas" aria-label="Indicadores oficiales del SII">
        <li><small>Empresas</small><b>{numero(dato.empresas)}</b></li>
        <li><small>Ventas anuales tributarias</small><b>{numero(dato.ventasAnualesUf, 2)} UF</b></li>
        <li><small>Trabajadores dependientes</small><b>{numero(dato.trabajadores)}</b></li>
      </ul>
      <p className="mt-ayuda">
        Estos datos describen escala sectorial en Chile. No miden utilidad, margen, costo unitario, precio ni probabilidad de éxito.
        Las ventas anuales son un cálculo tributario que puede no representar el valor económico real.
      </p>
      <p className="mt-ayuda">
        Fuente: <a href={carga.contexto.fuente.pagina} target="_blank" rel="noopener noreferrer">{carga.contexto.fuente.nombre} · estadísticas de empresas</a>{" "}
        (datos 2025, página actualizada {carga.contexto.actualizacion}).{" "}
        <a href={carga.contexto.fuente.archivo} target="_blank" rel="noopener noreferrer">Archivo abierto EMPRESAS.zip</a>.
      </p>
    </details>
  );
}

/** Una oportunidad de negocio desde la que se llegó: su descripción y cifras de referencia quedan como sugerencias. */
export type OportunidadEntrada = {
  id: string;
  nombre: string;
  idea: string;
  sugerencias: Record<CampoBasico, number> & Partial<Record<"mesesRampa" | "horizonteMeses" | "diasCobro" | "diasPago", number>>;
};

export function EstimadorRapido({ oportunidad, contextoSii }: { oportunidad?: OportunidadEntrada; contextoSii: CargaContextoSii }) {
  const [estado, accion, pendiente] = useActionState(guardarRapidoAccion, INICIAL);
  const [descripcion, setDescripcion] = useState(oportunidad?.idea ?? "");
  const [tipeado, setTipeado] = useState<Partial<Record<CampoBasico, string>>>({});
  const [modeloUsr, setModeloUsr] = useState<ModeloEntrada | null>(null);
  const [refUsr, setRefUsr] = useState<string | null>(null);
  const [ofrecesUsr, setOfrecesUsr] = useState<string | null>(null);
  const [senal, setSenal] = useState<EntradaRapida["senalDemanda"]>("");
  const [avanzados, setAvanzados] = useState<Record<Avanzado, string>>(() => ({
    ...AVANZADOS_INICIALES,
    ...(oportunidad?.sugerencias.mesesRampa !== undefined ? { mesesRampa: String(oportunidad.sugerencias.mesesRampa) } : {}),
    ...(oportunidad?.sugerencias.horizonteMeses !== undefined ? { horizonteMeses: String(oportunidad.sugerencias.horizonteMeses) } : {}),
    ...(oportunidad?.sugerencias.diasCobro !== undefined ? { diasCobro: String(oportunidad.sugerencias.diasCobro) } : {}),
    ...(oportunidad?.sugerencias.diasPago !== undefined ? { diasPago: String(oportunidad.sugerencias.diasPago) } : {}),
  }));

  const analisis = useMemo(() => analizarIdea(descripcion), [descripcion]);
  const modelo: ModeloEntrada = modeloUsr ?? analisis.modelo ?? "";
  const referencia = refUsr ?? analisis.sector ?? "";
  const ofreces = ofrecesUsr ?? analisis.ofreces.join(", ");
  const ref = perfilPorId(referencia);

  const deTexto = (k: CampoBasico): number | undefined => (k === "costoVariablePct" ? undefined : analisis.cifras[k]);
  const valor = (k: CampoBasico): string => tipeado[k] ?? (deTexto(k) !== undefined ? fmt(deTexto(k)!) : "");
  const entrada: EntradaRapida = useMemo(
    () => ({ ...entradaVacia(), referencia, modelo, capital: valor("capital"), inversion: valor("inversion"), precio: valor("precio"), costoVariablePct: valor("costoVariablePct"), costosFijos: valor("costosFijos"), unidadesMes: valor("unidadesMes"), senalDemanda: senal, ...avanzados }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [referencia, modelo, tipeado, analisis, senal, avanzados],
  );
  const falta = useMemo(() => faltantes(entrada), [entrada]);
  const calculo = useMemo(() => (falta.length === 0 ? calcularRapido(entrada) : null), [entrada, falta]);
  const unidades = unidadesDe(modelo);
  const candidatos = analisis.sector === null ? analisis.sectores.slice(0, 3).map((s) => perfilPorId(s.id)).filter((p): p is PerfilNegocio => !!p) : [];
  const palabras = analisis.sectores.find((s) => s.id === referencia)?.palabras ?? [];
  const sugerenciaPara = (k: CampoBasico): number | null =>
    oportunidad ? oportunidad.sugerencias[k] : ref ? sugerenciaDe(ref, k) : null;
  const hayReferencias = !!oportunidad || !!ref;
  const usarTodas = () => {
    setTipeado((t) => {
      const n = { ...t };
      for (const k of CAMPOS_BASICOS) {
        const sug = sugerenciaPara(k);
        if (valor(k).trim() === "" && sug !== null) n[k] = fmt(sug);
      }
      return n;
    });
  };
  const ponerTexto = (k: CampoBasico) => (v: string) => setTipeado((t) => ({ ...t, [k]: v }));
  const campo = (k: CampoBasico, etiqueta: string, unidad: string, ayuda?: string) => {
    const sug = sugerenciaPara(k);
    const actual = valor(k);
    const mostrar = sug !== null && leerNumero(actual) !== sug;
    return (
      <CampoNum
        nombre={k}
        etiqueta={etiqueta}
        unidad={unidad}
        ayuda={ayuda}
        valor={actual}
        alCambiar={ponerTexto(k)}
        nota={tipeado[k] === undefined && deTexto(k) !== undefined ? "Lo tomé de lo que escribiste arriba." : undefined}
        sugerido={mostrar ? (k === "costoVariablePct" ? `${fmt(sug)} %` : k === "unidadesMes" ? fmt(sug) : `$${fmt(sug)}`) : null}
        alUsar={() => ponerTexto(k)(fmt(sug!))}
      />
    );
  };

  return (
    <form action={accion} className="mt-rapido" noValidate onKeyDown={(e) => { if (e.key === "Enter" && e.target instanceof HTMLInputElement && e.target.type !== "submit") e.preventDefault(); }}>
      <section className="mt-tarjeta" aria-labelledby="mr-1">
        <h2 id="mr-1">1 · Cuéntame tu idea</h2>
        {oportunidad ? <p className="mt-pista">Partimos de la oportunidad «{oportunidad.nombre}». Cambia el texto como quieras. <Link href={`/inversion/oportunidades/${oportunidad.id}`}>Volver a la oportunidad</Link></p> : null}
        <label className="mt-campo">
          <span className="mt-sr">Describe tu negocio con tus palabras</span>
          <textarea name="descripcion" value={descripcion} onChange={(e) => setDescripcion(e.target.value.slice(0, MAX_CARACTERES_IDEA))} rows={4} spellCheck placeholder="Por ejemplo: quiero abrir una peluquería que presta servicio de corte y tintura, y también vende productos para el cabello. Tengo 8 millones y cobraría $18.000 por corte." />
        </label>
        <p className="mt-ayuda">Escribe qué vendes o qué servicio prestas, dónde y, si quieres, cuánto tienes o cobrarías. Yo lo desgloso y tú corriges lo que no sea así. Se analiza en tu navegador: no se envía ni se guarda. Puedes saltarte este paso e ir directo a tus números.</p>
      </section>

      {!analisis.vacio ? (
        <section className="mt-tarjeta" aria-labelledby="mr-2" aria-live="polite">
          <h2 id="mr-2">Esto entendí <small className="mt-sub">corrígelo si no es así</small></h2>
          <div className="mt-rapido-campos">
            <label className="mt-campo">
              <span>¿Qué haces?</span>
              <select name="modelo" value={modelo} onChange={(e) => setModeloUsr(e.target.value as ModeloEntrada)}>
                <option value="">No lo tengo claro</option>
                {(Object.keys(NOMBRE_MODELO) as (keyof typeof NOMBRE_MODELO)[]).map((m) => <option key={m} value={m}>{NOMBRE_MODELO[m]}</option>)}
              </select>
            </label>
            <label className="mt-campo">
              <span>¿Con qué tipo de negocio se parece más?</span>
              <select name="referencia" value={referencia} onChange={(e) => setRefUsr(e.target.value)}>
                <option value="">Con ninguno: pondré solo mis números</option>
                {PERFILES.filter((p) => p.id !== "otro").map((p) => <option key={p.id} value={p.id}>{p.nombre}{analisis.sector === p.id ? " (lo que entendí)" : ""}</option>)}
              </select>
            </label>
            <label className="mt-campo mt-ancho">
              <span>Lo que ofreces <small>(separa con comas)</small></span>
              <input name="ofreces" value={ofreces} onChange={(e) => setOfrecesUsr(e.target.value.slice(0, 300))} autoComplete="off" placeholder="Por ejemplo: corte de pelo, tintura, productos para el cabello" />
            </label>
          </div>
          <ul className="mt-entendi">
            {ref ? (
              <li><b>Tipo de negocio:</b> {ref.nombre}{palabras.length ? <> · lo reconocí por «{palabras.join("», «")}»</> : null}{analisis.sector === referencia && analisis.confianza === "media" ? " · coincidencia parcial: confírmalo" : ""}.</li>
            ) : candidatos.length ? (
              <li><b>Tipo de negocio:</b> tu texto encaja con más de uno ({candidatos.map((p) => p.nombre).join(", ")}). Elige arriba el que más se parezca, o ninguno.</li>
            ) : (
              <li><b>Tipo de negocio:</b> no reconocí el rubro, y está bien: tu idea puede ser distinta a lo que conozco. Pon tus propios números abajo.</li>
            )}
            {ofreces.trim() ? <li><b>Ofreces:</b> {ofreces.split(",").map((x) => x.trim()).filter(Boolean).join(" · ")}.</li> : <li><b>Ofreces:</b> no pude separar qué vendes o prestas; puedes escribirlo en el campo de arriba.</li>}
            {analisis.canales.length ? <li><b>Cómo llegas a clientes:</b> {analisis.canales.map((c) => NOMBRE_CANAL[c]).join(" · ")}.</li> : null}
            {analisis.yaOpera ? <li><b>Etapa:</b> mencionas que ya operas. Si ya tienes ventas, marca «Ya opera» más abajo.</li> : null}
            {Object.keys(analisis.cifras).length ? <li><b>Cifras que escribiste:</b> las puse en los campos de abajo (puedes cambiarlas).</li> : null}
          </ul>
          {ref ? <Espectro p={ref} /> : null}
          {ref ? <ContextoSii carga={contextoSii} perfilId={ref.id} /> : null}
        </section>
      ) : null}

      <section className="mt-tarjeta" aria-labelledby="mr-3">
        <h2 id="mr-3">2 · Tus números</h2>
        <p className="mt-ayuda">Los pones tú: nada viene decidido. {oportunidad ? <>Si no los sabes, puedes usar las <b>referencias de la oportunidad</b> «{oportunidad.nombre}» <Etiq e="ASSUMPTION" />: son estimaciones genéricas, no cotizaciones de tu zona.</> : ref ? <>Si no los sabes, puedes usar una <b>referencia genérica</b> de «{ref.nombre.toLowerCase()}» <Etiq e="ASSUMPTION" />; no son datos de tu mercado, y puedes cambiarlas después.</> : null}</p>
        {hayReferencias ? <div><button type="button" className="mt-usar mt-usar-grande" onClick={usarTodas}>{oportunidad ? "Rellenar lo que falta con las referencias de esta oportunidad" : `Rellenar lo que falta con las referencias genéricas de «${ref?.nombre}»`}</button></div> : null}
        <div className="mt-rapido-campos">
          {campo("capital", "Dinero que tienes", "$", "Lo que puedes poner, sin contar lo que necesitas para vivir.")}
          {campo("inversion", "Lo que gastas antes de vender", "$", "Equipos, local, permisos, mercadería inicial.")}
          {campo("precio", `Precio promedio de cada ${unidades.uno}`, "$", "Si ofreces varias cosas, usa el precio promedio por venta.")}
          {campo("costoVariablePct", "Lo que te cuesta producir o comprar lo que vendes", "% del precio")}
          {campo("unidadesMes", "Ventas por mes cuando ya esté andando", unidades.varios)}
          {campo("costosFijos", "Gastos fijos al mes", "$", "Arriendo, sueldos, cuentas: lo que pagas aunque no vendas.")}
        </div>
        <fieldset className="mt-opciones mt-segmentos">
          <legend>¿Qué respalda esas ventas? <small>(solo tú lo sabes)</small></legend>
          {SENALES.map((s) => (
            <label key={s.id} title={s.ayuda}>
              <input type="radio" name="senalDemanda" value={s.id} checked={senal === s.id} onChange={() => setSenal(s.id)} />
              <span>{SENAL_CORTA[s.id] ?? s.texto}</span>
            </label>
          ))}
        </fieldset>
        <details className="mt-avanzado">
          <summary>Plazos, cobros e impuestos <small>(opcional; ya tienen un valor de partida)</small></summary>
          <div className="mt-rapido-campos">
            {AVANZADOS.map((a) => (
              <CampoNum key={a.k} nombre={a.k} etiqueta={a.etiqueta} unidad={a.unidad} valor={avanzados[a.k]} alCambiar={(v) => setAvanzados((s) => ({ ...s, [a.k]: v }))} partida={avanzados[a.k].trim() === AVANZADOS_INICIALES[a.k]} />
            ))}
          </div>
        </details>
      </section>

      <section className="mt-tarjeta" aria-labelledby="mr-4" aria-live="polite">
        <h2 id="mr-4">3 · Qué dicen los números</h2>
        {falta.length ? (
          <p className="mt-aviso">Para ver el resultado falta: {falta.map((f) => ETIQUETA_CAMPO[f]).join(", ")}.</p>
        ) : calculo && !calculo.ok ? (
          <Mensajes errores={calculo.errores} />
        ) : calculo && calculo.ok ? (
          <Resultado c={calculo} unidad={unidades.uno} plural={unidades.varios} entrada={entrada} />
        ) : null}
      </section>

      <section className="mt-tarjeta" aria-labelledby="mr-5">
        <h2 id="mr-5">4 · ¿Quieres guardarlo?</h2>
        <Mensajes errores={estado.errores} />
        <label className="mt-campo">
          <span>Nombre del negocio <small>(opcional)</small></span>
          <input name="nombre" maxLength={80} autoComplete="off" placeholder="Mi negocio" defaultValue={estado.valores.nombre ?? ""} />
        </label>
        <button className="btn inv-btn mt-btn" type="submit" disabled={pendiente || !calculo?.ok}>{pendiente ? "Guardando…" : "Guardar y afinar con todos los datos"}</button>
        <p className="mt-ayuda">Se guarda como el primer estudio de un negocio nuevo, sin necesidad de cuenta: queda cifrado y atado a este navegador (si borras las cookies no podrás reabrirlo; dentro del negocio puedes descargar una copia). Ahí puedes cargar lo que realmente venda para que el motor compare y corrija las próximas estimaciones. Tu descripción no se guarda; sí los números y lo que ofreces.</p>
      </section>

      <p className="mt-ayuda">¿Prefieres ingresar todos los datos uno por uno? Está el <Link href="/inversion/motor">estudio completo</Link>, con todos los campos y el seguimiento de lo real.</p>
    </form>
  );
}

function Resultado({ c, unidad, plural, entrada }: { c: Calculo; unidad: string; plural: string; entrada: EntradaRapida }) {
  const { supuestos: s, resultado: r } = c;
  const est = ESTADOS[r.evidencia.estado];
  const central = r.escenarios.central.resumen;
  const estable = central.unidadesMesEstable * central.mcUnitario - s.costosFijosMensuales;
  const frases = frasesClave(s, r, unidad, plural);
  const principales = r.sensibilidad.slice(0, 2);
  const tono: Tono = est.tono;
  const partida = valoresDePartida(entrada);
  return (
    <>
      <div className={`mt-veredicto mt-veredicto-${tono}`}>
        <p className="mt-sobre">Estado de la evidencia</p>
        <h3>{est.titulo}</h3>
        <p>{est.resumen}</p>
      </div>
      <ul className="mt-vineta mt-frases">{frases.map((f) => <li key={f}>{f}</li>)}</ul>

      <ul className="mt-fichas" aria-label="Cifras clave del caso esperado">
        <li><small>Punto de equilibrio</small><b>{central.beUnidades === null ? "No existe" : `${numero(Math.ceil(central.beUnidades))} al mes`}</b></li>
        <li><small>Recuperas lo invertido en</small><b>{central.mesesRecuperacion === null ? "Más de " + s.horizonteMeses + " meses" : central.mesesRecuperacion === 0 ? "—" : `${central.mesesRecuperacion} meses`}</b></li>
        <li><small>Dinero que necesitas</small><b className={central.capitalRequerido > s.capitalDisponible ? "mt-falta" : undefined}>{clp(central.capitalRequerido)}</b></li>
        <li><small>Ganancia mensual estable, antes de impuestos</small><b className={estable < 0 ? "mt-falta" : undefined}>{clp(estable)}</b></li>
      </ul>

      <div className="mt-tabla-scroll">
        <table className="mt-tabla">
          <caption className="mt-caption">Tres caminos posibles <Etiq e="FORECAST" /> · lo «peor» y lo «mejor» dependen de los porcentajes de ventas que pusiste <Etiq e="ASSUMPTION" /></caption>
          <thead><tr><th scope="col">Caso</th><th scope="col">Dinero que necesitas</th><th scope="col">Recuperas en</th><th scope="col">Caja al final</th></tr></thead>
          <tbody>
            {ESC.map((e) => {
              const x = r.escenarios[e.id].resumen;
              return (
                <tr key={e.id}>
                  <th scope="row">{e.nombre}</th>
                  <td>{clp(x.capitalRequerido)}</td>
                  <td>{x.mesesRecuperacion === null ? "No en el plazo" : x.mesesRecuperacion === 0 ? "—" : `${x.mesesRecuperacion} meses`}</td>
                  <td>{clp(x.cajaFinal)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {r.evidencia.condiciones.length ? (
        <div>
          <h4 className="mt-subtitulo">Qué falta o qué tendría que pasar</h4>
          <ul className="mt-vineta">{r.evidencia.condiciones.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      ) : null}
      <details className="mt-avanzado">
        <summary>Por qué sale este estado y qué más pesa</summary>
        <ul className="mt-vineta">{r.evidencia.motivos.map((m) => <li key={m}>{m}</li>)}</ul>
        {principales.length ? (
          <>
            <p className="mt-ayuda"><b>Lo que más cambiaría el resultado:</b></p>
            <ul className="mt-vineta">{principales.map((p) => <li key={p.id}>{p.texto}: el resultado acumulado cambia {clp(p.deltaResultado)}.</li>)}</ul>
          </>
        ) : null}
        {r.evidencia.advertencias.length ? (
          <>
            <p className="mt-ayuda"><b>Advertencias:</b></p>
            <ul className="mt-vineta">{r.evidencia.advertencias.map((a) => <li key={a}>{a}</li>)}</ul>
          </>
        ) : null}
      </details>
      {partida.length ? (
        <details className="mt-avanzado">
          <summary>Lo que no decidiste tú: {partida.length} {partida.length === 1 ? "valor" : "valores"} de partida del motor</summary>
          <p className="mt-ayuda">Estos valores se usaron tal cual vienen. Son <Etiq e="ASSUMPTION" />, no datos de tu negocio: cámbialos en «Plazos, cobros e impuestos» si sabes cómo son los tuyos.</p>
          <ul className="mt-vineta">{partida.map((p) => <li key={p.clave}>{p.texto}: <b>{p.valor}</b></li>)}</ul>
        </details>
      ) : null}
      <p className="mt-ayuda">{NOTA_ESTADOS} Es una estimación educativa, no asesoría financiera ni tributaria.</p>
    </>
  );
}
