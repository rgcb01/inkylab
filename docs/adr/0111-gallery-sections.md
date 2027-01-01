# ADR-0111: Encabezados por disciplina en el panel «Más»

## Estado

Aceptada (2027-01-01). Hecha.

## Contexto

La pestaña Diagrama no tiene ancho para una galería más (ADR-0099), así
que cada biblioteca nueva se agregó al final de la galería más cercana.
Térmica y fluidos llegó a 69 fichas (termodinámica, fluidos, calor,
procesos químicos y química orgánica), y Estática a 34. En el panel «Más»
eran una sola cuadrícula sin nombres: había que buscar, no se podía
hojear.

## Decisión

1. Cada ficha de galería puede llevar una **sección**
   (`RibbonGalleryItem.section`). En las galerías de símbolos la sección
   es la disciplina, tomada del prefijo del id del símbolo
   (`organic.benzene` → «Química orgánica»), con los mismos nombres que
   usa el buscador (`diagram.disciplines`). Las gráficas de
   termodinámica (`graphs.*`) van con la termodinámica. Lo propio de la
   galería, sin disciplina aparte (`dynamics.*`), lleva el nombre de la
   galería.
2. Si una galería tiene más de una sección, su panel «Más» las muestra
   una bajo otra:
   - cada una con su nombre arriba y una raya fina entre secciones;
   - en el orden de la galería;
   - con ocho fichas por fila, en lugar de seis, para que el panel sea
     menos alto;
   - si aun así no cabe, se desplaza dentro de la ventana.
3. Cada sección es un grupo con nombre (`role="group"`, `aria-label`).
   El título visible se oculta al lector de pantalla, para no leerlo dos
   veces. El teclado no cambia: el foco entra en la primera ficha y
   Escape cierra y vuelve a «Más».
4. La cinta misma no cambia: las primeras fichas y «Más». No hay galería
   nueva.

## Consecuencias

- Térmica y fluidos muestra cinco secciones; Estática, cuatro; Dinámica,
  tres; Eléctrica y Control, dos. La fila de la cinta y el buscador
  siguen iguales.
- Pruebas en `ribbon-gallery-sections.spec.ts`:
  - las secciones en orden, con todas sus fichas;
  - una ficha encontrada por su grupo;
  - el panel cabe en la ventana;
  - teclado, clic y axe.

  Revisión visual a 1366 × 900.
- El archivo no cambia.
