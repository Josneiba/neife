import crudoAcuerdos from "../../data/tratados/acuerdos.json";
import crudoDoble from "../../data/tratados/doble-tributacion.json";
import { esquemaAcuerdos, esquemaDoble, type Acuerdo, type ConvenioDoble } from "./tipos";

/** A partir de cuántos días sin verificar se avisa que los datos pueden estar desactualizados. */
export const DIAS_AVISO_TRATADOS = 180;

export type DatosTratados = {
  acuerdos: Acuerdo[];
  convenios: ConvenioDoble[];
  pendientesDoble: { pais: string; pdf: string | null; nota: string }[];
  verificadoEn: string;
  fuenteAcuerdos: { texto: string; url: string };
  fuenteDoble: { texto: string; url: string; nota: string };
};
export type CargaTratados = { ok: true; datos: DatosTratados } | { ok: false; motivo: string };

let cache: CargaTratados | null = null;

/** Valida los archivos una sola vez. Si algo no cumple el contrato, la sección queda «no disponible». */
export function cargarTratados(): CargaTratados {
  if (cache) return cache;
  const a = esquemaAcuerdos.safeParse(crudoAcuerdos);
  const d = esquemaDoble.safeParse(crudoDoble);
  if (!a.success || !d.success) {
    cache = { ok: false, motivo: "Los archivos de tratados no cumplen el formato esperado." };
    return cache;
  }
  const ids = new Set(a.data.acuerdos.map((x) => x.id));
  if (ids.size !== a.data.acuerdos.length) {
    cache = { ok: false, motivo: "Hay acuerdos repetidos." };
    return cache;
  }
  cache = {
    ok: true,
    datos: {
      acuerdos: a.data.acuerdos,
      convenios: d.data.convenios,
      pendientesDoble: d.data.protocolos_pendientes,
      verificadoEn: a.data.verificado_en < d.data.verificado_en ? a.data.verificado_en : d.data.verificado_en,
      fuenteAcuerdos: { texto: a.data.fuente, url: a.data.fuente_url },
      fuenteDoble: { texto: d.data.fuente, url: d.data.fuente_url, nota: d.data.nota },
    },
  };
  return cache;
}

export function diasDesde(iso: string, ahora: Date = new Date()): number {
  const t = new Date(`${iso}T00:00:00Z`).getTime();
  return Math.max(0, Math.floor((ahora.getTime() - t) / 86_400_000));
}
