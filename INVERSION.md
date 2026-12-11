# Inversión en Neife (simulador de metas con el motor goal-investor)

La portada `/` presenta dos entradas independientes: casos legales e inversión. La landing legal continúa en `/casos`; la landing educativa de inversión está en `/inversion`, con el simulador de metas en `/inversion/simulador` y el motor de negocios en `/inversion/motor`.

## Motor de negocios

El motor evalúa negocios con escenarios, punto de equilibrio, caja y sensibilidad; permite registrar resultados reales y comparar cada mes con las estimaciones previas. Los estudios se versionan y las comparaciones generan hipótesis y sugerencias, no recomendaciones ni garantías.

Su uso requiere una cuenta activa con correo verificado. Los nombres, supuestos y resultados calculados de los estudios se cifran con `DATA_ENCRYPTION_KEY`; los resultados reales se guardan en tablas privadas, accesibles solo desde el servidor. Todos los datos quedan asociados a la cuenta. Las tablas `motor_negocios`, `motor_estudios`, `motor_predicciones` y `motor_reales` se crean con `prisma/migrations/20261206000000_motor_negocios`. Antes de usar el motor en un entorno local, aplica las migraciones con `npm run db:migrate`; el script de producción `npm run build` también las despliega.

## Cómo está armado (y por qué)

```
goal-investor (Python)                         Neife (Next.js en Vercel)
─────────────────────                         ──────────────────────────
python3 export_neife.py  ──►  data/inversion/snapshot.json  ──►  lib/inversion/datos.ts (valida con zod)
(corre en tu PC, Actions                       (archivo de datos,                    │
 o contenedor, con datos reales)                se versiona en git)                  ▼
                                                                     lib/inversion/simulador.ts (funciones puras)
                                                                                    │
                                                                     components/inversion/SimuladorMeta.tsx
                                                                     (se calcula en el navegador)
```

- `/`: portada de dos mitades; en pantallas pequeñas se apilan.
- `/casos`: landing legal existente, separada de la portada.
- `/inversion`: landing educativa con acceso al simulador y al motor de negocios.
- `/inversion/simulador`: simulador y resultados.
- `/inversion/motor`: lista de negocios y creación de nuevos.
- `/inversion/motor/[id]`: estudios, carga CSV/manual de resultados reales, diagnóstico, aprendizaje y exportación/eliminación de datos.
- `/inversion/motor/[id]/estudio/nuevo` y `/inversion/motor/[id]/estudio/[version]`: creación y consulta de estudios versionados.

- **El simulador de metas no ejecuta Python ni consulta Yahoo/FRED.** Solo lee un archivo. El motor de negocios es independiente y sí guarda datos asociados a una cuenta, cifrados en las tablas anteriores.
- **En el simulador de metas, con JavaScript las entradas se calculan en el navegador** y no se envían ni guardan. Sin JavaScript, el formulario las envía a Neife como parámetros de URL para poder mostrar el resultado; podrían quedar en el historial del navegador o en registros HTTP del alojamiento. No ingreses datos personales allí.
- **Si el archivo está dañado o no cumple el contrato (`lib/inversion/tipos.ts`), la sección dice "no disponible"** en vez de calcular con datos malos.
- **Si los datos envejecen**: a los 10 días aparece una franja de aviso; a los 30 días se oculta la cinta del "mercado de hoy". Las distribuciones históricas siguen valiendo.
- Los estilos con sesgo de selección (`acciones_momentum`) se listan aparte y **nunca se recomiendan**.
- El resultado se ordena por el escenario prudente (a la historia se le quita la mitad del retorno medio) y solo cuenta como "opción" lo que respeta los límites de pérdida y de caída de la persona.

## El archivo `data/inversion/snapshot.json` incluido es una DEMOSTRACIÓN

Se generó con datos sintéticos de las pruebas de goal-investor, no con el mercado real. La página lo avisa con una franja visible y oculta la cinta de datos del mercado. **No presentes estos resultados como datos reales ni habilites el simulador para uso público como herramienta basada en mercado hasta reemplazar el archivo y verificarlo.** Para generar un snapshot real, usa `export_neife.py` del repositorio de goal-investor v6.3, con su configuración y fuentes de datos disponibles:

```bash
cd goal-investor
cp invest_config.example.json invest_config.json     # si no lo tenías
python3 export_neife.py --out ../neife/data/inversion/snapshot.json
```

(sin `--demo`; requiere acceso a internet para Yahoo Finance). Comprueba que el resultado tenga `"demo": false`, una fecha `datos_hasta` reciente y una fuente correcta antes de desplegarlo. El exportador escribe de forma atómica; revisa el JSON y las pruebas del exportador en el repositorio goal-investor. No se configura aquí una tarea automática ni se necesitan secretos nuevos.

## Antes de abrirlo al público

- [ ] Reemplazar el snapshot de demostración por uno real (arriba), comprobar `"demo": false` y confirmar que la franja de demo desapareció.
- [ ] Que un abogado revise los textos de `lib/inversion/contenido.ts` y la sección «Lo que esto no es». Un sitio de casos legales que habla de inversión debe cuidar no parecer asesoría: verifica con quien corresponda qué dice la normativa chilena del mercado de valores (CMF) sobre asesorar o recomendar inversiones, y si conviene agregar algo a `/terminos` y `/privacidad`.
- [ ] Revisar `/privacidad`: el simulador de metas no guarda sus entradas; el motor de negocios sí guarda datos cifrados para ofrecer estudios versionados y aprendizaje.
- [ ] No agregar enlaces de afiliados, corredores ni comisiones sin revisar lo anterior.

## Pruebas

```bash
npx tsx --test tests/inversion.test.ts        # pruebas del simulador y del contrato de datos
npx tsx --test tests/motor.test.ts tests/motor-db.test.ts  # cálculos; integración requiere PostgreSQL
cd goal-investor && python3 -m unittest tests.test_neife_export   # 8 pruebas del exportador
```

## Archivos

| Nuevo | Qué es |
|---|---|
| `lib/inversion/{tipos,datos,simulador,formato,contenido}.ts` | contrato de datos, carga validada, cálculo, formato es-CL, textos |
| `components/inversion/*` | simulador, gráfico, cinta, avisos, bloque de la landing |
| `app/(sitio)/casos/page.tsx` | landing legal |
| `app/(sitio)/inversion/page.tsx` | landing de inversión |
| `app/(sitio)/inversion/simulador/page.tsx` | simulador |
| `app/portada.css`, `app/inversion.css` | estilos de portada y sección de inversión |
| `data/inversion/snapshot.json` | datos (demo) |
| `tests/inversion.test.ts` | pruebas |
| `app/(sitio)/inversion/motor/`, `components/motor/`, `lib/motor/` | interfaz, cálculos, aprendizaje y persistencia del motor de negocios |
| `lib/acciones/motor.ts`, `app/api/inversion/motor/` | acciones y exportación privada de datos |
| `prisma/migrations/20261206000000_motor_negocios/` | tablas privadas del motor |
| `tests/motor.test.ts`, `tests/motor-db.test.ts` | pruebas de cálculos e integración con PostgreSQL |

| Modificado | Cambio |
|---|---|
| `app/layout.tsx` | importa `inversion.css` |
| `app/(sitio)/page.tsx` | portada de dos opciones |
| `components/EncabezadoSitio.tsx`, `PieSitio.tsx` | enlaces a casos e inversión |
| `app/sitemap.ts` | agrega `/casos` y `/inversion/simulador` |
