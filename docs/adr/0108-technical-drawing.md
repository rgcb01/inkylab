# ADR-0108: Dibujo técnico

## Estado

Aceptada (2027-01-01). Hecha.

## Contexto

Los libros de dibujo y de diseño de máquinas (Jensen, Shigley) usan:
- vistas ortogonales;
- cortes rayados;
- cotas con tolerancia;
- los símbolos de acabado y de soldadura.

El dibujo no tenía la línea de centro (raya y punto, ISO 128): sin ella
no se puede dibujar un eje ni el centro de un agujero como se debe.

## Decisión

1. **Estilo de trazo nuevo, `center`**: raya y punto, fino (ISO 128).
   - En el lienzo: la clase `diagram-sym-center`.
   - Al exportar: `stroke-dasharray: 12 3 2 3`.

   Con los que ya había, quedan las líneas del dibujo técnico: visible
   (`ink`), oculta (`dash`), de centro (`center`) y fina, para cotas y
   rayado (`hatch`).
2. **Rayado de corte compartido**: `hatch45` en `primitives.ts`, de una
   sola familia de rayas, así dos rectángulos juntos se ven como un
   solo corte. La pared compuesta de calor (ADR-0107) también lo usa.
3. **Biblioteca** `diagramLibraries/techdraw.ts`, 9 figuras:
   - **vistas ortogonales** en tercer ángulo (ASME Y14.3) de una escuadra
     con un agujero pasado. Se corresponden de verdad: la frontal y la
     superior tienen el mismo ancho; la frontal y la lateral, la misma
     altura; la superior y la lateral, la misma profundidad. El agujero se
     ve a trazos donde está oculto, y su eje en las tres vistas. Se
     estiran sin desalinearse.
   - **corte A–A** de un bloque con agujero con caja: el material rayado
     a 45° y el hueco libre;
   - **plano de corte** con sus flechas y letras;
   - **cota con tolerancia**: líneas de referencia, flechas y «50 ± 0.1»;
   - **cota de diámetro**, con los ejes y «⌀30 H7» en el quiebre;
   - **línea de centro** suelta y **círculo con ejes**;
   - **acabado superficial** (ISO 1302): patas a 60°, la raya de
     arranque de viruta y el valor Ra;
   - **soldadura de filete** (AWS A2.4): línea de referencia, flecha,
     filete del lado de la flecha con la pata vertical a la izquierda, y
     la cola para la nota.
4. **`\pm`** en los rótulos: 50 ± 0.1.
5. **Al final de la galería Dinámica**, junto a máquinas y mecanismos
   (ADR-0099, ADR-0102). El buscador también encuentra por disciplina:
   «Dibujo técnico».

## Consecuencias

- La galería Dinámica pasa a 30 figuras; se compacta en «Más».
- Pruebas en `diagram-techdraw.spec.ts`:
  - la galería;
  - la correspondencia entre vistas, en unidades de la pieza;
  - cuatro aristas ocultas y cuatro ejes;
  - la raya y punto en el lienzo y en el SVG exportado;
  - el rayado a 45° dentro de la pieza y fuera del agujero;
  - las patas del acabado a 60°;
  - el filete bajo la línea, con la pata vertical a la izquierda;
  - la cota editable, con un punto de conexión en cada borde;
  - axe.

  Revisión visual.
- Pendiente:
  - el estilo de raya y punto en las líneas que dibuja el usuario (hoy
    solo en las figuras);
  - primer ángulo (ISO E), a elegir en el Inspector.
