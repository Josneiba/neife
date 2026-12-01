# La mesa de agentes de Neife

Una «mesa» de analistas automáticos que lee los datos de cada sección y entrega una lectura **educativa, nunca una recomendación**. Es gratis: son reglas deterministas, sin IA de pago, sin claves, sin red y sin guardar datos del usuario.

## Qué se tomó de TradingAgents / trading-agent
- Roles separados (analistas → debate a favor/en contra → miradas de riesgo → síntesis).
- Cada afirmación exige evidencia; si no la tiene, se descarta (queda en la auditoría).
- Debate de dos rondas (Defensor vs. Contrapunto) y balance final.
- Tres miradas de riesgo (prudente / equilibrada / audaz, o lentes propios de cada sección).

## Qué no se tomó y por qué
Memoria, BM25 y reflexión entre sesiones (Neife no guarda datos del usuario), y los LLM de pago (se pidió gratuito).

## Por sección
- Inversión: `lib/mesa/mesas/inversion.ts`, dentro del simulador; usa `evaluar`, así las sensibilidades coinciden con el simulador. Con `?pais=` suma el contexto de tratados.
- Casos legales: `lib/mesa/mesas/legal.ts`, en `FlujoOrientacion`; el relato se analiza en el navegador y no sale de él.
- Propiedades: `lib/mesa/mesas/propiedades.ts`, en el panel (cobros, ocupación, contratos, mantenciones).

## Garantías (cubiertas por `tests/mesa.test.ts`)
Determinismo, lenguaje de recomendación prohibido, claridad «baja» con datos de demostración, sin red/claves/IA en el código.

## Extender
Agregar un analista = una función que devuelve hallazgos con `hallazgo()` en la mesa de la sección. Un modelo local gratuito (p. ej. Ollama) podría añadirse después como adaptador opcional.

## Antes de publicar
Revisión de textos por un abogado y contra las cautelas de la CMF; probar la mesa legal y la de propiedades con base de datos y sesión (no se probaron visualmente aquí).
