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
6. **Medir en lote al abrir**: los párrafos que no están en la caché se
   miden juntos (leer todo, meter todos los clones en un solo contenedor,
   medir, sacarlo), no alternando escribir y leer el DOM. El clon copia
   del párrafo los estilos que deciden dónde corta cada renglón (fuente,
   interlineado, espaciado, sangría, guiones, idioma).
7. **Un solo `Range`**: la búsqueda binaria de cada renglón creaba un
   `Range` por paso; cada `Range` vivo se actualiza con cada cambio del
   DOM hasta que lo recoge la basura, así que miles de ellos volvían lenta
   cualquier alta o baja de nodos (crear las 276 hojas costaba 1.7 s).
8. **Umbral de un cuadro**: se repagina en la pausa cuando medir tarda más
   de 16 ms (antes 40 ms; con la medición más rápida, un libro de 69
   páginas quedaba justo abajo y repaginaba con cada tecla).
9. **Reparto que se retoma**: corregir viudas y huérfanas repetía el
   reparto entero hasta 50 veces. Ahora el estado se guarda al empezar
   cada hoja y cada corrección retoma desde la hoja donde cae (lo anterior
   no cambia). Se verificó contra el reparto completo en cada llamada
   (502 repartos del libro de prueba y las suites de paginación: cero
   diferencias) antes de quitar la comparación.
10. **Una firma por párrafo y pasada**: la caché y la medición usaban cada
    una su `getComputedStyle`; los nodos de texto solo se recorren si
    hace falta convertir un renglón nuevo a posición.
11. **Costo recordado que baja de a poco**: la pasada de control (todo en
    caché) es barata aunque el ciclo entero no lo sea; tomar solo la
    última hacía que la tecla siguiente repaginara al momento (69 páginas:
    a veces 100 ms en vez de 26).

## Resultados (Chromium de Playwright, Linux, contenedor de desarrollo)

| Libro        | Páginas | Tecla al principio (mediana) | Antes              | Abrir  | Antes  |
| ------------ | ------- | ---------------------------- | ------------------ | ------ | ------ |
| 1 capítulo   | 23      | 52 ms                        | 9 985 ms           | 0.86 s | 1.08 s |
| 3 capítulos  | 69      | 28 ms                        | 19 836 ms          | 1.18 s | 1.75 s |
| 12 capítulos | 276     | 95 ms (p95 116)              | 8 423 ms (en cola) | 3.1 s  | 8.2 s  |

276 páginas: tecla en medio 101 ms, al final 86 ms; repaginar tras Enter
~1.8 s (en la pausa; 69 páginas: 0.5 s); montón de JS 35 MB (vacío
15.6 MB). Las cifras varían ±10 % entre corridas.

## Pendiente

- Tras un Enter en 276 páginas hay 7 pasadas de medición (~170 ms cada
  una) y no se estabiliza antes del tope de 6 (defecto anterior a esta
  ADR). El diagnóstico (alto predicho contra alto medido) apunta a tres
  sitios: el bloque que sigue a un párrafo partido entre hojas (queda
  ~230 px arriba o 48 px abajo de lo predicho: el resto del párrafo no
  reacomoda sus renglones como el clon), filas de tabla con encabezado
  repetido (±2 px) y algunas ecuaciones. Corregir eso quitaría la mayor
  parte del costo de repaginar.
- ~100 ms por tecla en 276 páginas: decoraciones de la paginación que
  ProseMirror recorre enteras, el conteo de palabras y efectos de Svelte.
- Medir en la máquina base de 4 GB (estos números son de una máquina de
  desarrollo).
