# ADR-0028: Importar y exportar Word (`.docx`)

## Estado

Aceptada (2026-12-25). Hecha.

## Contexto

Un libro de ingeniería se escribe entre varios. Los coautores, editoriales
y profesores usan Word. Sin `.docx`, el texto quedaba encerrado en el
editor.

## Decisión

1. **Exportar (Archivo › Exportar a Word).** Lo arma la librería `docx`
   (MIT, en el equipo, sin red) recorriendo el documento, no su HTML.

   | En el editor | En Word |
   |---|---|
   | Títulos 1–3 | Estilos Título 1–3 |
   | Negrita, cursiva, subrayado, tachado, sub/superíndice, fuente, tamaño, color, resaltado | Su formato de Word |
   | Listas | Numeración de Word; cada lista numerada empieza en 1 |
   | Tablas | Tablas con su fila de encabezado y su pie numerado («Tabla 1.») |
   | Notas al pie | Notas al pie de Word |
   | Comentarios (ADR-0027) | Comentarios de Revisar: autor, fecha, resuelto |
   | Ecuaciones | Ecuaciones de Word (OMML) editables, con su número |
   | Imágenes | Imágenes (WebP se pasa a PNG) |
   | Diagramas, circuitos, cuerpos libres y gráficas | PNG nítido (tres veces su tamaño), como «Exportar imagen» |
   | Capítulos | Título 1 en hoja nueva, «Capítulo 3» y su título |
   | Cajas de Ejemplo, Problemas, Definición y Teorema | Tabla de una celda con fondo, filete y su encabezado numerado |
   | Referencias cruzadas y citas | Su texto vigente («Figura 2.1», «[3]») |
   | Índice, glosario, nomenclatura, respuestas, notas del capítulo, bibliografía | Su texto tal como se ve |
   | Página, márgenes y orientación | Los de la sección |
   | Encabezado y pie | Izquierda, centro y derecha con tabulaciones; `{página}` y `{páginas}` como campos de Word |
   | Primera página diferente | La de Word |

   - **Ecuaciones.** MathLive pasa el LaTeX a MathML (el mismo análisis
     que dibuja la fórmula) y `mathToDocx.ts` traduce cada elemento al de
     Word: fracción, raíz, sub/superíndice, suma, integral, paréntesis,
     acentos (ẋ, ẍ, x̂, x̄, x⃗). Las matrices van en línea.
   - **Fuentes.** Las de la app (STIX, Plex) casi nunca están donde se
     abre el archivo, así que van las que trae Office: Cambria, Calibri y
     Consolas.
   - **Avisos.** Lo que Word no tiene igual se dice en el aviso al
     exportar, no se calla. Ejemplos: una hoja con formato propio pasaba a
     ser un salto de página (ya no: es su sección, ADR-0053); las columnas quedan en una sola; una lista
     que empezaba en otro número empieza en 1.
2. **Importar (Archivo › Importar de Word).** Abre un documento nuevo. No
   cambia el que está abierto. Funciona en Inicio y en Archivo.
   - Mammoth (BSD-2) lee el `.docx` en el equipo: títulos, formato,
     listas, tablas, notas al pie y al final, e imágenes.
   - Las ecuaciones de Word, que Mammoth no lee, se sacan antes:
     - `fflate` abre el `.docx`;
     - `ommlToLatex.ts` pasa cada ecuación a LaTeX;
     - al final se vuelven ecuaciones del editor.
   - Una ecuación sola en su párrafo, con o sin «(n)», llega como ecuación
     en bloque (numerada si traía número). Dentro del texto, llega en
     línea.
   - Las imágenes que el editor no guarda (EMF, GIF, muy grandes) dejan su
     texto alternativo. El aviso dice cuántas.
3. **Seguridad del importador.** Un `.docx` es un archivo ajeno:
   - Mammoth no carga archivos externos que el documento enlace;
   - solo pasan enlaces `http(s)` y `mailto`;
   - el HTML se adapta dentro del documento inerte de una plantilla, así
     que no se carga nada ni corre nada;
   - después pasa por el esquema del editor, que deja fuera lo que no
     reconoce.
4. **Escritorio y navegador.**
   - En escritorio se usan los diálogos del sistema. Para leer el archivo
     elegido se agrega el permiso `fs:allow-read-file`.
   - En el navegador se usan una descarga y el selector de archivos.
5. **Carga perezosa.** `docx` (~285 kB) y Mammoth con `fflate` (~310 kB)
   se cargan al usarlos, no al abrir la app.
6. **Sin cambio de esquema.** El archivo nativo no cambia.

## Consecuencias

- `word.spec.ts` (8 pruebas):
  - exportar texto, listas, tabla, nota, comentario, imagen y página,
    revisando el XML de Word por dentro y leyéndolo también con Mammoth;
  - ecuaciones editables con su número y acento;
  - capítulo, caja, diagrama y número de página en el pie;
  - importar un `.docx` hecho por otra librería (con una ecuación en
    `oMathPara`, como la escribe Word);
  - ida y vuelta del documento y de sus ecuaciones;
  - un archivo roto que avisa.
- Inspección visual: el `.docx` exportado se abrió en LibreOffice
  (incluido LibreOffice Math): títulos, ecuaciones con fracciones, suma y
  acentos, la caja, la tabla, la figura numerada y la nota al pie.
- `@types/node` llega como dependencia de `docx`; `vite.config.js` ya no
  necesita su `@ts-expect-error`.
- Límites conocidos:
  - Al importar no se traen los estilos propios del documento (solo
    títulos y formato). Los comentarios sí (ADR-0029), y el control de
    cambios también (ADR-0031).
  - Los diagramas van como imagen: en Word no se editan como diagrama.
  - El encabezado de Word no distingue el principio en romanos.
  - No se probó con Microsoft Word en sí (no hay en este equipo). Se
    probó con LibreOffice y con dos lectores de `.docx` distintos.
