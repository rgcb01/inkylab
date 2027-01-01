# ADR-0110: Química orgánica

## Estado

Aceptada (2027-01-01). Hecha.

## Contexto

Un libro de química orgánica (McMurry, Wade, Clayden) se lee por sus
figuras: fórmulas de esqueleto, anillos, estereoquímica con cuñas,
proyecciones de Fischer y de Newman, la silla del ciclohexano, flechas de
reacción y las flechas curvas de los mecanismos. Nada de eso existía.

## Decisión

1. **Biblioteca** `diagramLibraries/organic.ts`, 19 figuras, solo dibujo,
   con las convenciones de la ACS:
   - **anillos**:
     - benceno de Kekulé, con la segunda raya de cada doble enlace por
       dentro, a 0.18 del enlace y recortada 0.15 en cada punta;
     - benceno aromático, con su círculo;
     - ciclohexano y ciclopentano regulares, con el lado de 30 px;
     - naftaleno, con una estructura de Kekulé válida;
     - la **silla** del ciclohexano: no es a ojo. Es el anillo en 3D
       (carbonos alternados arriba y abajo) visto desde 25°, así los
       lados opuestos salen paralelos;
   - **cadena en zigzag** de seis carbonos, con enlaces a 120°;
   - **enlaces** doble, triple, en cuña (hacia el lector) y en cuña
     punteada (hacia atrás). Se giran a cualquier ángulo con «Ángulo (°)»
     o con la manija, y sus puntos giran con ellos;
   - **grupo carbonilo** (O, R, R′, a 120°);
   - **proyección de Fischer** (D-gliceraldehído de ejemplo);
   - **proyección de Newman** escalonada (los enlaces de atrás a 60° de
     los de adelante);
   - **flechas**:
     - de reacción, con reactivo arriba y condiciones abajo;
     - de equilibrio, con dos arpones;
     - retrosintética (⇒);
     - curva de par de electrones;
     - de anzuelo, para un electrón.
2. Cada átomo de un anillo o de una cadena es un punto de conexión, para
   colgarle un sustituyente o un enlace con una línea.
3. **Al final de la galería Térmica y fluidos**, junto a los procesos
   químicos (ADR-0109). La cinta no tiene ancho para otra galería
   (ADR-0099). El buscador encuentra por disciplina: «Química orgánica».

## Consecuencias

- La galería Térmica y fluidos pasa a 69 figuras. Se compacta en «Más»,
  pero ya es mucho: conviene ordenar su panel con encabezados por
  disciplina (siguiente tarea sugerida).
- Pruebas en `diagram-organic.spec.ts`:
  - la galería;
  - un punto de conexión por átomo;
  - el benceno regular, con las tres rayas por dentro, alternadas y más
    cortas;
  - el Kekulé del naftaleno: cada átomo en un solo doble enlace;
  - 120° en la cadena;
  - la silla con lados opuestos paralelos;
  - la Newman a 60°;
  - el carbonilo a 120°;
  - los arpones del equilibrio;
  - un enlace girado 30°, con sus puntos;
  - axe.

  Revisión visual.
- Pendiente:
  - dibujar moléculas enlace por enlace, como ChemDraw, con ángulos que
    se enganchan a 30°. Hoy se arman con estas piezas y líneas;
  - masa molar y fórmula desde el dibujo. Eso es cálculo: va después
    (ADR-0016).
