"use client";

import { useActionState } from "react";
import { guardarRealesManualAccion, importarCsvAccion, type EstadoForm } from "@/lib/acciones/motor";
import { Mensajes } from "./Mensajes";

const INICIAL: EstadoForm = { errores: [], valores: {} };

/** Dos formas de cargar lo que pasó de verdad: un mes a la vez, o varios meses desde una planilla (CSV). */
export function FormReales({ negocioId, sugerirPeriodo }: { negocioId: number; sugerirPeriodo: string }) {
  const [manual, accionManual, pendienteManual] = useActionState(guardarRealesManualAccion, INICIAL);
  const [csv, accionCsv, pendienteCsv] = useActionState(importarCsvAccion, INICIAL);
  const m = manual.valores;
  return (
    <div className="mt-doble">
      <form action={accionManual} className="mt-form" noValidate>
        <h3>Un mes</h3>
        <input type="hidden" name="negocioId" value={negocioId} />
        <Mensajes errores={manual.errores} ok={manual.ok} />
        <label className="mt-campo">
          <span>Mes</span>
          <input name="periodo" defaultValue={m.periodo ?? sugerirPeriodo} placeholder="2027-03" inputMode="numeric" required />
        </label>
        <label className="mt-campo"><span>Ventas <small>($)</small></span><input name="ventas" defaultValue={m.ventas ?? ""} inputMode="decimal" placeholder="1.500.000" /></label>
        <label className="mt-campo"><span>Costos variables <small>($, lo que costó lo vendido)</small></span><input name="costos_variables" defaultValue={m.costos_variables ?? ""} inputMode="decimal" /></label>
        <label className="mt-campo"><span>Costos fijos <small>($: arriendo, sueldos, cuentas…)</small></span><input name="costos_fijos" defaultValue={m.costos_fijos ?? ""} inputMode="decimal" /></label>
        <label className="mt-campo"><span>Unidades vendidas</span><input name="unidades" defaultValue={m.unidades ?? ""} inputMode="decimal" /></label>
        <p className="mt-ayuda">Con las ventas del mes alcanza; lo demás afina la comparación. Deja vacío lo que no sepas: un campo vacío es un dato que falta, no un cero.</p>
        <button className="btn inv-btn mt-btn" type="submit" disabled={pendienteManual}>{pendienteManual ? "Guardando…" : "Guardar mes"}</button>
      </form>

      <form action={accionCsv} className="mt-form" noValidate>
        <h3>Varios meses (planilla CSV)</h3>
        <input type="hidden" name="negocioId" value={negocioId} />
        <Mensajes errores={csv.errores} ok={csv.ok} />
        <p className="mt-ayuda">Primera línea con títulos: <code>periodo, ventas, costos_variables, costos_fijos, unidades</code>. Sirven los meses como <code>2027-03</code> o <code>03/2027</code> y los números con puntos de miles. Si algo falla, no se guarda nada y te muestro cada error con su línea.</p>
        <label className="mt-campo">
          <span>Pega los datos</span>
          <textarea name="csv" rows={6} defaultValue={csv.valores.csv ?? ""} spellCheck={false} placeholder={"periodo;ventas;costos_variables;costos_fijos\n2027-01;1.500.000;600.000;400.000"} />
        </label>
        <label className="mt-campo">
          <span>…o sube un archivo <small>(máx. 200 KB)</small></span>
          <input type="file" name="archivo" accept=".csv,text/csv,text/plain" />
        </label>
        <button className="btn inv-btn mt-btn" type="submit" disabled={pendienteCsv}>{pendienteCsv ? "Cargando…" : "Cargar meses"}</button>
      </form>
    </div>
  );
}
