//! Engineering Notebook core crate.
//!
//! Único lugar donde vive la lógica científica/de negocio del producto
//! (ver docs/ARCHITECTURE.md y ADR-0001). Este crate arranca intencionalmente
//! mínimo en M01; el modelo de documento real se construye en M04.

/// Versión del esquema del formato de archivo nativo (ver ADR-0002).
///
/// Incrementar este valor exige una ruta de migración documentada en
/// `docs/FILE_FORMAT.md` y una prueba que abra un archivo de la versión
/// anterior.
pub const FILE_SCHEMA_VERSION: u32 = 52;

pub mod circuit;
pub mod contract;
pub mod dataset;
pub mod expression;
pub(crate) mod linalg;
pub mod math_latex;
pub mod plot;
pub mod sheet;
pub mod statics;
pub mod table_formula;
pub mod units;

/// Identidad estable de un bloque del documento (ver docs/DOCUMENT_MODEL.md).
///
/// Placeholder de M01: en M04 esto se vuelve el tipo real usado por el
/// modelo de documento estructurado, no solo un wrapper de `u64`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct BlockId(pub u64);

impl BlockId {
    pub fn new(raw: u64) -> Self {
        Self(raw)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn file_schema_version_is_28_since_tracked_formatting() {
        // 0 → 1 (M05): tamaño de página y márgenes. 1 → 2 (M05):
        // encabezados y pies. 2 → 3 (ADR-0008): orientación del documento y
        // páginas conceptuales con formato propio. 3 → 4 (ADR-0007):
        // cálculos con id estable y definiciones `nombre := expr`. 4 → 5
        // (ADR-0007/0008): capítulos (marcas en `content`) y visibilidad
        // `global` por bloque de cálculo. 5 → 6 (ADR-0007 §3): visibilidad
        // de tres niveles (`data-visibility`: private | public | global;
        // antes solo `data-global`) y la página (dentro del capítulo) como
        // alcance de una privada. 6 → 7 (M11, primera porción): bloque de
        // gráfica de función (`div[data-plot]`) — un archivo de un esquema
        // anterior simplemente no tiene ninguno; uno de este esquema abierto
        // por una app más vieja perdería sus gráficas al guardar (por eso
        // avisa `newerSchema`, no porque haya algo que migrar). Cada versión
        // anterior abre por migración en
        // `documentPayload.ts::migratePayloadFields` (docs/FILE_FORMAT.md),
        // probado en las pruebas e2e de persistencia.
        // 7 → 8: ecuaciones en bloque con evaluación optativa e id estable.
        // La ausencia de data-live conserva la ecuación como notación.
        // 8 → 9: marcas portables de formato de texto, sin alterar las anteriores.
        // 9 → 10: atributos de párrafo opcionales; ausencia = estilo heredado.
        // 10 → 11: imágenes raster embebidas en el HTML del documento.
        // 14 → 15: optional dataset metadata and per-cell column identity.
        // 15 → 16: optional linked plot references by dataset and column UUID.
        // 16 → 17 (ADR-0017): pies de figura y tabla (`data-caption`), ecuaciones
        // numeradas (`data-numbered`), id de tablas e imágenes y referencias
        // cruzadas (`span[data-xref]`). Sin pie ni número, nada cambia; una app
        // anterior perdería las referencias al guardar (avisa `newerSchema`).
        // 17 → 18 (ADR-0018): cajas de Ejemplo y Problemas
        // (`div[data-textbook-box]`); una app anterior las perdería al guardar.
        // 18 → 19 (ADR-0019): índices automáticos (`div[data-document-index]`).
        // 19 → 20 (ADR-0020): notas al pie (`sup[data-footnote-id]`),
        // bibliografía (`div[data-bibliography]`), citas (`span[data-cite]`)
        // y dos columnas (`div[data-columns]`); una app anterior las perdería.
        // 20 → 21 (ADR-0021): el texto de la nota al pie es contenido con
        // formato (`<span class="footnote-body">`), no `data-footnote-text`.
        // 21 → 22 (ADR-0022): notas al final del capítulo
        // (`div[data-chapter-notes]`), estilo de citas autor-año
        // (`data-citation-style`, `data-cite-narrative`) y principio del
        // libro en romanos (`headerFooter.frontMatterRoman`).
        // 22 → 23 (ADR-0023): entradas del índice alfabético
        // (`span[data-index-term]`), índice alfabético
        // (`data-document-index="terms"`), nomenclatura y glosario
        // (`div[data-term-list]` con `p[data-term-entry]`).
        // 23 → 24 (ADR-0024): portada (`div[data-title-page]`), apéndices
        // (`data-chapter-appendix`), respuestas de problemas
        // (`span[data-answer-id]`) y su bloque (`div[data-answer-list]`).
        // 24 → 25 (ADR-0026): cajas de Definición y Teorema
        // (`data-textbook-box="definition"` / `"theorem"`); una versión
        // anterior las abriría como Ejemplo.
        // 25 → 26 (ADR-0027): comentarios (`span[data-comment-id]` con
        // texto, autor, fecha y si está resuelto).
        // 26 → 27 (ADR-0031): control de cambios (`span.change-ins` /
        // `span.change-del` con `data-change-id`, autor y fecha); una
        // versión anterior mostraría lo eliminado como texto normal.
        // 27 → 28 (ADR-0032): cambios de formato (`span.change-fmt` con el
        // formato de antes en `data-change-before`).
        // 28 → 29 (ADR-0039): libro a doble cara en `headerFooter`
        // (`twoSided`, `gutter`, `chaptersOnRight`, `differentOddEven`,
        // `even`) y el campo `{capítulo}`; ausentes, una sola cara.
        // 29 → 30 (ADR-0040): figuras con el texto alrededor
        // (`data-ink-wrap` en la imagen y el diagrama); sin él, en línea.
        // 30 → 31 (ADR-0041): recorte de imagen (`data-ink-crop="t r b l"`
        // en el `img`); sin él, la imagen entera.
        // 31 → 32 (ADR-0042): cajas Nota, Advertencia, Objetivos y Resumen
        // (`data-textbook-box="note|warning|objectives|summary"`).
        // 32 → 33 (ADR-0043): `headerFooter.pageStart`, primer número de
        // la numeración; ausente, 1.
        // 33 → 34 (ADR-0044): notas al margen
        // (`span[data-margin-note-id]` con `.margin-note-body`).
        // 34 → 35 (ADR-0048): `hyphenation`, separación con guion;
        // ausente, no.
        // 35 → 36 (ADR-0045, ADR-0046): `data-difficulty` en los problemas
        // y el nodo de cantidad con unidad (`data-quantity-value`).
        // 36 → 37 (ADR-0050, ADR-0051): `watermark` y `lineNumbers` en la
        // raíz del archivo; ausentes, sin marca y sin números.
        // 37 → 38 (ADR-0054 a ADR-0057): `sectionNumbers` en la raíz,
        // ancho de columna y estilo de tabla, ecuaciones alineadas y
        // espacio de párrafo; ausentes, como antes.
        // 38 → 39 (ADR-0058, ADR-0060): `data-number-rows` en la ecuación
        // alineada y el grupo de subfiguras (`data-figure-group`);
        // ausentes, un número por ecuación y figuras sueltas.
        // 39 → 40 (ADR-0063, ADR-0065): `data-list-style` en la lista
        // numerada y `data-decimal-align` en la celda; ausentes, 1. › a. ›
        // i. y celdas a la izquierda.
        // 40 → 41 (ADR-0066, ADR-0067, ADR-0069): `data-xref-page` en la
        // referencia cruzada, el salto de columna (`data-column-break`) y
        // el cuadro de texto (`aside data-text-box`); ausentes, como antes.
        // 41 → 42 (ADR-0071, ADR-0072): un hipervínculo puede llevar
        // `#id` (un lugar del documento) y una figura de diagrama el
        // relleno `hatch` (rayado de material).
        // 42 → 43 (ADR-0074): `data-ink-wrap` admite `top` y `bottom`
        // (figura arriba o abajo de la página); un lector viejo los toma
        // como «en línea».
        // 43 → 44 (ADR-0080, ADR-0081): `data-bibtex` en la referencia
        // (`p[data-ref-id]`), la entrada del `.bib` de donde vino (ausente,
        // escrita a mano), y `data-ink-wrap="page"` (figura en página
        // aparte; un lector viejo la deja en línea).
        // 44 → 45 (ADR-0088): solución de un problema
        // (`div[data-problem-solution]` dentro del `li` de una caja de
        // Problemas); una versión anterior la perdería al guardar.
        // 45 → 46 (ADR-0091): cambio de bloque (`data-block-change`, JSON
        // con `kind`, `id`, `author`, `date` y `before`) en la ecuación en
        // bloque, la imagen, el diagrama, el circuito, el cuerpo libre, la
        // gráfica, el cálculo y el bloque de código; una versión anterior
        // perdería la marca al guardar.
        // 46 → 47 (ADR-0092): respuestas de un comentario
        // (`data-comment-replies`, JSON con `id`, `text`, `author` y
        // `date`); una versión anterior las perdería al guardar.
        // 47 → 48 (ADR-0096): fórmulas en tablas (`data-table-formula`,
        // con sus decimales, su último resultado, su diagnóstico y su
        // código de campo de Word); una versión anterior las perdería al
        // guardar.
        // 48 → 49 (ADR-0101): Índice de ejemplos
        // (`data-document-index="examples"`); una versión anterior lo
        // leería como Contenido.
        // 49 → 50 (ADR-0112): orden de un enlace de molécula (`"bond"`:
        // 1, 2 o 3 en una línea de `data-shapes`); una versión anterior
        // lo conserva pero lo dibuja como una línea sencilla.
        // 50 → 51 (ADR-0113): cuña de estereoquímica de un enlace
        // (`"stereo"`: "wedge" o "hash"); una versión anterior la dibuja
        // como un enlace sencillo.
        // 51 → 52 (ADR-0114): carga y par de un átomo (`"mark"` en un texto
        // suelto) y flecha de mecanismo (`"mech"` en una línea: sus
        // extremos siguen a enlaces y pares); una versión anterior los
        // muestra como texto y como una curva fija.
        assert_eq!(FILE_SCHEMA_VERSION, 52);
    }

    #[test]
    fn block_id_equality_is_value_based() {
        assert_eq!(BlockId::new(42), BlockId::new(42));
        assert_ne!(BlockId::new(1), BlockId::new(2));
    }
}
