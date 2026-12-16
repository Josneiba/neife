# Explorador de activos (Inversión → Análisis de mercado)

Página: `/inversion/ranking`. Compara y puntúa de 0 a 100 acciones, ETF, materias primas, divisas y cripto, y muestra el potencial a 12 meses.

## Cómo funciona
1. `lib/ranking/universo.ts`: universo (catálogo del buscador + lista ampliada; agrega más en `EXTRA_*`). El S&P 500 (SPY) es la referencia.
2. Servidor (`app/api/inversion/ranking/lote`, `lib/ranking/datos.ts`): por cada activo baja 10 años de precios (Yahoo) y, en acciones de EE. UU., estados financieros (SEC). Calcula indicadores, DCF y Monte Carlo (10.000 caminos). Caché 20 min (precios) y 12 h (SEC).
3. Navegador (`lib/ranking/puntuar.ts`): compara activos entre sí → factores Value/Growth/Quality/Momentum/Risk (20/25/25/15/15, ajustables), S = Σ wᵢ·xᵢ, puntuación = percentil de S dentro de su clase, regresión logística (prob. de superar al S&P 500), backtest walk-forward y cartera de Markowitz. Se actualiza solo cada 15 min.

## Límites a tener presentes
- Acciones fuera de EE. UU., ETF, materias primas, divisas y cripto se puntúan solo con Momentum y Risk (marcadas «datos parciales»); no pueden quedar en «Prioridad».
- El retorno esperado usa supuestos explícitos (`SUPUESTOS_RANKING` en `lib/ranking/tipos.ts`).
- El backtest tiene sesgo de sobreviviente (universo de hoy) y usa solo variables de precio.
- DCF no es fiable en bancos/aseguradoras.

## Cambio en código existente
`lib/fundamentos/sec.ts`: si una empresa con varias clases de acciones (Alphabet, Meta, Visa…) declara solo una clase, se usan las acciones diluidas del año para no subestimar el valor de mercado.

## Pruebas
`npx tsx --test tests/ranking.test.ts` (28 pruebas con datos sintéticos).
