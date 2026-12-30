# ADR-0074: Figura arriba o abajo de la página

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

En un libro las figuras grandes van arriba o abajo de la página, no a
media hoja cortando un párrafo (LaTeX `[t]`, `[b]`; Word: tabla o imagen
flotante anclada al margen). Hasta ahora una figura iba en línea, donde
estaba su ancla, o a un lado con el texto alrededor (ADR-0040).

## Decisión

1. **Dos opciones más en «Texto alrededor»** (Insertar › Imágenes, y el
   Inspector): «Arriba de la página» y «Abajo de la página», para
   imágenes y diagramas. En el archivo, `data-ink-wrap="top"` o
   `"bottom"` (esquema 43).
2. **Paginación** (`pagination.ts`): la figura sale del flujo. La
   página de su ancla le reserva lugar:
   - arriba: el principio del área de texto. Si la hoja ya tiene texto
     cuando llega la figura, se reparte otra vez con esa reserva (como
     «conservar con el siguiente»); la hoja asignada no cambia después,
     así no oscila;
   - abajo: el final del área de texto, arriba de las notas al pie. Si
     ya no cabe en esa hoja, va abajo de la siguiente.
   Varias en la misma hoja se apilan en el orden del documento, con
   5 mm de aire entre la figura y el texto.
3. **En la hoja** la figura es `position: absolute` en la posición que
   da la paginación (`--page-place-top`), a todo el ancho del texto.
   Al imprimir usa `--page-place-print-top`, la misma posición sobre las
   hojas sin separación.
4. **Mover**: la manija de ADR-0073 y Alt+Mayús+↑/↓ también la mueven
   (cambia el ancla y, con ella, la hoja).
5. **Word**: tabla flotante sin bordes, a todo el ancho del texto,
   anclada al margen (`w:vertAnchor="margin"`, `w:tblpYSpec="top"` o
   `"bottom"`, centrada). **LaTeX**: `\begin{figure}[t]` o `[b]`.

## Consecuencias

- Un lector anterior (esquema 42) no conoce `top`/`bottom` y deja la
  figura en línea: no se pierde nada.
- Verificado: `figure-place.spec.ts` (arriba de la hoja 1 y abajo de la
  hoja 2, sin encimarse con el texto, a todo el ancho; cambiar desde la
  cinta y deshacer; al imprimir, cada figura en su página y el PDF con
  las mismas hojas; Word `tblpPr`; LaTeX `[t]`/`[b]`), y
  `project.spec.ts` («esquema 43»). Revisión visual: hoja, PDF, Word en
  LibreOffice y LaTeX compilado.
- «En página aparte» (LaTeX `[p]`): hecho en ADR-0081. Pendiente: que la
  figura vaya a la hoja siguiente cuando su ancla queda al final de la hoja.
