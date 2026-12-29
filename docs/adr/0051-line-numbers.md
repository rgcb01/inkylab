# ADR-0051: Números de renglón

## Estado

Aceptada (2026-12-29). Hecha.

## Contexto

Para revisar un texto («renglón 23 de la página 4») hacen falta números
de renglón en el margen, como en Word (Disposición › Números de línea) o
con lineno en LaTeX.

## Decisión

1. **Campo del documento** `lineNumbers`: `none`, `page` (desde 1 en cada
   hoja) o `continuous` (seguidos en todo el documento). **Esquema 37.**
2. **Disposición › Configurar página › Números de renglón**: Ninguno,
   Reiniciar en cada página o Continuos. También está en el Inspector,
   sección Página.
3. **Qué se numera** (`placeLineNumbers`, en `pagination.ts`):
   - los renglones reales de párrafos, títulos y código;
   - no se numeran tablas, portada, pies de figura, notas, encabezados ni
     pies de página;
   - un párrafo vacío cuenta como un renglón, como en Word.
4. **Cómo se miden**:
   - en cada medición de la paginación, con los rectángulos de los nodos
     de texto agrupados por altura: dos rectángulos que se enciman en
     vertical son el mismo renglón;
   - los espaciadores de la paginación no cuentan;
   - el número queda a 4 mm del texto, en el margen izquierdo.
5. **Exportar**:
   - **Word**: `w:lnNumType`, que reinicia en cada página o es continuo,
     a 4 mm del texto;
   - **LaTeX**: `lineno` (`pagewise` o continuo).

## Consecuencias

- Solo se mide con los números puestos; sin ellos, la paginación no
  cambia.
- Word numera también los renglones de las tablas según su propia regla.
  No se fuerza el mismo resultado.
- Verificado:
  - `watermark.spec.ts`: reinicio por hoja, continuos, a la altura de su
    renglón y a la izquierda del texto, quitar, axe;
  - Word (XML) y LaTeX (compilado);
  - esquema 37.
- Pendiente: numerar cada 5 renglones; saltar un párrafo («sin números»).
