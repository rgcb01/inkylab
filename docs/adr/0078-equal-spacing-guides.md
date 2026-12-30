# ADR-0078: Espaciado igual al arrastrar formas

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Las guías de alineación (ADR-0016) ya alinean bordes y centros al
arrastrar. Faltaba lo otro que hace draw.io: repartir formas con el mismo
espacio entre ellas, que en un diagrama de bloques o un esquema de planta
es lo que más se hace a mano.

## Decisión

1. **Espaciado igual** (`diagramGuides.ts`, `spaceEvenly` y `equalGaps`,
   funciones puras): al arrastrar una forma o una selección, si el hueco
   con su vecina queda a menos de 6 unidades de otro hueco de la misma
   fila (o columna), se iguala; también si queda casi centrada entre dos
   vecinas. En cada eje gana el corrimiento más chico entre alinear y
   espaciar; sin ninguno, la grilla, como antes.
2. **Se ve**: mientras se arrastra, una cota con topes en cada hueco
   igual, debajo de la fila (a la derecha de la columna), para no
   confundirse con un conector. Desaparece al soltar; no se guarda.
3. **Alt al arrastrar** mueve libre: sin guías, sin espaciado, sin
   grilla y sin enganche a puntos de conexión.
4. No cambia el archivo.

## Consecuencias

- Verificado: `diagram-spacing.spec.ts` (iguala el hueco de 64 a 60 y
  muestra las dos cotas; se centra entre dos con huecos de 50; Alt mueve
  libre) y `diagram-guides.spec.ts` sigue pasando. Revisión visual.
- Pendiente: espaciado igual también al cambiar el tamaño de una forma.
