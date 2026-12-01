# Tratados internacionales en Neife

No es una cuarta sección: vive **dentro de Inversión** (`/inversion/tratados`) y **dentro de Casos legales** (`/casos/comercio-exterior`). Las dos páginas hablan el mismo idioma: la dirección lleva `?op=…&pais=…`, y cada una tiene un puente hacia la otra que conserva lo que la persona eligió. No se guarda nada.

## Las cuatro situaciones (`lib/tratados/operaciones.ts`)
`exportar` · `importar` · `invertir_en_chile` (extranjero que invierte en Chile) · `invertir_afuera` (chileno que invierte fuera). Con la misma información se arma una ficha distinta: aranceles para exportar/importar, protección de inversiones para invertir, y siempre el convenio de doble tributación.

## Rutas
| Ruta | Qué es |
|---|---|
| `/inversion/tratados` | Elige situación y país → ficha. Debajo, los 36 acuerdos |
| `/inversion/tratados/[id]` | Un acuerdo: temas que cubre, aranceles, fechas y enlaces a SUBREI |
| `/casos/comercio-exterior` | Lado legal: qué suele haber que revisar, tratados del país, normas de la biblioteca, botón «Contar mi caso» |

## Datos (`data/tratados/`)
- `acuerdos.json`: 36 acuerdos vigentes, **66 economías**. Fuente: páginas de cada acuerdo en SUBREI (subrei.gob.cl), verificadas el 29-11-2026. Cada dato tiene su enlace.
- `doble-tributacion.json`: 37 convenios vigentes (SII) + 2 protocolos aún no vigentes.
- Validados con zod (`lib/tratados/tipos.ts`). Si un archivo no cumple, la sección dice «no disponible» (mismo patrón del snapshot de inversión). A los 180 días sin verificar aparece una franja de aviso.
- **Regla**: lo que la fuente no dice va `null`, nunca de memoria. La interfaz lo muestra como «sin dato en la fuente».

## Qué NO se muestra, a propósito
- **Tasas de retención de impuestos** (dividendos, intereses, regalías): no hay tabla oficial consolidada; están en el texto de cada convenio, que se enlaza. Si más adelante las cargas a mano desde los PDF del SII, el esquema ya tiene el lugar (`DobleTributacion`) pero hay que extender `tipos.ts`.
- **Arancel por producto**: depende del código arancelario; se enlaza al buscador oficial (`aranceles.subrei.cl`).
- **Decretos promulgatorios**: SUBREI no los enlaza; hay que buscarlos en LeyChile uno a uno.

## Cómo conecta con lo que ya existe
- **Inversión:** `PuenteLandingTratados` en la landing y en el simulador. No toca el simulador ni el snapshot.
- **Casos legales:** enlace en `/casos`, y la guía busca en la biblioteca (`buscarArticulos`) y muestra **solo** normas del tema. Para que aparezca algo, importa la Ley 20.848 desde `/admin/biblioteca` (idNorma `1078789`).
- **Nada nuevo** en la base de datos, migraciones, CSP ni variables de entorno. No hay rutas de API.

## Archivos
Nuevos: `data/tratados/*`, `lib/tratados/{tipos,datos,consulta,operaciones,contenido}.ts`, `components/tratados/{Piezas,PuenteLanding}.tsx`, `app/tratados.css`, las tres páginas de arriba y `tests/tratados.test.ts`.
Modificados (cambios mínimos, ver `parches.diff`): `app/layout.tsx` (importa el CSS), `app/sitemap.ts`, `app/(sitio)/inversion/page.tsx`, `app/(sitio)/inversion/simulador/page.tsx`, `app/(sitio)/casos/page.tsx`.

## Pruebas
`npx tsx --test tests/tratados.test.ts` (11 pruebas: contrato de datos, 66 economías, alias de países, herencia de bloques, toda cifra con fuente, ningún texto que recomiende).
Las 46 pruebas que fallan en `crm` y `nucleo` necesitan Postgres local y fallan igual sin estos cambios.

## Antes de publicar
- [ ] Que un abogado revise `lib/tratados/contenido.ts` (avisos y listas «qué revisar»). Cuida no parecer asesoría: ver CMF en `INVERSION.md`.
- [ ] Revisar los casos marcados «sin dato» y las fechas de firma que SUBREI no entrega.
- [ ] Reverificar los datos cada 6 meses (o cuando entre un acuerdo nuevo, p. ej. un TLC recién vigente).
- [ ] Actualizar `/privacidad`: estas páginas no recogen datos.
