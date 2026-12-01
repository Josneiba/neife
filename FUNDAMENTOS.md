# Fundamentos de una empresa (`/inversion/fundamentos`)

Escribes el símbolo (AAPL, NVDA…). Neife trae las cifras anuales más recientes de **SEC EDGAR** (gratis, sin clave) y el
precio desde Stooq, y calcula 25 indicadores en 6 grupos: valoración, expectativas, calidad, gasto e inversión, solidez
y riesgo del precio (Sharpe = (Rp − Rf) ÷ σp). Cada fila se abre y muestra la ecuación, tus cifras puestas en ella y la referencia.

- **Sin símbolo o si la SEC no la tiene**: «Escribir o corregir cifras a mano» (millones de US$). Lo que escribas reemplaza lo traído.
- **Supuestos**: tasa libre de riesgo, retorno exigido, crecimiento esperado, impuesto y crecimiento terminal.
- **Expectativas**: DCF inverso. Resuelve qué crecimiento anual del flujo durante 10 años justifica el precio (bisección).
- **PEG**: solo se calcula con el supuesto ingresado de crecimiento de ganancias; no se sustituye por crecimiento de ingresos.
- **Gasto**: compara inversión + I+D con la caja operativa y con el crecimiento de ingresos («se autofinancia», «inversión para crecer», «gasto sin respaldo»).
- **Mesa**: 6 analistas → debate → 3 miradas (valor, calidad, gasto) → síntesis, con la misma validación que las otras mesas.
- `?t=demo` muestra cifras ficticias sin conexión.

## Redacción
Las etiquetas son lecturas de indicadores («Expectativas muy altas», «Precio exigente», «Se autofinancia»), nunca «comprar/vender».
Los umbrales son referencias generales y cambian por sector; por eso se muestran en cada fila.
El crecimiento histórico de ingresos no equivale al crecimiento futuro de ganancias. Las métricas DCF/PEG dependen de supuestos explícitos.

## Límites
- Las cifras de la SEC son **anuales (10-K)**: no incluyen los trimestres recientes.
- Solo empresas que reportan a la SEC. Configura `SEC_USER_AGENT` con el nombre de la aplicación y un correo de contacto real (la SEC lo pide); si no está configurado, la búsqueda remota se detiene y se pueden ingresar las cifras manualmente.
- Las pruebas de extracción de SEC usan una respuesta de ejemplo (`tests/fundamentos.test.ts`). No se confirmó una consulta real a la SEC en este entorno porque no hay un User-Agent de contacto configurado.
- Etiquetas XBRL pueden variar entre empresas; lo que no se encuentre queda «sin dato» y se puede escribir a mano.

La herramienta queda enlazada desde `/inversion/analizar` y desde la navegación de Inversión. La carga automática de SEC y precio ocurre en el servidor en paralelo, con una pantalla de espera mientras responde; los cálculos y formularios manuales siguen disponibles en la ruta de fundamentos.

Archivos: `lib/fundamentos/*`, `lib/mesa/mesas/fundamentos.ts`, `components/fundamentos/*`, `app/(sitio)/inversion/fundamentos/page.tsx`, estilos al final de `app/analizar.css`.
