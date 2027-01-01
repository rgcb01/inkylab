# ADR-0100: Figuras de resistencia de materiales

## Estado

Aceptada (2027-01-01). Hecha.

## Contexto

Los libros de mecánica de materiales (Beer–Johnston, Hibbeler, Gere)
dibujan en cada capítulo:
- secciones transversales con su centroide y ejes centroidales;
- el elemento de esfuerzo plano;
- el círculo de Mohr;
- la viga deformada (la elástica), con su flecha.

El sistema de dibujo (ADR-0016) tenía la estática (vigas, apoyos,
cargas), pero nada de esto.

## Decisión

1. **Biblioteca** `diagramLibraries/materials.ts`, 8 figuras, solo
   dibujo:
   - **Secciones** rectangular, I, T, canal (C) y circular hueca. Cada
     una con sus ejes centroidales punteados y la marca ⊕ del centroide.
     El centroide cae donde de verdad cae en la figura (la T arriba de la
     mitad, la canal hacia el alma), con `centroidOf` sobre los
     rectángulos del perfil. Es geometría del trazo, como poner el ▽ en
     la superficie: no se muestra como resultado ni sustituye al cálculo,
     que sigue en el núcleo en Rust.
   - **Elemento de esfuerzos**: cuatro normales de tensión y cuatro
     cortantes en el sentido positivo de los libros. Etiquetas
     `σ_x, σ_y, τ_xy`, cada una en su lugar.
   - **Círculo de Mohr**: ejes σ y τ, el círculo y su centro C, y el
     diámetro XY. Etiquetas editables.
   - **Viga deformada**: el eje sin carga punteado, la elástica entre un
     apoyo articulado y uno de rodillo, y la cota de la flecha máxima
     `δ_max`.
2. **Al final de la galería Estática**, como en los libros, donde
   «Mecánica de materiales» sigue a «Estática». Es la regla de ADR-0099:
   la pestaña Diagrama no tiene ancho para otra galería. El buscador
   encuentra por disciplina («resistencia», «materials»).

## Consecuencias

- La galería Estática pasa de 12 a 20 figuras. Cuando no caben, se
  compacta en «Más» (ADR-0037), como las demás.
- Pruebas en `diagram-materials.spec.ts`:
  - la galería;
  - los puntos de conexión de cada figura;
  - el centroide de cada sección, comparado con el cálculo a mano
    (T: 0.372 del marco);
  - las etiquetas del elemento y las ocho flechas;
  - X y Y opuestos sobre el círculo de Mohr;
  - la elástica y su eje punteado;
  - axe.

  Revisión visual.
