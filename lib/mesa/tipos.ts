/**
 * La Mesa de Neife: un equipo de «agentes» que mira una situación desde varios roles, discute a favor y en contra,
 * pasa el resultado por tres miradas de riesgo y entrega una síntesis informativa.
 *
 * Inspirada en la arquitectura de TradingAgents (Tauric Research, Apache-2.0) y de trading-agent: analistas →
 * debate a favor/en contra → gestor → equipo de riesgo → decisión final. Pero aquí NINGÚN agente usa un modelo de
 * lenguaje ni un servicio de pago: cada agente es una función pura y verificable. Corre igual en el servidor y en el
 * navegador, sin red, sin claves y sin guardar nada de la persona. Ver MESA.md.
 */

export type Lado = "favor" | "contra" | "neutral";

/** Un dato concreto que respalda un hallazgo. Un hallazgo sin evidencia no entra a la mesa. */
export type Evidencia = { clave: string; valor: number | string };

export type Fuente = { texto: string; url: string };

export type Hallazgo = {
  id: string;
  /** Tema al que responde (sirve para emparejar un argumento con su réplica). */
  tema: string;
  texto: string;
  lado: Lado;
  /** Cuánto pesa: 1 menor, 3 mayor. */
  peso: 1 | 2 | 3;
  evidencia: Evidencia[];
  fuente?: Fuente;
};

export type InformeAnalista = {
  agente: string;
  rol: string;
  resumen: string;
  hallazgos: Hallazgo[];
  /** Lo que este analista NO pudo mirar. Mientras más límites, menos clara la lectura. */
  limites: string[];
};

export type Turno = { agente: "Defensor" | "Contrapunto"; ronda: number; texto: string; hallazgoIds: string[] };

export type Balance = { favor: number; contra: number; neto: number; inclinacion: "favor" | "equilibrada" | "contra" };

export type Veredicto = "pasa" | "con_ajustes" | "no_pasa";

export type MiradaRiesgo = {
  agente: string;
  lente: string;
  umbral: string;
  veredicto: Veredicto;
  razon: string;
  ajuste?: string;
};

export type Enlace = { texto: string; href: string };

export type Sintesis = {
  titulo: string;
  lectura: string;
  claridad: "alta" | "media" | "baja";
  claridadMotivo: string;
  /** Qué mirar o hacer después (informativo, no una recomendación de inversión). */
  siguientes: string[];
  /** Qué cambiaría esta lectura. Se calcula, no se opina. */
  cambiaria: string[];
  enlaces: Enlace[];
  aviso: string;
};

export type Mesa = {
  contexto: string;
  informes: InformeAnalista[];
  debate: Turno[];
  balance: Balance;
  riesgo: MiradaRiesgo[];
  sintesis: Sintesis;
  /** Qué hallazgos se descartaron y por qué (la mesa se audita a sí misma). */
  auditoria: string[];
};
