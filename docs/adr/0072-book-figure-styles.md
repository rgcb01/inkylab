# ADR-0072: Estilos de libro para diagramas

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Los estilos de figura (ADR-0037) daban trazo, relleno y letra. Una
figura de estática o de termodinámica necesita además fuerzas (flecha
gruesa), cotas (flecha en los dos extremos) y el rayado de un material
cortado (el suelo, una pared).

## Decisión

1. **Estilo con puntas**: `FigureStyle.arrows` (`none`, `end`, `both`),
   solo para líneas y conectores. Un conector sin `arrowEnd` ya lleva
   punta (ADR-0011); `withStyle` lo respeta.
2. **Relleno rayado**: el relleno `hatch` («Rayado (material)», también
   en el Inspector). Es un patrón SVG de líneas a 45° por diagrama, que
   solo se agrega si alguna figura lo usa. Sale al exportar el diagrama
   (SVG, PNG) y por eso en Word y LaTeX; la cuadrícula del lienzo no.
   Esquema 42.
3. **Estilos de fábrica nuevos** en Diagrama › Organizar › Estilos:
   - Tinta: trazo normal, sin relleno.
   - Fuerza: trazo grueso, punta al final, etiqueta en negrita.
   - Cota: trazo fino, puntas en los dos extremos, letra chica en
     cursiva.
   - Material: rayado.

   «Auxiliar» (fino y punteado) ya cubría la línea de construcción. La
   muestra de Fuerza y Cota es una flecha con «F» o «L»; la de Material,
   el rayado.

## Consecuencias

- Verificado: `diagram-styles.spec.ts` (Fuerza, Cota, deshacer,
  Material, Tinta, rayado desde el Inspector, el patrón en el SVG
  exportado), `diagram-export.spec.ts` y la figura en Word (LibreOffice)
  y en el PDF de LaTeX.
- Corregido de paso: un documento con un diagrama cuyas formas tenían
  texto no abría («Cannot access … before initialization»). El primer
  dibujo leía `editingTextId` antes de declararla. Prueba en
  `project.spec.ts`, que fallaba antes del arreglo.
