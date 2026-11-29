# Inversión en Neife (simulador de metas con el motor goal-investor)

La portada `/` presenta dos entradas independientes: casos legales e inversión. La landing legal continúa en `/casos`; la landing educativa de inversión está en `/inversion` y el simulador en `/inversion/simulador`. El simulador mide una meta con datos históricos: no vende nada, no recibe dinero ni guarda lo que escribe la persona.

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
- `/inversion`: landing breve con explicación, aviso y acceso al simulador.
- `/inversion/simulador`: simulador y resultados.

- **Neife nunca ejecuta Python ni consulta Yahoo/FRED.** Solo lee un archivo. No hay proceso nuevo, clave nueva, tabla nueva, ruta de API nueva ni dominio nuevo en la CSP.
- **Con JavaScript, las entradas se calculan en el navegador** y no se envían ni guardan. Sin JavaScript, el formulario las envía a Neife como parámetros de URL para poder mostrar el resultado; podrían quedar en el historial del navegador o en registros HTTP del alojamiento. No ingreses datos personales.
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
- [ ] Revisar `/privacidad`: esta sección no recoge datos, pero conviene decirlo.
- [ ] No agregar enlaces de afiliados, corredores ni comisiones sin revisar lo anterior.

## Pruebas

```bash
npx tsx --test tests/inversion.test.ts        # pruebas del simulador y del contrato de datos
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

| Modificado | Cambio |
|---|---|
| `app/layout.tsx` | importa `inversion.css` |
| `app/(sitio)/page.tsx` | portada de dos opciones |
| `components/EncabezadoSitio.tsx`, `PieSitio.tsx` | enlaces a casos e inversión |
| `app/sitemap.ts` | agrega `/casos` y `/inversion/simulador` |
