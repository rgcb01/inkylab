# ADR-0083: Igualar tamaño al redimensionar formas

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Las guías (ADR-0016) y el espaciado igual (ADR-0078) actuaban solo al
mover. Al cambiar el tamaño solo había grilla (y la esquina de otra forma
para las esquinas): dos cajas del mismo ancho se hacían a ojo.

## Decisión

1. Al arrastrar una manija, el borde que se mueve se pega, a menos de 6
   unidades, a donde la forma mida lo mismo que otra (ancho o alto), o a
   un borde o centro de otra (`snapEdge` en `diagramGuides.ts`). Gana lo
   más cercano; sin nada cerca, la grilla, como antes.
2. Mientras se arrastra: la línea de alineación, y una cota sobre (o a la
   izquierda de) cada forma que mide lo mismo (`equalSizes`).
3. Alt: tamaño libre. Una forma girada: solo grilla.
4. No cambia el archivo.

## Consecuencias

- Verificado: `diagram-spacing.spec.ts` (de 60 a 97 → 100 como las otras,
  con tres cotas; el alto también; el borde se alinea con el de otra;
  Alt libre) y `diagram.spec.ts` sigue pasando. Revisión visual.
