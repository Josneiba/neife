import { CAMPOS, type Campo, type Cifras, type Supuestos } from "@/lib/fundamentos/tipos";

const ETQ: Record<Campo, { t: string; ayuda?: string }> = {
  precio: { t: "Precio actual (US$)" },
  acciones: { t: "Acciones en circulación (millones)" },
  ingresos: { t: "Ingresos del año" },
  ingresosPrev: { t: "Ingresos del año anterior" },
  utilBruta: { t: "Utilidad bruta" },
  utilOperativa: { t: "Utilidad operativa" },
  utilNeta: { t: "Utilidad neta" },
  depreciacion: { t: "Depreciación y amortización" },
  cfo: { t: "Flujo de caja operativo" },
  capex: { t: "Inversión en activos (capex)" },
  id: { t: "Investigación y desarrollo" },
  caja: { t: "Caja" },
  deuda: { t: "Deuda total" },
  patrimonio: { t: "Patrimonio" },
  intereses: { t: "Intereses pagados" },
  dividendoAccion: { t: "Dividendo anual por acción (US$)" },
};
const GRUPO_A: Campo[] = ["precio", "acciones", "dividendoAccion"];
const GRUPO_B: Campo[] = ["ingresos", "ingresosPrev", "utilBruta", "utilOperativa", "utilNeta", "depreciacion", "id", "intereses"];
const GRUPO_C: Campo[] = ["cfo", "capex", "caja", "deuda", "patrimonio"];

const v = (x: number | null | undefined) => (x === null || x === undefined ? "" : String(Math.round(x * 1000) / 1000).replace(".", ","));

/** Un solo formulario (GET, funciona sin JavaScript): símbolo arriba; cifras a mano y supuestos plegados. */
export function FormFundamentos({ simbolo, cifras, supuestos, abrir, tl, grande = false }: { simbolo: string; cifras?: Cifras; supuestos: Supuestos; abrir?: boolean; tl?: string; grande?: boolean }) {
  const campo = (k: Campo) => (
    <label key={k} className="fun-campo">
      <span>{ETQ[k].t}</span>
      <input name={k} inputMode="decimal" autoComplete="off" defaultValue={v(cifras?.[k])} />
    </label>
  );
  void CAMPOS; void tl;
  return (
    <form method="get" action="/inversion/fundamentos" className="fun-form" role="search">
      <div className={`ana-barra${grande ? " ana-barra-grande" : ""}`}>
        <label className="ana-sr" htmlFor="fun-t">Símbolo de la acción</label>
        <input id="fun-t" name="t" type="text" defaultValue={simbolo} placeholder="Escribe el símbolo: AAPL, NVDA, MSFT…" autoComplete="off" spellCheck={false} maxLength={12} autoFocus={grande} />
        <button type="submit" className="ana-boton">Calcular</button>
      </div>
      <details className="fun-det" open={abrir}>
        <summary>Escribir o corregir cifras a mano</summary>
        <p className="ana-sub">Estados financieros en millones de US$. Lo que escribas reemplaza lo que se encontró; lo que dejes vacío se toma de la SEC si hay símbolo.</p>
        <fieldset><legend>Acción</legend><div className="fun-rejilla">{GRUPO_A.map(campo)}</div></fieldset>
        <fieldset><legend>Resultados del año</legend><div className="fun-rejilla">{GRUPO_B.map(campo)}</div></fieldset>
        <fieldset><legend>Caja, inversión y deuda</legend><div className="fun-rejilla">{GRUPO_C.map(campo)}</div></fieldset>
      </details>
      <details className="fun-det">
        <summary>Supuestos del cálculo</summary>
        <div className="fun-rejilla">
          <label className="fun-campo"><span>Tasa libre de riesgo (%)</span><input name="tl" inputMode="decimal" defaultValue={v(supuestos.tasaLibre)} /></label>
          <label className="fun-campo"><span>Retorno exigido (%)</span><input name="re" inputMode="decimal" defaultValue={v(supuestos.retornoExigido)} /></label>
          <label className="fun-campo"><span>Crecimiento esperado (%)</span><input name="ce" inputMode="decimal" defaultValue={v(supuestos.crecimientoEsperado)} placeholder="opcional" /></label>
          <label className="fun-campo"><span>Impuesto (%)</span><input name="im" inputMode="decimal" defaultValue={v(supuestos.impuesto)} /></label>
          <label className="fun-campo"><span>Crecimiento terminal (%)</span><input name="ct" inputMode="decimal" defaultValue={v(supuestos.crecimientoTerminal)} /></label>
        </div>
      </details>
    </form>
  );
}
