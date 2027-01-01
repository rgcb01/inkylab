# ADR-0097: Circuitos y electrónica completos

## Estado

Aceptada (2027-01-01). Hecha.

## Contexto

La biblioteca Eléctrica (ADR-0016) tenía 15 símbolos: los de un primer
curso de circuitos resistivos. A un libro de circuitos (Alexander–Sadiku,
Nilsson, Hayt) le faltaban piezas básicas:
- las fuentes dependientes (el rombo), que aparecen desde el capítulo 2;
- los transistores y el transformador;
- las compuertas de electrónica digital.

Pedido: «Dale uno por uno», tras proponer cuatro bibliotecas de dibujo.
Solo dibujo, como el resto (ADR-0016): el bloque Circuito (ADR-0014)
sigue siendo el que resuelve.

## Decisión

21 símbolos nuevos en `diagramLibraries/electrical.ts`, con trazo de
libro (ANSI/IEEE 315 y 91), en la galería antes de Nodo y Conductor:

- **Fuentes dependientes** de voltaje (rombo con + y −) y de corriente
  (rombo con flecha). Etiquetas `\mu v_x` y `\beta i_b`.
- **Dos terminales**:
  - potenciómetro (con cursor, tercera terminal arriba);
  - capacitor electrolítico (placa curva, + a la izquierda);
  - fusible, lámpara (círculo con X), LED (con dos flechas de luz);
  - diodo Zener, motor (círculo con M).
- **Transformador**: dos bobinas con núcleo y cuatro terminales.
- **Transistores**: NPN y PNP (la flecha del emisor sale o entra);
  MOSFET de enriquecimiento de canal N y P (canal partido, flecha del
  sustrato). Base o compuerta a la izquierda, colector o drenador
  arriba, emisor o fuente abajo.
- **Compuertas** de forma distintiva: AND, OR, NOT, NAND, NOR y XOR.
  Entradas a la izquierda (al 30 % y 70 %), salida a la derecha; la NOT
  tiene una entrada.
- **Flip-flop D**: D y reloj (triángulo) a la izquierda; Q y Q̄ a la
  derecha. Las letras van solo en el lienzo, no en la miniatura de la
  cinta (WCAG 2.5.3, como ADR-0016).

## Consecuencias

- Con 36 fichas, la galería Eléctrica se compacta en «Más: Eléctrica»
  casi siempre (ADR-0037); el buscador de figuras (ADR-0034) las
  encuentra por nombre.
- Pruebas en `diagram-electrical.spec.ts`:
  - la galería completa;
  - terminales de cada símbolo;
  - etiquetas μ y β;
  - un cable de la salida de una compuerta a la base de un transistor;
  - axe.

  `ribbon-compact-gallery.spec.ts` cuenta 36. Revisión visual.
