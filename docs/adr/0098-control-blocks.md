# ADR-0098: Más bloques de control

## Estado

Aceptada (2027-01-01). Hecha.

## Contexto

La galería Control (ADR-0016) tenía bloque G(s), integrador, ganancia,
sumador con − abajo, bifurcación y señal. Un libro de control (Ogata,
Nise, Dorf) dibuja además:
- la función de transferencia escrita como fracción dentro del bloque;
- el controlador PID y los bloques con nombre (controlador, planta,
  sensor);
- las no linealidades (saturación, zona muerta);
- en control digital, el muestreador y el retenedor de orden cero.

Solo dibujo, como el resto (ADR-0016).

## Decisión

1. **12 piezas nuevas** en `diagramLibraries/control.ts`:
   - Bloques con la etiqueta adentro, editables con doble clic:
     - función de transferencia `$\dfrac{K}{s(s+a)}$`;
     - PID `$K_p+\dfrac{K_i}{s}+K_d s$`, más ancho;
     - controlador `G_c(s)`, planta `G_p(s)`, sensor `H(s)`;
     - derivador `s`, retardo `$e^{-sT}$`, retenedor `$\mathrm{ZOH}$`.
   - Saturación y zona muerta: la característica entrada-salida dibujada
     sobre ejes finos dentro del bloque.
   - Muestreador: el interruptor de control digital, con su periodo `T`.
   - Sumador (+ +), para realimentación positiva; el sumador de antes
     queda con −. El dibujo de los dos comparte una función.
   - Las miniaturas no escriben la etiqueta cuando el nombre del botón no
     la contiene (WCAG 2.5.3).
2. **`\dfrac` a tamaño completo** en las etiquetas (`diagramMath.ts`).
   MathLive convierte `\dfrac` en un `<mfrac>` sin estilo, que en una
   etiqueta sale chico. Se pasa a `\displaystyle\frac`, que sí llega como
   `displaystyle`. Solo cambia las etiquetas que usan `\dfrac`.

## Consecuencias

- Se dibuja un lazo de control completo como en el libro.
- Con 18 fichas, la galería Control se compacta en «Más: Control» si no
  cabe (ADR-0037).
- Pruebas en `diagram-dynamics-control.spec.ts`:
  - la galería;
  - la fracción (`mfrac` y `displaystyle`) dentro del bloque y del PID;
  - los subíndices;
  - el retardo con su signo menos;
  - terminales;
  - el sumador (+ +);
  - axe.

  Revisión visual.
