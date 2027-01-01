# ADR-0103: Vectores en el espacio

## Estado

Aceptada (2027-01-01). Hecha.

## Contexto

Desde el capítulo 2 de estática (vectores fuerza en tres dimensiones)
los libros dibujan:
- ejes x, y, z;
- vectores con sus componentes punteadas;
- ángulos directores;
- vectores unitarios;
- fuerzas a lo largo de la diagonal de una caja;
- el producto cruz.

El dibujo solo tenía ejes en 2D.

## Decisión

1. **Biblioteca** `diagramLibraries/vectors3d.ts`, 6 figuras, solo
   dibujo.
2. **Una sola proyección**: la oblicua de los libros, con z hacia arriba,
   y a la derecha y x hacia el lector (abajo a la izquierda, acortado a
   (−0.62, 0.42) por unidad). Con la misma proyección, las figuras
   encajan entre sí y se pueden juntar en un mismo dibujo.
3. **Geometría proyectada de verdad**:
   - La componente vertical del vector baja de la punta P a su pie Q en
     el plano xy. De Q salen las paralelas a los ejes.
   - Los ángulos directores son arcos en el plano que forman el eje y el
     vector, proyectados (elipses). Un arco 2D entre las direcciones
     dibujadas daba la vuelta por el lado equivocado.
   - En la caja, las aristas de frente van continuas.
4. **Rótulos editables**: F; θₓ, θᵧ, θ_z; A, B; r, F, M = r × F. Los
   unitarios se escriben `$\mathbf{i}$`, en negrita, como en los libros.
5. **Al final de la galería Estática** (ADR-0099). El buscador también
   encuentra por disciplina: «Vectores en el espacio».

## Consecuencias

- La galería Estática pasa a 26 figuras; se compacta en «Más».
- Pruebas en `diagram-vectors3d.spec.ts`:
  - la galería;
  - los puntos de conexión;
  - componentes vertical, paralela a y y paralela a x;
  - cada arco de ángulo director sale de su eje;
  - i, j, k en negrita (`mathvariant="bold"`);
  - axe.

  Revisión visual.
- Pendiente: elegir otra proyección (isométrica, o y hacia el lector)
  por dibujo.
