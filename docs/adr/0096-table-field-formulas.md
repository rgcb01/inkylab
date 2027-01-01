# ADR-0096: Fórmulas en tablas, como el campo `=` de Word

## Estado

Aceptada (2027-01-01). Hecha.

## Contexto

Word permite poner en una celda una fórmula como `=SUM(ABOVE)`, un campo
que muestra su resultado y se actualiza. Un libro de ingeniería la usa
en tablas de datos: totales, promedios, productos fila por fila.

El producto ya tenía **bloques de cálculo** dentro de celdas
(`table-formulas.spec.ts`). Trabajan con variables con nombre y unidades
(`V := R * 2`). Eso es otra cosa: no mira la posición en la tabla.

Lo que falta es la fórmula posicional de Word:
- celdas por dirección (`A2`, `B2:B5`) o por sentido (`ARRIBA`);
- que salga a Word como un campo que Word sabe actualizar.

Los cálculos científicos van solo en Rust (ADR-0001). Eso incluye leer
los números de las celdas, evaluar y redondear.

## Decisión

1. **Núcleo** (`crates/engineering-core/src/table_formula.rs`):
   - Recibe la tabla como cuadrícula. Cada casilla lleva la clave de su
     celda, para que una combinada cuente una sola vez. Lleva también su
     texto, o el índice de la fórmula que es su único contenido.
   - Devuelve, por fórmula: el valor o un error localizado, el texto a
     mostrar y el código de campo de Word.
   - **Funciones**, en español o en inglés: SUMA/SUM, PROMEDIO/AVERAGE,
     MIN, MAX, CONTAR/COUNT, PRODUCTO/PRODUCT, REDONDEAR/ROUND, ABS,
     ENTERO/INT, RESIDUO/MOD, SIGNO/SIGN.
   - **Celdas**: por dirección (`A1`, `B2:C5`), o por sentido (ARRIBA,
     IZQUIERDA, ABAJO, DERECHA). Un sentido llega hasta la primera celda
     vacía o con texto, como en Word.
   - **Separadores** de argumentos: `,` o `;`.
   - **Números**: punto o coma decimal.
   - **Detecta ciclos**: una fórmula que depende de sí misma da error.
   - **Resultado**:
     - automático: hasta 15 cifras significativas;
     - o con decimales fijos, de 0 a 10, redondeando la mitad hacia
       afuera.
   - **Código de Word**: siempre en inglés, con el formato
     `\# "0.00"` si tiene decimales fijos.
   - **Límites**: 500 caracteres y 64 niveles de anidación.
   - Comando de Tauri: `evaluate_table_formulas(tables, locale)`.
2. **Documento** (`tableFormula.ts`): un nodo en línea, atómico.
   - Guarda la fórmula, los decimales y, como el resultado en caché de
     un campo de Word, el último resultado, su diagnóstico y su código
     de Word.
   - Muestra el resultado; con error, «¡Error!» con el motivo en la
     descripción accesible y en el Inspector.
   - Esquema 48 (FILE_FORMAT).
3. **Actualización**: en la app de escritorio, 250 ms después de cada
   cambio del documento se mandan al núcleo las tablas que tienen
   fórmulas.
   - Los resultados se escriben atributo por atributo, así la fórmula
     seleccionada lo sigue estando.
   - Se escriben sin paso de deshacer y sin control de cambios.
   - Si el documento cambió mientras tanto, se descarta la respuesta.
   - En el navegador no hay núcleo: se ve el último resultado guardado,
     y el Inspector lo dice.
4. **Interfaz**:
   - Herramientas de tabla › Datos › Fórmula inserta `=SUMA(ARRIBA)`, o
     `=SUMA(IZQUIERDA)` en la primera fila, como Word.
   - El Inspector abre con la fórmula seleccionada para cambiarla. Tiene
     Fórmula, Decimales, Resultado (o el motivo del error) y una ayuda
     con la sintaxis.
5. **Exportar**:
   - Word: campo `fldSimple` con el código y el último resultado; F9 lo
     actualiza en Word.
   - LaTeX, HTML y ePub: el resultado como texto.

## Consecuencias

- Las tablas de datos del libro se calculan solas y siguen vivas en Word.
- Sin la app de escritorio no se recalcula (no hay WASM todavía). Se
  sigue viendo, imprimiendo y exportando el último resultado.
- No se importan fórmulas de Word: mammoth entrega solo el resultado.
- Las fórmulas no entienden unidades. Para eso están los bloques de
  cálculo.

## Pruebas

- `table_formula.rs`: 12 pruebas, entre ellas:
  - sentidos que se detienen en el texto;
  - rangos y celdas combinadas;
  - ciclos;
  - redondeo;
  - errores en los dos idiomas;
  - código de Word.
- `lib.rs` de Tauri: el comando devuelve resultado, error localizado y
  código.
- `table-field-formula.spec.ts`, con el núcleo simulado:
  - qué cuadrícula se manda y cómo se muestra lo que vuelve;
  - Inspector (decimales, error);
  - recálculo al editar una celda;
  - axe;
  - deshacer en un paso;
  - último resultado sin el núcleo;
  - campo `fldSimple` en el `.docx`.
