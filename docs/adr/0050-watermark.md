# ADR-0050: Marca de agua

## Estado

Aceptada (2026-12-29). Hecha.

## Contexto

Los borradores de un libro o de un reporte técnico llevan «BORRADOR» o
«CONFIDENCIAL» de fondo, como Word en Diseño › Marca de agua.

## Decisión

1. **Campo del documento** `watermark` (texto, hasta 40 caracteres; vacío
   es sin marca). Va en la raíz del archivo. **Esquema 37.**
2. **Disposición › Configurar página › Marca de agua**:
   - opciones: Sin marca de agua, BORRADOR, CONFIDENCIAL y MUESTRA, en el
     idioma de la aplicación;
   - «Personalizada…» lleva al campo «Marca de agua» del Inspector
     (sección Página).
3. **En la hoja**:
   - texto grande y claro (11 % de la tinta) en la diagonal, de abajo a
     la izquierda hacia arriba a la derecha;
   - detrás del texto, en todas las hojas menos las que se dejan en blanco
     antes de un capítulo;
   - el tamaño se ajusta a la diagonal de la hoja (`watermarkGeometry`);
   - sale al imprimir, porque es parte de la hoja.
4. **Exportar**:
   - **Word**: `TextWatermark` de `docx/watermarks`, que es la marca de
     agua propia de Word (WordArt en el encabezado, semitransparente). Se
     pone en cada clase de encabezado (normal, par, primera página), así
     que Word la reconoce y la puede quitar desde su menú.
   - **LaTeX**: gancho del núcleo `shipout/background` (LaTeX 2020 o
     posterior), con `\rotatebox` y `\resizebox`, sin paquetes nuevos.

## Consecuencias

- Verificado:
  - `watermark.spec.ts`: está en cada hoja, gira en la diagonal, queda
    dentro de la hoja, se escribe una propia y se quita;
  - Word (XML) y LaTeX (compilado);
  - esquema 37;
  - captura.
- Pendiente: marca de agua con imagen (logotipo); elegir color y ángulo.
