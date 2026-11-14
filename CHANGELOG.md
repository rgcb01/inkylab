# Changelog

Formato libre por ahora (el proyecto todavía no tiene releases). Cuando se
publique una v1.0 se adoptará [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased] — M00 / M01 en curso

### Added

- Definición de producto, principios no negociables y roadmap M00–M26
  (`docs/PRODUCT_VISION.md`, `docs/ROADMAP.md`).
- Decisiones de arquitectura iniciales (`docs/adr/0001-tech-stack.md`,
  `docs/adr/0002-file-format-baseline.md`).
- Presupuesto de rendimiento inicial (`docs/PERFORMANCE_BUDGET.md`).
- Dirección de sistema de diseño (`docs/DESIGN_SYSTEM.md`).
- Skills de dominio del proyecto en `.claude/skills/`.
- M01: workspace de Cargo (`crates/engineering-core` + `app/src-tauri`),
  frontend SvelteKit + TypeScript + Vite en `app/`, shell de Tauri integrado
  de verdad (comando `file_schema_version` consumido por la UI vía IPC,
  verificado con `npm run tauri dev`). `cargo fmt/clippy/test` y
  `npm run check`/`npm run build` pasan limpios. CI inicial en
  `.github/workflows/ci.yml` (sin ejecutar aún: no hay remoto).
