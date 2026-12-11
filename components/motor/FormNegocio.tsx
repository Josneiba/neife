"use client";

import { useActionState } from "react";
import { crearNegocioAccion, type EstadoForm } from "@/lib/acciones/motor";
import { Mensajes } from "./Mensajes";

const INICIAL: EstadoForm = { errores: [], valores: {} };

export function FormNegocio() {
  const [estado, accion, pendiente] = useActionState(crearNegocioAccion, INICIAL);
  const v = estado.valores;
  return (
    <form action={accion} className="mt-form" noValidate>
      <Mensajes errores={estado.errores} />
      <label className="mt-campo">
        <span>Nombre del negocio</span>
        <input name="nombre" defaultValue={v.nombre ?? ""} maxLength={80} required autoComplete="off" placeholder="Por ejemplo: Panadería Sol" />
      </label>
      <label className="mt-campo">
        <span>Rubro <small>(opcional)</small></span>
        <input name="rubro" defaultValue={v.rubro ?? ""} maxLength={80} autoComplete="off" placeholder="Por ejemplo: alimentos" />
      </label>
      <fieldset className="mt-opciones">
        <legend>¿En qué etapa está?</legend>
        <label><input type="radio" name="modo" value="nuevo" defaultChecked={v.modo !== "existente"} /> Todavía no abre</label>
        <label><input type="radio" name="modo" value="existente" defaultChecked={v.modo === "existente"} /> Ya opera</label>
      </fieldset>
      <button className="btn inv-btn mt-btn" type="submit" disabled={pendiente}>{pendiente ? "Creando…" : "Crear negocio"}</button>
    </form>
  );
}
