import { correrMesa, hallazgo, pct } from "../motor";
import type { Enlace, Hallazgo, InformeAnalista, Mesa, MiradaRiesgo, Veredicto } from "../tipos";

/** Forma mínima del resumen de Propiedades (es compatible con `Resumen` de lib/propiedades/servicio.ts). */
export type ResumenProp = {
  propiedades: number;
  pendientes: { porConfirmar: number; atrasados: number; mantencionesAbiertas: number; contratosPorVencer: number; solicitudesCorredor: number };
  indicadores: { clave: string; real: number; meta: number }[];
};
export type RolMesa = "propietario" | "corredor" | "arrendatario";

const ind = (r: ResumenProp, clave: string) => r.indicadores.find((i) => i.clave === clave);
const razon = (i?: { real: number; meta: number }) => (i && i.meta > 0 ? i.real / i.meta : null);

function analistaCobros(r: ResumenProp, rol: RolMesa): InformeAnalista {
  const hs: Hallazgo[] = [];
  const p = r.pendientes;
  const alDia = razon(ind(r, "al_dia"));
  if (p.atrasados > 0) {
    hs.push(hallazgo({ id: "cobros-atrasados", tema: "cobros", lado: "contra", peso: p.atrasados >= 3 ? 3 : 2, texto: rol === "arrendatario" ? `Tienes ${p.atrasados} pago(s) atrasado(s).` : `Hay ${p.atrasados} pago(s) atrasado(s).`, evidencia: [{ clave: "atrasados", valor: p.atrasados }] }));
  }
  if (p.porConfirmar > 0 && rol !== "arrendatario") {
    hs.push(hallazgo({ id: "cobros-por-confirmar", tema: "cobros", lado: "contra", peso: 1, texto: `${p.porConfirmar} pago(s) informado(s) esperan tu confirmación.`, evidencia: [{ clave: "por_confirmar", valor: p.porConfirmar }] }));
  }
  if (alDia !== null) {
    hs.push(
      alDia >= 1
        ? hallazgo({ id: "cobros-al-dia", tema: "cobros", lado: "favor", peso: 2, texto: rol === "arrendatario" ? "Todos tus pagos exigibles están al día." : "Todos los pagos del mes están recibidos.", evidencia: [{ clave: "al_dia_pct", valor: Math.round(alDia * 100) }] }) :
        alDia >= 0.8
          ? hallazgo({ id: "cobros-casi", tema: "cobros", lado: "favor", peso: 1, texto: `${pct(alDia)} de los pagos del mes están al día.`, evidencia: [{ clave: "al_dia_pct", valor: Math.round(alDia * 100) }] })
          : hallazgo({ id: "cobros-bajo", tema: "cobros", lado: "contra", peso: 2, texto: `Solo ${pct(alDia)} de los pagos del mes están al día.`, evidencia: [{ clave: "al_dia_pct", valor: Math.round(alDia * 100) }] }),
    );
  }
  return { agente: "Analista de cobros", rol: "Mira cómo van los pagos", resumen: "Pagos atrasados, por confirmar y al día.", hallazgos: hs, limites: alDia === null ? ["Aún no hay pagos del mes para medir."] : [] };
}

function analistaOcupacion(r: ResumenProp): InformeAnalista {
  const hs: Hallazgo[] = [];
  const o = razon(ind(r, "ocupacion"));
  const limites: string[] = [];
  if (r.propiedades === 0 || o === null) limites.push("Aún no hay propiedades registradas para medir ocupación.");
  else {
    const i = ind(r, "ocupacion")!;
    hs.push(
      o >= 1
        ? hallazgo({ id: "ocup-plena", tema: "ocupacion", lado: "favor", peso: 2, texto: "Todas las propiedades están arrendadas.", evidencia: [{ clave: "arrendadas", valor: i.real }, { clave: "propiedades", valor: i.meta }] })
        : hallazgo({ id: "ocup-parcial", tema: "ocupacion", lado: o < 0.7 ? "contra" : "neutral", peso: o < 0.7 ? 2 : 1, texto: `${i.real} de ${i.meta} propiedades están arrendadas (${pct(o)}).`, evidencia: [{ clave: "arrendadas", valor: i.real }, { clave: "propiedades", valor: i.meta }] }),
    );
  }
  return { agente: "Analista de ocupación", rol: "Mira cuántas propiedades generan renta", resumen: "Propiedades arrendadas sobre el total.", hallazgos: hs, limites };
}

function analistaContratos(r: ResumenProp, rol: RolMesa): InformeAnalista {
  const hs: Hallazgo[] = [];
  const dias = ind(r, "termino");
  if (rol === "arrendatario" && dias) {
    hs.push(
      dias.real <= 60
        ? hallazgo({ id: "contr-termino", tema: "contratos", lado: "contra", peso: dias.real <= 30 ? 3 : 2, texto: `Tu contrato termina en ${dias.real} día(s).`, evidencia: [{ clave: "dias_termino", valor: dias.real }] })
        : hallazgo({ id: "contr-vigente", tema: "contratos", lado: "favor", peso: 1, texto: `Tu contrato tiene ${dias.real} días por delante.`, evidencia: [{ clave: "dias_termino", valor: dias.real }] }),
    );
  } else if (r.pendientes.contratosPorVencer > 0) {
    hs.push(hallazgo({ id: "contr-por-vencer", tema: "contratos", lado: "contra", peso: r.pendientes.contratosPorVencer >= 3 ? 3 : 2, texto: `${r.pendientes.contratosPorVencer} contrato(s) vencen en los próximos 60 días.`, evidencia: [{ clave: "por_vencer", valor: r.pendientes.contratosPorVencer }] }));
  } else if (ind(r, "vigentes")?.meta) {
    hs.push(hallazgo({ id: "contr-sin-vencer", tema: "contratos", lado: "favor", peso: 1, texto: "Ningún contrato vence en los próximos 60 días.", evidencia: [{ clave: "por_vencer", valor: 0 }] }));
  }
  return { agente: "Analista de contratos", rol: "Mira los vencimientos", resumen: "Contratos por vencer.", hallazgos: hs, limites: [] };
}

function analistaMantenciones(r: ResumenProp): InformeAnalista {
  const hs: Hallazgo[] = [];
  const a = r.pendientes.mantencionesAbiertas;
  if (a > 0) hs.push(hallazgo({ id: "mant-abiertas", tema: "mantenciones", lado: "contra", peso: a >= 3 ? 2 : 1, texto: `${a} mantención(es) siguen abiertas.`, evidencia: [{ clave: "abiertas", valor: a }] }));
  else if (ind(r, "mantenciones")?.meta) hs.push(hallazgo({ id: "mant-al-dia", tema: "mantenciones", lado: "favor", peso: 1, texto: "Todas las mantenciones reportadas están resueltas.", evidencia: [{ clave: "abiertas", valor: 0 }] }));
  return { agente: "Analista de mantenciones", rol: "Mira el estado de la propiedad", resumen: "Reportes abiertos y resueltos.", hallazgos: hs, limites: [] };
}

function m(agente: string, lente: string, umbral: string, v: Veredicto, razonTxt: string, ajuste?: string): MiradaRiesgo {
  return { agente, lente, umbral, veredicto: v, razon: razonTxt, ajuste };
}

export function mesaPropiedades(r: ResumenProp, rol: RolMesa): Mesa {
  const p = r.pendientes;
  const informes = [analistaCobros(r, rol), ...(rol === "arrendatario" ? [] : [analistaOcupacion(r)]), analistaContratos(r, rol), analistaMantenciones(r)];
  const ruta = (s: string) => `/propiedades/panel/${s}`;
  return correrMesa({
    contexto: rol === "arrendatario" ? "Tu arriendo." : `${r.propiedades} propiedad(es) en tu cartera.`,
    informes,
    miradas: () => [
      m("Mirada de liquidez", "¿Entra la renta a tiempo?", "Pasa si no hay pagos atrasados ni sin confirmar.", p.atrasados >= 2 ? "no_pasa" : p.atrasados + p.porConfirmar > 0 ? "con_ajustes" : "pasa", p.atrasados ? `Hay ${p.atrasados} pago(s) atrasado(s).` : p.porConfirmar ? `Hay ${p.porConfirmar} pago(s) por confirmar.` : "Los pagos van al día.", p.porConfirmar ? "Confirma los pagos informados." : undefined),
      m("Mirada contractual", "¿Hay contratos por vencer?", "Pasa si ningún contrato vence en 60 días.", p.contratosPorVencer >= 2 ? "no_pasa" : p.contratosPorVencer === 1 ? "con_ajustes" : "pasa", p.contratosPorVencer ? `${p.contratosPorVencer} contrato(s) vencen pronto.` : "Ningún contrato vence pronto.", p.contratosPorVencer ? "Define si se renueva, se reajusta o se termina." : undefined),
      m("Mirada de conservación", "¿Se atiende la propiedad?", "Pasa si no hay mantenciones abiertas.", p.mantencionesAbiertas >= 3 ? "no_pasa" : p.mantencionesAbiertas > 0 ? "con_ajustes" : "pasa", p.mantencionesAbiertas ? `${p.mantencionesAbiertas} mantención(es) abiertas.` : "Sin mantenciones pendientes."),
    ],
    sintetizar: ({ balance, hallazgos }) => {
      const orden: { peso: number; texto: string; href: string }[] = [];
      if (p.atrasados) orden.push({ peso: 3 + p.atrasados, texto: `Revisar ${p.atrasados} pago(s) atrasado(s)`, href: ruta("pagos") });
      if (p.porConfirmar && rol !== "arrendatario") orden.push({ peso: 2.5, texto: `Confirmar ${p.porConfirmar} pago(s) informado(s)`, href: ruta("pagos") });
      if (p.contratosPorVencer) orden.push({ peso: 2 + p.contratosPorVencer * 0.1, texto: rol === "arrendatario" ? "Revisar el contrato que está por vencer" : `Decidir sobre ${p.contratosPorVencer} contrato(s) por vencer`, href: rol === "arrendatario" ? "/propiedades/panel" : ruta("propiedades") });
      if (p.mantencionesAbiertas) orden.push({ peso: 1 + p.mantencionesAbiertas * 0.1, texto: `Dar seguimiento a ${p.mantencionesAbiertas} mantención(es) abierta(s)`, href: ruta("mantenciones") });
      orden.sort((a, b) => b.peso - a.peso);
      const enlaces: Enlace[] = orden.slice(0, 3).map((o) => ({ texto: o.texto, href: o.href }));
      const favor = hallazgos.filter((h) => h.lado === "favor").length;
      return {
        titulo: orden.length ? "Qué mirar primero" : "Todo en orden por ahora",
        lectura:
          balance.inclinacion === "favor"
            ? "Lo importante va bien. Quedan pocas cosas por atender."
            : balance.inclinacion === "contra"
              ? "Hay varias cosas que atender: están ordenadas abajo, de más a menos urgente."
              : `Hay ${favor} cosa(s) que van bien y otras por atender: mira primero lo que está ordenado abajo.`,
        siguientes: orden.map((o) => o.texto),
        cambiaria: orden.length ? ["Al resolver cada punto, esta lectura se actualiza sola."] : [],
        enlaces,
      };
    },
    aviso: "Resumen generado por reglas sobre tus datos, sin inteligencia artificial de pago. No es asesoría legal ni tributaria.",
  });
}
