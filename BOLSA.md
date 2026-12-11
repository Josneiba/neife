# Análisis de mercado (`/inversion/analizar`)

Un espacio de análisis que reúne búsqueda, gráfico, velas y herramientas de mercado y fundamentos. La mesa de reglas describe **qué muestran los datos**; no recomienda comprar ni vender, no predice y no usa IA de pago.

## Qué se tomó de Price Action Pro
El motor de velas (`lib/bolsa/motor/*`, copiado casi sin cambios): estructura de mercado (BOS/CHoCH/MSS), barridos de liquidez, huecos de valor (FVG), bloques de órdenes, ATR, confirmación solo con velas **cerradas** (una vela futura no puede cambiar una lectura pasada) y el backtest con comisiones y deslizamiento. No se tomaron el servidor local, las pantallas, el diario ni los avisos de órdenes.

## Cómo se evita el «consejo de inversión»
- Se habla de **escenario condicional**, «zona de interés», «nivel que lo invalidaría» y «niveles de referencia»; nunca de entrar, comprar, vender, stop o take profit. Un test revisa que esas palabras no aparezcan.
- Cada afirmación lleva evidencia numérica; sin evidencia se descarta (auditoría de la mesa).
- **Respaldo histórico**: las mismas reglas se repiten en el historial cargado (casos, resultado medio en R, peor racha, último 30 % como comprobación). Con menos de 30 casos se advierte «muestra pequeña».
- «Qué cambiaría esta lectura» se calcula (cierres sobre/bajo niveles reales), no se opina.
- Con datos de demostración la claridad es siempre «baja».

## Horizontes
- Día a día: velas de 15 min (marcos 1 h y 4 h agregados) para cripto, acciones, ETF y divisas; Yahoo limita el historial intradía disponible.
- Días a semanas: velas diarias (marco semanal agregado).
- Largo plazo: velas diarias; medias de 50/200 días, retornos 3/6/12 meses, volatilidad, caída máxima, ventanas de 12 meses, estructura semanal, dividendo ingresado por la persona.

## Fuentes automáticas (sin clave del sitio)
| Fuente | Cubre | Clave |
|---|---|---|
| Binance (data-api.binance.vision) | cripto, 15 min y diario | no |
| Coinbase Exchange | cripto, 15 min y diario | no |
| Stooq | acciones/ETF EE. UU., diario | no |
| Yahoo Finance (Chart) | acciones/ETF, divisas; 15 min y diario | no |

Yahoo Finance se consulta mediante su endpoint público de gráficos sin clave, que no ofrece contrato de estabilidad ni documentación pública como API para terceros. Puede cambiar, limitar solicitudes o dejar de responder; se usa como respaldo para que las lecturas no dependan exclusivamente de Stooq. Para uso público, revisa los términos de cada proveedor y confirma que puedes mostrar sus datos. Binance restringe algunos países.
La disponibilidad depende del símbolo concreto: Yahoo devuelve 404 para el historial de `^IPSA` en las pruebas en vivo, por lo que Neife no simula velas ni lo trata como analizable automáticamente. Se puede importar una serie propia en la pestaña Datos; `ECH` es un ETF chileno distinto y no una réplica exacta del índice.

## Importar desde páginas financieras sin API
En `/inversion/analizar`, «Analizar datos de una página» abre páginas externas de historial, resultados y balance. La persona puede descargar/copiar sus tablas y pegarlas en Neife. El CSV se analiza en el navegador, con límites de tamaño y filas; no se sube, guarda ni envía a un servicio de terceros. Se aceptan velas diarias en inglés o español y una tabla financiera con períodos, ingresos, resultados, deuda, efectivo y flujo de caja libre.

Neife no puede leer automáticamente otra pestaña ni extraer el contenido de un iframe de otro dominio: el navegador lo impide por aislamiento de origen y algunos sitios bloquean la incrustación. Por eso la importación es explícita y manual. Los cálculos de empresa describen solo los valores pegados y no verifican su origen.

## Límites conocidos
- **Prueba real (2026-11-30)**: desde Node, Binance y Coinbase respondieron HTTP 200; Bitcoin cargó velas diarias reales desde Coinbase y el motor generó una lectura con fecha/fuente. Stooq respondió HTTP 403 desde el runtime de la aplicación para AAPL, aunque una petición independiente de PowerShell respondió; la aplicación no debe tratarlo como un error transitorio ni intentar eludir la denegación.
- En cripto, si el proveedor elegido no entrega velas válidas, Neife intenta el otro proveedor público cuando puede convertir el par a USD/USDT. La página indica cuál proveedor y símbolo se usaron; la diferencia de cotización queda advertida. Si ambos fallan, se informa qué fuentes no estuvieron disponibles y no se calcula con datos ficticios.
- Para acciones, ETF y divisas, Yahoo es la fuente principal de velas. En acciones/ETF de EE. UU. con horizonte diario, si Yahoo falla se intenta Stooq; si Stooq falla primero, Yahoo sirve como respaldo. Para divisas se usa Yahoo. Si no hay datos válidos, se informa qué fuentes se intentaron y se ofrece importar un CSV; el gráfico externo no se trata como fuente de los cálculos.
- El IPSA se reconoce y enlaza a TradingView, pero no hay una serie automática integrada para sus motores; la interfaz lo advierte y permite importar velas.
- Los mensajes de la interfaz no muestran códigos HTTP del proveedor; indican la fuente que falló y si se pudo usar una alternativa.
- Yahoo Finance y Google Finance se reconocen como enlaces, pero sus páginas no se pueden mostrar dentro de un iframe en estas pruebas. La página original se ofrece como enlace externo. El widget de TradingView es la visualización gráfica; las velas del motor vienen del proveedor indicado en el panel.
- Sin fuente gratuita integrada para acciones chilenas ni para dividendos (se ingresan a mano).
- Resultados históricos no garantizan nada; con pocas velas la lectura es frágil.
- Las peticiones públicas se cachean 5 minutos (Next). Si el tráfico crece, añade un límite por IP.

## Análisis compartido
La sección unificada `/inversion/analizar` reúne búsqueda por símbolo o enlace, gráfico y lectura del mercado con las mismas lecturas (`leerCorto` o `leerLargo`) y mesa (`mesaBolsa`). Si la fuente pública de acciones falla, se puede importar una serie y cifras fundamentales para analizarlas localmente. `MovimientoVelas` presenta el resumen y deja el fundamento plegado por defecto. «Claridad» describe la evidencia disponible; no es una probabilidad. Las series de demostración se identifican como ficticias y no muestran resultados de backtest como si fueran historial real.

La página no espera al proveedor para renderizar: el componente del análisis consulta `/api/inversion/velas` después de cargar y cancela la petición del navegador si cambia el activo o el horizonte. La ruta valida fuente, símbolo, horizonte y mercado antes de usar los destinos fijos de los proveedores; los errores no se cachean y las respuestas no exponen direcciones técnicas ni códigos HTTP externos. Las consultas de símbolos diferentes son independientes y el estado del cliente se etiqueta con la clave del activo y horizonte para no mezclar respuestas al cambiar de búsqueda.

Para acciones y ETF, el análisis de mercado enlaza a `/inversion/fundamentos`, donde se comparan velas con cifras anuales, valoración, caja y deuda. Los fundamentos usan SEC EDGAR solo para empresas que reportan allí y requieren `SEC_USER_AGENT` con nombre de aplicación y correo de contacto real; también permiten ingreso manual si SEC no está configurada o no encuentra la empresa. Cripto no muestra esa herramienta de fundamentos empresariales.

## Archivos
`lib/bolsa/{tipos,fuentes,lectura,demo}.ts`, `lib/bolsa/motor/*`, `lib/mesa/mesas/bolsa.ts`, `components/bolsa/GraficoVelas.tsx`, `components/bolsa/PanelAnalisis.tsx`, `components/mesa/MesaPanel.tsx`, `app/bolsa.css`, `app/(sitio)/inversion/analizar/page.tsx`, `tests/bolsa.test.ts`; `/inversion/bolsa` queda como redirección de compatibilidad a la búsqueda unificada.

## Navegación de Inversión
Portada con cinco tarjetas para analizar mercado, evaluar la meta, analizar fundamentos, invertir entre Chile y otro país, y exportar o importar. El panel `PanoramaHoy` aparece primero y ofrece las pestañas Mercado, Tratados de Chile, Negocios y emprendimiento, e Ideas y leyes. Negocios incluye noticias, historias de crecimiento y encuentros/convocatorias; las listas se almacenan en caché, se actualizan automáticamente y permiten refresco manual y paginación. Ideas y leyes rotan por períodos y permiten mostrar más opciones. No hay una barra común de Inicio/Analizar/Fundamentos/Mi meta/Tratados; las herramientas se abren desde las tarjetas de la portada. Las explicaciones largas permanecen plegadas (`<details>`). Estilos en `app/hub.css`, `app/ajustes-ui.css` y `app/panorama-dinamico.css`.

## Sala de bolsa, day trading y búsqueda ampliada (última versión)

- **Diseño**: todas las páginas de Inversión usan «Sala de bolsa» (`app/sala.css`): fondo pizarra, paneles azul acero, doble filete latón, esquinas cuadradas, Cinzel/Cormorant/Plex. Se aplica sobreescribiendo los tokens `--inv-*` y `--ana-*` con `--sb-*`.
- **Day trading** (`lib/bolsa/daytrading.ts`, `PanelDayTrading`, `/api/inversion/daytrading`): lee velas de 5 min, se actualiza cada 15 s mientras la pestaña está visible, con «Analizar estado actual» y Pausar. Ocho revisiones (movimiento/ATR, volumen, dirección/VWAP, estructura, sesión, noticias, costos, niveles). Resultado: condiciones favorables / mixtas / difíciles / cerrado. Las noticias y el calendario económico figuran «no evaluado»; los costos son estimados. Es educativo, no una recomendación.
- **Mercado ahora** (`MercadoVivo`, `/api/inversion/movimientos`): cinta y tablero que rotan cripto, tecnológicas, Chile, divisas, materias y mayores movimientos.
- **Búsqueda**: catálogo → Yahoo → TradingView (`lib/bolsa/tradingview.ts`) con traducción a símbolo Yahoo (IPSA → `^IPSA`).
- Pruebas: `npx tsx --test tests/daytrading.test.ts`. Los endpoints en vivo (Yahoo, TradingView, Google Noticias, Wikipedia) se probaron solo con datos simulados.
