# ADR-0061: Encabezado y pie de la hoja horizontal

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

ADR-0053 dejó pendiente el encabezado y el pie de las hojas con formato
propio. En la hoja y en el PDF ya iban a la medida de cada papel. Al
revisar la exportación salieron dos fallas:

- **Word**: las secciones heredaban el encabezado y el pie de la
  primera, con el tabulador derecho a la medida de la hoja vertical. En
  la hoja horizontal el número quedaba a media página.
- **LaTeX**: `\newgeometry` vuelve al papel del preámbulo antes de medir.
  La hoja horizontal tenía el papel horizontal, pero el área de texto de
  una vertical (453 × 700 pt). El pie quedaba fuera del papel y no se
  veía.

## Decisión

1. **Word**: una sección cuyo ancho de texto cambia respecto a la anterior
   lleva su propio encabezado y pie, con los tabuladores a su medida.
   También la vuelta al formato del documento, porque en Word una sección
   hereda de la inmediata anterior. Lleva también la marca de agua y las
   páginas pares. La primera página distinta sigue siendo solo la del
   libro.
2. **LaTeX**: `\inkpageformat` llama a
   `\newgeometry{layoutwidth=…,layoutheight=…,…}`, así geometry mide
   sobre el papel de la hoja. Después fija `\paperwidth` y
   `\paperheight`, que `\newgeometry` había devuelto al preámbulo.

## Consecuencias

- Sin cambio de esquema: el contenido del encabezado es el del documento.
  Un encabezado con texto distinto para la hoja horizontal no se pidió y
  no se hace.
- Verificado:
  - Word: tabulador derecho de 9026, 13958 y 9026 twips en las tres
    secciones; en LibreOffice, «Hoja 2» a 80 pt del borde derecho de la
    hoja horizontal;
  - LaTeX compilado: área de 700 × 453 pt y «Hoja 2» en su lugar.
