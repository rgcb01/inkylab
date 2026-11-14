# Changelog

Formato libre por ahora (el proyecto todavía no tiene releases). Cuando se
publique una v1.0 se adoptará [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased] — M02 endurecido vía M02B (M00/M01 cerrados)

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
- M00/M01 commiteados localmente (`6de22de`).
- **M02 (sistema de diseño profesional)**: tokens semánticos con tema
  claro/oscuro (`app/src/lib/styles/tokens.css`); 23 primitivas de UI
  accesibles en `app/src/lib/ui/` (Button, IconButton, ToggleButton,
  SplitButton, Checkbox, RadioButton, TextInput, NumericInput, Select,
  ComboBox, DropdownMenu, ContextMenu, Tooltip, Tabs, TreeView, Separator,
  Dialog, ScrollArea, ResizeHandle, ColorPicker, Slider, CommandPalette,
  PropertyField); sistema de ribbon en `app/src/lib/ribbon/` (RibbonTab,
  RibbonGroup, RibbonButton, RibbonToggle, RibbonDropdown, RibbonSeparator,
  ContextualRibbonTab, CollapsibleRibbon); galería interna de desarrollo en
  `/gallery`. ESLint + Prettier configurados para el frontend. Playwright
  (`@playwright/test`) configurado con 13 pruebas funcionales/visuales y 2
  pruebas de accesibilidad automatizada (`@axe-core/playwright`, WCAG 2
  A/AA) — las 15 pasan, 0 violaciones de accesibilidad detectadas. Se
  corrigió un bug real de contraste de color encontrado por axe (token
  `--accent-solid-bg` separado de `--accent-default` para botones sólidos en
  tema oscuro) y un bug real de estructura ARIA (botón de contraer ribbon
  dentro de un `role="tablist"`). Línea base de performance medida: arranque
  en frío 375ms, binario release 4.2MB, bundle frontend ~51KB gzip, CPU en
  reposo ~0%; memoria en reposo ~325MB (no cumple el objetivo de &lt;200MB,
  ver docs/PERFORMANCE_BUDGET.md).
- **M02B (hardening)**: overflow real del ribbon por prioridad
  (full/compact/collapsed, sin perder comandos, con submenús anidados
  reales para comandos dropdown dentro de grupos colapsados — ver
  `app/src/lib/ribbon/{ribbonTypes.ts,RibbonGroupRenderer.svelte}` y
  `CollapsibleRibbon.svelte`); infraestructura de menú unificada
  (`app/src/lib/ui/menu/`) compartida por DropdownMenu/ContextMenu/
  SplitButton/ribbon colapsado; contrato de comandos documentado y diferido
  a M03 (`app/src/lib/commands/commandTypes.ts`); 4 bugs reales
  encontrados y corregidos (doble cierre de menú por propagación de
  ArrowLeft, pérdida de foco al cerrar un submenú, ResizeHandle colapsado a
  height:0, outline:none sin reemplazo en CommandPalette); corrección
  crítica de medición (el "release" de M02 no cargaba el frontend real —
  medía una página de error) y nueva línea base de memoria con desglose
  real por tipo de proceso de WebView2 (~375MB totales, ~93% overhead de
  plataforma); verificación visual nativa real (capturas de la ventana de
  Tauri vía GDI, claro/oscuro) y JS heap real vía Playwright conectado por
  CDP al WebView2 de la app empaquetada. 11 pruebas nuevas de regresión
  (`app/tests/e2e/ribbon-overflow.spec.ts`); 26/26 pruebas de Playwright y
  `cargo fmt/clippy/test` pasan limpios.
