# ADR-0087: Rendimiento con un libro grande

## Estado

Aceptada (2026-12-30). Hecha la medición y los primeros arreglos; quedan
pendientes abajo.

## Contexto

El presupuesto (PERFORMANCE_BUDGET.md) pedía documentos de estrés, pero
nunca se había medido un libro completo. Un banco nuevo lo midió y
encontró que escribir al principio de un libro era inutilizable: con 23
páginas cada tecla tardaba ~10 s en verse; con 276, más de 8 s.

## Banco

`tests/perf/large-book.spec.ts` con `playwright.perf.config.ts` (fuera de
la suite): `BOOK_CHAPTERS=12 npx playwright test -c playwright.perf.config.ts`.
El libro (`largeBook.ts`, determinista) tiene por capítulo 6 secciones de
20 párrafos de ~90 palabras, ecuaciones numeradas, tablas, diagramas,
notas al pie, referencias cruzadas, citas y 12 problemas con respuesta.
Mide abrir (pegar hasta que la paginación se asienta), memoria del montón
de JS, latencia de cada tecla (del `beforeinput` al cuadro pintado) al
principio, en medio y al final, y repaginar tras Enter. Escribe
`test-results/perf-N.json`.

## Causas y arreglos (perfil de CPU de Chromium)

1. **Cada pasada de paginación medía todos los párrafos** con un clon que
   entraba y salía del DOM: cada alta y baja invalidaba el layout y la
   siguiente medición recalculaba el documento entero (crece con el
   cuadrado del tamaño). Ahora los renglones se guardan por nodo de
   ProseMirror (inmutable: un párrafo sin cambios es el mismo objeto) con
   la firma de ancho, escala y tipografía; solo se mide el párrafo
   editado. La posición de cada renglón se guarda relativa al párrafo
   (`posAtDOM` suma todo lo anterior).
2. **El libro se serializaba a HTML con cada tecla** (`getHTML` en
   `onTransaction`, ~180 ms en 276 páginas). Ahora se pide al guardar
   (`currentContent`, `registerContentReader`).
3. **Repaginar en segundo plano**: si medir tarda más de 40 ms, mientras
   se escribe se espera una pausa de 400 ms; los cortes anteriores se
   quedan. En documentos cortos es inmediato, como antes.
4. **Alto de notas al pie** guardado entre pasadas (antes se medía cada
   nota en cada pasada).
5. **Ortografía**: cada palabra nueva que llegaba del revisor rehacía las
   marcas de todo el libro; ahora solo los bloques que la contienen.

## Resultados (Chromium de Playwright, Linux, contenedor de desarrollo)

| Libro        | Páginas | Tecla al principio (mediana) | Antes              |
| ------------ | ------- | ---------------------------- | ------------------ |
| 1 capítulo   | 23      | —                            | 9 985 ms           |
| 3 capítulos  | 69      | 33 ms                        | 19 836 ms          |
| 12 capítulos | 276     | 109 ms (p95 139)             | 8 423 ms (en cola) |

276 páginas: tecla en medio 100 ms, al final 86 ms; abrir ~8–10 s;
repaginar tras Enter ~1.9 s (en la pausa); montón de JS 35 MB (vacío
15.5 MB).

## Pendiente

- Abrir un libro de 276 páginas tarda 8–10 s: la primera paginación mide
  todo (sin caché todavía).
- `computePageLayout` repite el reparto hasta 50 veces (una por viuda o
  huérfana corregida): ~50 pasadas sobre 9 000 renglones. Hacerlo
  reanudable desde la corrección quitaría la mayor parte del costo de
  repaginar.
- ~100 ms por tecla en 276 páginas: decoraciones de la paginación que
  ProseMirror recorre enteras, el conteo de palabras y efectos de Svelte.
- Medir en la máquina base de 4 GB (estos números son de una máquina de
  desarrollo).
