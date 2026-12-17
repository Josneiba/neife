"use client";

import { useEffect, useState } from "react";
import { useAlmacen } from "./almacen";
import { indicadoresDeRespaldo, type Indicadores } from "@/lib/propiedades/herramientas/datos";
import type { DatosPropiedad, Marca } from "@/lib/propiedades/herramientas/tipos";

const DATOS_VACIOS: DatosPropiedad = { comuna: "", tipo: "", precio: null, renta: null, superficie: null };
export const useDatosPropiedad = () => useAlmacen<DatosPropiedad>("neife:prop:datos:v1", DATOS_VACIOS);

const MARCA_VACIA: Marca = { nombre: "", telefono: "", correo: "" };
export const useMarca = () => useAlmacen<Marca>("neife:prop:marca:v1", MARCA_VACIA);
export const marcaActiva = (m: Marca): Marca | null => (m.nombre.trim() || m.telefono.trim() || m.correo.trim() || m.logo ? m : null);

let promesa: Promise<Indicadores> | null = null;
function cargarIndicadores(): Promise<Indicadores> {
  promesa ??= fetch("/api/propiedades/indicadores", { cache: "no-store" })
    .then((r) => (r.ok ? (r.json() as Promise<Indicadores>) : indicadoresDeRespaldo()))
    .catch(() => indicadoresDeRespaldo());
  return promesa;
}

/** UF, UTM e IPC: arranca con el respaldo versionado y se actualiza desde la API pública. */
export function useIndicadores(): Indicadores {
  const [ind, setInd] = useState<Indicadores>(indicadoresDeRespaldo);
  useEffect(() => {
    let vivo = true;
    cargarIndicadores().then((i) => vivo && setInd(i));
    return () => {
      vivo = false;
    };
  }, []);
  return ind;
}
