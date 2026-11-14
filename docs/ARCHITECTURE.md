# Arquitectura técnica

Ver decisiones formales en [docs/adr/](adr/). Este documento es la vista
consolidada y se actualiza cuando un ADR la cambia.

## Vista general

```
                 ┌───────────────────────────┐
                 │        Frontend            │
                 │  Svelte + TypeScript + Vite │
                 │  (UI, ribbon, paneles,      │
                 │   render de documento)      │
                 └──────────────┬──────────────┘
                                │ bindings (Tauri IPC / wasm-bindgen)
                 ┌──────────────┴──────────────┐
                 │     Engineering Core (Rust)  │
                 │  document-model · expr-engine│
                 │  units · numeric · diagrams  │
                 │  persistence · diagnostics   │
                 └───┬───────────┬───────────┬──┘
                     │           │           │
               ┌─────┴───┐ ┌─────┴───┐ ┌─────┴────┐
               │ Tauri   │ │  WASM   │ │   CLI    │
               │ (desk.) │ │ (web)   │ │(headless)│
               └─────────┘ └─────────┘ └──────────┘
```

Un único modelo científico autoritativo. La lógica de negocio/científica vive
exclusivamente en los crates de Rust; el frontend consume esa lógica, nunca la
reimplementa.

## Frontend

- Svelte + TypeScript estricto, Vite como build tool.
- Tokens de diseño en CSS (ver [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)) y
  primitivas de UI reutilizables.
- Editor de documento: ProseMirror o una integración adecuada de Tiptap
  (open-source), evaluado en M04 antes de comprometerse.
- Matemáticas: entrada visual con MathLive (si es compatible) y renderizado
  estático con KaTeX o equivalente.
- Diagramas técnicos: SVG y Canvas, sistema de coordenadas de mundo propio
  (ver [DOCUMENT_MODEL.md](DOCUMENT_MODEL.md)).
- Operaciones costosas del lado del navegador: Web Workers.
- No cargar librerías pesadas hasta que la funcionalidad correspondiente se
  necesite.

## Engineering Core (Rust)

Workspace de Cargo. Crates por responsabilidad, creados a medida que la
implementación los requiere — no se crean crates vacíos de antemano solo para
simular una arquitectura enterprise. Responsabilidades previstas: modelo de
documento, motor de expresiones, grafo de dependencias, unidades y
dimensiones, cómputo numérico, interfaces de cómputo simbólico, geometría,
modelo de diagramas, modelos físicos, interfaces de solvers, persistencia,
formatos de archivo, API de extensión, import/export, diagnósticos.

- Bindings a WebAssembly para ejecución en navegador.
- Ejecución nativa para escritorio y entornos headless.
- Sin asunciones específicas de plataforma dentro del core.

## Escritorio

- Tauri como shell base. Windows primero, portabilidad a Linux/macOS desde el
  diseño (sin asunciones de plataforma en el core).

## Web

- Misma UI y mismo modelo de documento que el escritorio, compartiendo el core
  compilado a WASM.
- Edición offline y almacenamiento local durable donde el navegador lo
  permita (IndexedDB o equivalente, a través de una abstracción de
  persistencia — ver [FILE_FORMAT.md](FILE_FORMAT.md)).

## Persistencia nativa

- SQLite evaluado para metadatos de workspace, indexado, recuperación y
  persistencia local — nunca como formato del documento portable en sí.
- Escrituras atómicas de archivo donde la plataforma lo soporte.

## Headless

- CLI capaz de abrir documentos, validarlos, resolver dependencias, ejecutar
  cómputos soportados y exportar resultados sin lanzar la UI.
- Diseñado para que la ejecución remota futura use los mismos contratos.

## Cómputo

- Implementación portable en CPU primero; ejecución secuencial antes que
  paralela.
- Rayon, SIMD o aceleración por GPU se evalúan solo cuando una medición lo
  justifique (ver [PERFORMANCE_BUDGET.md](PERFORMANCE_BUDGET.md)).
- Comportamiento numérico equivalente dentro de tolerancias explícitamente
  definidas (ver [SCIENTIFIC_VALIDATION.md](SCIENTIFIC_VALIDATION.md)).
- No se diseña un lenguaje de programación nuevo salvo necesidad genuina
  demostrada.

## Extensibilidad

Registro de extensiones y SDK futuro (M21). Interfaces versionadas, límites
de permisos y aislamiento definidos antes de soportar extensiones no
confiables. Nunca un sistema de plugins nativo sin restricciones que ejecute
código arbitrario sin consentimiento del usuario.

## Verificación de dependencias

Antes de comprometerse a cualquier librería (ProseMirror/Tiptap, MathLive,
KaTeX, motor de diagramas, etc.) se verifica documentación actual, licencia,
compatibilidad y estado de mantenimiento — usar Context7 o documentación
oficial, nunca asumir una API.
