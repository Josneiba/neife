# Biblioteca de leyes para Propiedades: qué falta y cómo completarlo

`biblioteca/base.json.gz` ya trae el Código Civil (arriendo, arts. 1915-2021), la Ley 21.442 de copropiedad y la Ley 20.609.
Con eso hay **21 citas verificadas** contra el texto real.

**No viene** la Ley 18.101 (arriendo de predios urbanos) ni la Ley 21.719 (datos personales): desde el entorno donde se
construyó esta entrega no hubo salida a leychile.cl, así que no se pudo descargar su texto oficial. No se escribieron
artículos de memoria. Esas referencias figuran en `data/propiedades/citas.json` como `pendiente_biblioteca` y en pantalla
dicen «Pendiente de la biblioteca».

## Para completarlo (una vez, en un equipo con internet)

```
npx tsx scripts/propiedades-biblioteca.ts empaquetar      # crea biblioteca/propiedades.json.gz
npx tsx scripts/propiedades-biblioteca.ts cargar          # lo sube a la base de datos
npx tsx scripts/propiedades-biblioteca.ts citas           # comprueba cada cita pendiente (muestra candidatos si falta el número)
npx tsx scripts/propiedades-biblioteca.ts citas --escribir
npx tsx scripts/propiedades-biblioteca.ts estado
```

Alternativa sin script: en el panel de administración, «Biblioteca» → importar de LeyChile con el número de norma 29526 (Ley 18.101).

Después de cargar, `npm test` falla a propósito en «las citas pendientes se resuelven…» hasta que corras `citas --escribir`, para que
nadie olvide pasar las citas a «verificada».

`DFL 2`, la Ley de Impuesto a la Renta y la Ley 17.235 figuran en `data/propiedades/leyes-propiedades.json` con `idNorma: null`:
falta pegar el número desde la dirección de LeyChile.
