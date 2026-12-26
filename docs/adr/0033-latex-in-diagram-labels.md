# ADR-0033: Fórmulas LaTeX en las etiquetas de los diagramas

## Estado

Aceptada (2026-12-26). Hecha.

## Contexto

Las etiquetas de los diagramas tenían solo notación de libro (ADR-0016
§8): `F_1`, `x^2`, `\theta`, `\dot{Q}`. En un libro de termodinámica o
de circuitos hacen falta más cosas en el dibujo: fracciones
(`dE/dt`), raíces, sumatorias y subíndices de texto (`\dot{Q}_{\text{sal}}`).

## Decisión

1. **Entre `$…$`, LaTeX.** En la etiqueta de un símbolo, de una línea o
   de un conector, y en el texto de una caja, lo que va entre `$…$` es
   una fórmula. Lo de afuera sigue con la notación simple, así
   `F_1 y $\sum F_x=0$` mezcla las dos. No hace falta un comando nuevo
   ni otro campo: se escribe en el mismo campo Texto del Inspector, y la
   ayuda bajo el campo lo dice.
2. **El mismo análisis que las ecuaciones.** MathLive
   (`convertLatexToMathMl`, ya usado por el editor de ecuaciones) pasa el
   LaTeX a MathML y el navegador lo dibuja. No se dibuja un editor de
   ecuaciones en el lienzo.
3. **Seguro.** El texto es del usuario. El MathML se lee como XML y se
   copia elemento por elemento: solo elementos de MathML de una lista y
   solo atributos de presentación (`diagramMath.ts`). Nunca `innerHTML`,
   enlaces ni scripts. Se quitan:
   - la anotación con el LaTeX original;
   - los operadores invisibles (U+2061–2064), que dejaban un `<mo>` vacío
     que ocupaba espacio («d E» en vez de «dE»).
4. **Cursiva escrita, no inferida.** Una variable de una letra se
   escribe con su letra cursiva matemática de Unicode (𝐸, 𝑡, ℎ, 𝛼), lo
   mismo que haría el navegador. Así la imagen exportada, que no tiene
   esa regla de MathML, se ve igual. Las mayúsculas griegas van
   derechas, como en un libro.
5. **Tipografía STIX Two Math** (`@fontsource/stix-two-math`, OFL 1.1),
   la pareja de STIX Two Text del documento. Se descarga del paquete de
   la app, sin red, y solo cuando hay una fórmula.
6. **Exportar.** El SVG exportado no lleva MathML: cada pedazo de la
   fórmula sale como `<text>` en su lugar, igual que el resto del texto
   (ADR-0016 §Exportar como imagen). La raya de las fracciones y el
   signo de las raíces, que el navegador dibuja sin texto, salen como
   trazos. Word y LaTeX reciben el diagrama como PNG, así que heredan
   esto.
7. **Fuentes incrustadas en el PNG.** Un SVG que se dibuja como imagen
   no ve las fuentes de la página: las etiquetas salían con la letra del
   sistema. Ahora `svgToPng` incrusta, como `@font-face` en base64, las
   tipografías que el dibujo nombra (STIX Two Text, STIX Two Math e
   IBM Plex Sans; `exportFonts.ts`). Los archivos se leen del paquete de
   la app. Esto mejora también los diagramas sin fórmulas que van a Word
   y a LaTeX. El SVG que se baja a disco sigue nombrando las fuentes sin
   incrustarlas, como antes.

Arreglado de paso: la etiqueta era una caja flexible y cada pedazo
(texto, `<sub>`, fórmula) quedaba como elemento aparte. Se perdían los
espacios de las orillas («F₁y» en vez de «F₁ y») y el subíndice no
bajaba. Ahora todo va dentro de un solo `<span>`.

## Consecuencias

- No cambia el formato de archivo: la etiqueta sigue siendo el mismo
  texto. Una versión anterior de la app muestra el `$…$` literal.
- Un `$` suelto, como en «costo $5», queda como texto. Dos `$` en la
  misma etiqueta encierran una fórmula, y no hay forma de escribir un `$`
  literal entre otros dos.
- No hay Rust: es dibujo de texto, no lógica científica.

## Límites

- La fórmula no se edita con el editor visual de ecuaciones: se escribe
  como LaTeX en el campo Texto.
- La raya de la fracción y el signo de la raíz exportados son trazos
  aproximados al dibujo del navegador. Las raíces muy altas y las
  matrices (`mtable`) salen sin sus delimitadores estirados.
- La fórmula no participa del cálculo; es solo dibujo.

## Pruebas

`tests/e2e/diagram-math.spec.ts` (3 pruebas):

- la fórmula se dibuja con fracción y raíz, en cursiva matemática, sin
  la anotación ni operadores vacíos, y en STIX Two Math;
- la notación simple al lado conserva el espacio y el subíndice baja.
  Esta prueba falla sin el arreglo del `<span>`;
- la caja de texto acepta fórmulas; axe pasa sin violaciones;
- el SVG exportado tiene la fórmula como `<text>` más la raya y el signo
  de raíz, sin MathML;
- el PNG lleva las `@font-face` incrustadas.

Inspección visual de la hoja y del PNG exportado: «Turbina Ẇₜ»,
dE/dt = √(2gh), Q̇_sal y «F₁ y ∑Fₓ = 0» se ven iguales en las dos.
