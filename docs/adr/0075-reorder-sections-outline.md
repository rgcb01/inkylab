# ADR-0075: Reordenar secciones desde el Esquema

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Reorganizar un capítulo pedía cortar y pegar secciones enteras, con el
riesgo de dejar algo atrás. Word lo hace desde el panel de navegación
arrastrando los títulos.

## Decisión

1. **Sección**: un título de primer nivel y todo lo que sigue hasta el
   siguiente título de igual o mayor nivel, o hasta el inicio de un
   capítulo (`sectionMove.ts`). Las subsecciones viajan con ella.
2. **Arrastrar en el Esquema** (panel Navegación): cada título se
   arrastra; una línea arriba o abajo de otro título muestra dónde cae.
   Al soltar, la sección se mueve ahí en un paso de deshacer, con el
   cursor en su título. No cae dentro de sí misma.
3. **Teclado**: Alt+Mayús+↑/↓ con el cursor en un título (o en el
   Esquema) la cambia con su hermana de arriba o de abajo, sin cruzar
   la sección padre ni un capítulo. También en la paleta de comandos:
   «Subir sección» / «Bajar sección».
4. No cambia el archivo: solo el orden de los bloques. Los números de
   sección, figuras y referencias cruzadas se recalculan solos.

## Consecuencias

- Verificado: `section-move.spec.ts` (arrastrar una sección con sus
  subsecciones, deshacer; Alt+Mayús+↑ en la hoja y en el Esquema, que
  conserva el foco).
- Pendiente: mover capítulos enteros (hoy el capítulo es un límite).
