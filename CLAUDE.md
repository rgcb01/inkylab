# CLAUDE.md — Reglas permanentes de ingeniería

Working title del producto: **Engineering Notebook** (sin branding final todavía).
Este archivo es la fuente de reglas que cualquier sesión de Claude Code debe
leer primero. Los detalles extensos viven en `docs/`; aquí solo van reglas
accionables y referencias.

## Antes de tocar código

1. Lee este archivo completo.
2. Lee [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) para saber en qué
   milestone estamos y cuál es la siguiente tarea concreta.
3. Si el cambio toca un dominio cubierto por una skill en `.claude/skills/`,
   invócala antes de escribir código (ver tabla más abajo).

## Stack técnico fijado (ADR-0001, ADR-0002)

- **Core de ingeniería**: Rust, en un workspace de Cargo. Único lugar con lógica
  científica/de negocio. Nunca duplicar esa lógica en TypeScript.
- **Frontend**: Svelte + TypeScript estricto + Vite.
- **Shell de escritorio**: Tauri (Windows primero, Linux/macOS portables).
- **Web**: mismo frontend, core compilado a WebAssembly.
- **Headless**: CLI nativo que reutiliza los mismos crates del core.
- Un solo modelo científico autoritativo compartido entre nativo, WASM y CLI.

## Principios no negociables (resumen; detalle en docs/PRODUCT_VISION.md §3)

- Local-first, funciona offline, sin cuenta ni nube obligatoria.
- Sin GPU dedicada obligatoria. Debe andar en una laptop vieja de 4GB RAM.
- Formato de archivo propio, documentado y versionado (ver docs/FILE_FORMAT.md).
- Nada de reducir precisión numérica en silencio; nada de funcionalidad decorativa
  o botones falsos.
- Sin telemetría por defecto, sin llamadas de red no solicitadas.
- Accesible por diseño (teclado, lector de pantalla, contraste) — ver skill
  `accessibility`.

## Skills del proyecto (usar, no repetir su contenido aquí)

| Dominio | Skill |
|---|---|
| UI de escritorio, ribbon, estética | `professional-desktop-ui` |
| Motor de edición de documentos | `document-editor-engine` |
| Cálculo científico, unidades, solvers | `scientific-computing` |
| Diagramas técnicos | `engineering-diagrams` |
| Rendimiento, RAM/CPU, benchmarks | `performance-engineering` |
| Persistencia, formato de archivo, recuperación | `local-first-architecture` |
| Pruebas científicas/visuales/funcionales | `engineering-qa` |
| Accesibilidad | `accessibility` |
| Planificación por hitos sin regresiones | `milestone-workflow` |

Además: `frontend-design`, `webapp-testing`, y las skills de Superpowers
(`brainstorming`, `writing-plans`, `executing-plans`, `test-driven-development`,
`systematic-debugging`, `subagent-driven-development`, `verification-before-completion`,
`using-git-worktrees`, `finishing-a-development-branch`, `requesting-code-review`,
`receiving-code-review`, `writing-skills`, `diagnosing-superpowers`,
`dispatching-parallel-agents`).

## Reglas de trabajo (ver docs/TESTING.md y skill `milestone-workflow`)

- Verificar APIs reales con Context7 o documentación oficial antes de usarlas.
  Nunca inventar una API de una librería.
- Ningún milestone se marca completo sin pruebas reales ejecutadas y, si aplica,
  inspección visual real de la UI (no basta con que compile).
- Cambios pequeños y coherentes. No generar la aplicación entera de una sola
  pasada.
- No publicar, desplegar externamente, ni hacer push destructivo sin
  autorización explícita del usuario.
- Actualizar `docs/PROJECT_STATUS.md` al cerrar cada sesión de trabajo con el
  formato de reporte de milestone (sección 28 del master prompt original).

## Mapa de documentación

- [docs/PRODUCT_VISION.md](docs/PRODUCT_VISION.md) — visión, principios, alcance.
- [docs/ROADMAP.md](docs/ROADMAP.md) — M00–M26 y criterios de cada milestone.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — arquitectura técnica detallada.
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) — tokens, componentes, reglas visuales.
- [docs/BRAND_GUIDELINES.md](docs/BRAND_GUIDELINES.md) — marca Scientific Ink (aceptada, congelada).
- [docs/UX_ARCHITECTURE.md](docs/UX_ARCHITECTURE.md) — zonas de la ventana, vistas, adaptación al tamaño.
- [docs/RIBBON_SPEC.md](docs/RIBBON_SPEC.md) — contenido y comportamiento de la cinta (implementado y futuro).
- [docs/SCIENTIFIC_VISUAL_LANGUAGE.md](docs/SCIENTIFIC_VISUAL_LANGUAGE.md) — iconos, muestras de comandos y objetos científicos (tres sistemas).
- [docs/INTERACTION_SPEC.md](docs/INTERACTION_SPEC.md) — teclado, foco y estados.
- [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md) — estado WCAG y cómo se verifica.
- [docs/DOCUMENT_DESIGN.md](docs/DOCUMENT_DESIGN.md) — página, plantillas, zoom (spec).
- [docs/PUBLICATION_PROFILES.md](docs/PUBLICATION_PROFILES.md) — contrato de perfiles (no implementado).
- [docs/DOCUMENT_MODEL.md](docs/DOCUMENT_MODEL.md) — modelo de documento estructurado.
- [docs/SCIENTIFIC_VALIDATION.md](docs/SCIENTIFIC_VALIDATION.md) — cómo se valida corrección científica.
- [docs/PERFORMANCE_BUDGET.md](docs/PERFORMANCE_BUDGET.md) — presupuestos y metodología de medición.
- [docs/FILE_FORMAT.md](docs/FILE_FORMAT.md) — formato de archivo nativo.
- [docs/TESTING.md](docs/TESTING.md) — estrategia de pruebas.
- [docs/SECURITY.md](docs/SECURITY.md) — seguridad y confiabilidad.
- [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) — estado actual, bloqueos, próxima tarea.
- [docs/MASTER_DESIGN.md](docs/MASTER_DESIGN.md) — documento maestro v1.0 (dirección de producto, ADR-0006).
- [docs/MASTER_DESIGN_AUDIT.md](docs/MASTER_DESIGN_AUDIT.md) — qué del documento maestro existe en el código.
- [docs/adr/](docs/adr/) — decisiones de arquitectura registradas.
