# ADR-0089: Revisar antes de publicar

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Antes de mandar un libro a imprenta, el editor revisa a mano lo que se ve
mal: referencias rotas («¿referencia?»), citas a referencias que no
existen («[?]»), figuras que el texto no cita, referencias sin cita,
cambios y comentarios olvidados. Word solo revisa accesibilidad.

## Decisión

1. **Revisar › Publicar › Revisar antes de publicar** abre un diálogo con
   lo encontrado, agrupado y ordenado de lo más grave a lo menos: cada
   grupo dice por qué importa y cada renglón tiene «Ir», que selecciona
   el lugar y cierra.
2. `publishCheck.ts` (función pura sobre el estado): referencias cruzadas
   rotas, citas rotas, figuras y tablas sin título (sin número), títulos
   vacíos, notas al pie vacías, referencias vacías, figuras y tablas
   numeradas que ninguna referencia cruzada cita, referencias sin cita,
   cambios marcados y comentarios abiertos. Usa la numeración
   (`numberingOf`), la bibliografía, el control de cambios y los
   comentarios que ya existían.
3. Sin problemas, lo dice.

## Consecuencias

- Prueba: `publish-check.spec.ts` (2, con axe).
- Pendiente: viudas y huérfanas que quedaron (requiere la paginación) y
  ecuaciones numeradas sin citar (muchos libros numeran todas).
