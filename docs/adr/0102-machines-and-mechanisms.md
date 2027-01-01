# ADR-0102: Máquinas y mecanismos en el dibujo

## Estado

Aceptada (2027-01-01). Hecha.

## Contexto

La galería Dinámica tenía lo básico: masa, resorte, amortiguador, polea,
cuerda, plano inclinado, péndulo y flechas de movimiento. Los libros de
dinámica (Beer–Johnston, Hibbeler) y de diseño de máquinas (Norton,
Shigley) dibujan además mecanismos: biela-manivela, cuatro barras,
engranes, bandas, levas, discos que ruedan y bloques con fricción.

## Decisión

1. **Biblioteca** `diagramLibraries/mechanisms.ts`, 7 figuras, solo
   dibujo:
   - biela-manivela: O, A, B, corredera en su guía y ω de la manivela;
   - cuatro barras: O₂ y O₄ fijos, manivela, acoplador y balancín;
   - engranes: dos ruedas dentadas con sus círculos primitivos, ω₁, ω₂;
   - disco que rueda: piso, punto de contacto P, v y ω;
   - bloque con fricción: F aplicada y f en la cara de contacto, μₖ;
   - transmisión por banda: dos poleas y los tramos rectos;
   - leva excéntrica con seguidor de rodillo y su guía.
2. **Geometría de verdad, no a ojo**. Es trazo, no un resultado: nada se
   le calcula al lector, pero un mecanismo mal cerrado se nota en un
   libro.
   - La biela y la manivela tienen longitud fija, y la corredera está a
     la altura del eje.
   - B del cuatro barras es el cruce de los círculos del acoplador y del
     balancín.
   - La banda va por las tangentes exteriores (cos α = (r₁ − r₂)/d).
   - Los engranes están a r₁ + r₂, con el mismo paso de diente, y un
     diente de uno cae en un hueco del otro.
   - La altura del diente es proporcional al radio, para que se vea
     igual a cualquier tamaño.
3. **Al final de la galería Dinámica** (la regla de ADR-0099: la pestaña
   Diagrama no tiene ancho para otra galería). El buscador también
   encuentra por disciplina: «Máquinas y mecanismos».

## Consecuencias

- La galería Dinámica pasa de 12 a 19 figuras. Cuando no caben, se
  compacta en «Más».
- Pruebas en `diagram-mechanisms.spec.ts`:
  - la galería;
  - los puntos de conexión;
  - las longitudes de la biela-manivela y del cuatro barras;
  - los círculos primitivos de los engranes, tangentes;
  - la banda perpendicular a los radios en los puntos de tangencia;
  - el disco tocando el piso en P;
  - axe.

  Revisión visual, también de los engranes ampliados.
- Pendiente: el ángulo de la manivela se cambia girando o redibujando;
  no hay un control «θ» que mueva el mecanismo (sería un cálculo, y va
  después, ADR-0016).
