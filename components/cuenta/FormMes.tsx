"use client";

import { useActionState } from "react";
import { guardarRealesManualAccion, type EstadoForm } from "@/lib/acciones/motor";
import { Mensajes } from "@/components/motor/Mensajes";

const INICIAL: EstadoForm = { errores: [], valores: {} };

/** Versión simple para anotar un mes: ventas y gastos. Usa la misma acción (y el mismo aprendizaje) que el motor. */
export function FormMes({ negocioId, sugerirPeriodo }: { negocioId: number; sugerirPeriodo: string }) {
  const [estado, accion, pendiente] = useActionState(guardarRealesManualAccion, INICIAL);
  const v = estado.valores;
  return (
    <form action={accion} className="mt-form mt-form-ancho" noValidate>
      <h3>Anotar un mes</h3>
      <input type="hidden" name="negocioId" value={negocioId} />
      <Mensajes errores={estado.errores} ok={estado.ok} />
      <label className="mt-campo"><span>Mes</span><input name="periodo" defaultValue={v.periodo ?? sugerirPeriodo} placeholder="2027-03" inputMode="numeric" required /></label>
      <label className="mt-campo"><span>Ventas del mes <small>($)</small></span><input name="ventas" defaultValue={v.ventas ?? ""} inputMode="decimal" placeholder="1.500.000" /></label>
      <label className="mt-campo"><span>Lo que costó lo que vendiste <small>($, opcional)</small></span><input name="costos_variables" defaultValue={v.costos_variables ?? ""} inputMode="decimal" /></label>
      <label className="mt-campo"><span>Gastos fijos <small>($: arriendo, sueldos, cuentas; opcional)</small></span><input name="costos_fijos" defaultValue={v.costos_fijos ?? ""} inputMode="decimal" /></label>
      <p className="mt-ayuda">Con las ventas alcanza. Deja vacío lo que no sepas: un campo vacío es un dato que falta, no un cero.</p>
      <button className="btn inv-btn mt-btn" type="submit" disabled={pendiente}>{pendiente ? "Guardando…" : "Guardar mes"}</button>
    </form>
  );
}
