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
pub const FILE_SCHEMA_VERSION: u32 = 1;

pub mod expression;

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
    fn file_schema_version_is_1_since_page_format_m05() {
        // Subió de 0 a 1 en M05: los documentos ahora guardan tamaño de
        // página y márgenes (ver docs/FILE_FORMAT.md). Los archivos de la
        // versión 0 siguen abriendo bien vía migración en
        // `persistence.ts::openDocumentFromDisk` (rellenan valores por
        // defecto), probado en `app/tests/e2e/persistence.spec.ts`.
        assert_eq!(FILE_SCHEMA_VERSION, 1);
    }

    #[test]
    fn block_id_equality_is_value_based() {
        assert_eq!(BlockId::new(42), BlockId::new(42));
        assert_ne!(BlockId::new(1), BlockId::new(2));
    }
}
