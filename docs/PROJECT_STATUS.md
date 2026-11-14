# Estado del proyecto

> Este archivo es la fuente de verdad sobre "dónde estamos". Cualquier sesión
> de Claude Code debe poder reanudar el trabajo leyendo solo este archivo y
> el resto de `docs/`, sin reconstruir contexto desde el historial de chat.

## Milestone actual

**M00 — Definición del proyecto**: completo. Commiteado (`6de22de`).
**M01 — Fundación del repositorio**: completo y commiteado junto con M00.
**M02 — Sistema de diseño profesional**: **no se marca como "completo"**
deliberadamente — ver "Pendiente / fuera de alcance de esta sesión" abajo.
Lo implementado está verificado con evidencia real (tests, axe, capturas),
pero el alcance total de M02 (p. ej. overflow real del ribbon, unificar la
lógica de menús duplicada) queda para una sesión futura.

## Completado y verificado con evidencia real (no solo "compila")

- Repositorio git inicializado localmente (sin remoto todavía).
- Documentación completa de M00 en `docs/` (visión, roadmap, arquitectura,
  sistema de diseño, modelo de documento, validación científica, presupuesto
  de rendimiento, formato de archivo, testing, seguridad) + `CLAUDE.md`,
  `README.md`, `CONTRIBUTING.md`, `CHANGELOG.md`.
- ADR-0001 (stack técnico) y ADR-0002 (baseline de formato de archivo) en
  `docs/adr/`.
- 9 skills de dominio del proyecto en `.claude/skills/`, más skills genéricas
  (`frontend-design`, `webapp-testing`, Superpowers). MCP de Playwright en
  `.mcp.json`. Conector Context7 conectado.
- Toolchain de Rust instalado vía winget y verificado: `rustc 1.100.0`,
  `cargo 1.100.0`, target `x86_64-pc-windows-msvc`, `rust-analyzer` incluido.
  WebView2 Runtime (157.0.4341.46) y Visual Studio Build Tools 2022/2026 ya
  presentes en la máquina. Node.js v24.16.0 / npm 11.13.0 verificados.
- **Workspace de Cargo** (`Cargo.toml` raíz) con dos miembros:
  `crates/engineering-core` (primer crate del core, con `FILE_SCHEMA_VERSION`
  y `BlockId` como placeholders de M01) y `app/src-tauri`.
- **Frontend** `app/` (SvelteKit + TypeScript + Vite, template oficial de
  Tauri): `npm run build` real (genera `app/build/` vía
  `@sveltejs/adapter-static`) y `npm run check` (svelte-check) pasan con
  **0 errores, 0 warnings**.
- **Integración Tauri real, no solo estructural**: `app/src-tauri` depende
  por path de `engineering-core` y expone el comando `file_schema_version`,
  que la UI (`app/src/routes/+page.svelte`) invoca de verdad vía
  `@tauri-apps/api/core`. Se verificó con `npm run tauri dev`, lanzado en una
  terminal visible: Vite sirvió la página, el binario nativo
  `target/debug/app.exe` se ejecutó sin crashear, y el log confirma que el
  webview cargó `@tauri-apps/api/core` (la llamada IPC ocurrió). El watcher
  de archivos de Tauri recompiló y relanzó la app automáticamente al editar
  `Cargo.toml` (0.70s).
  - Limitación honesta: no se confirmó visualmente el contenido pintado en
    la ventana (no hay herramienta de control de escritorio/screenshot nativo
    disponible en esta sesión); la verificación visual real de UI queda para
    cuando haya contenido de UI que valga inspeccionar (M02/M03) y se pueda
    hacer con Playwright o control de escritorio.
- `cargo fmt --all -- --check`, `cargo clippy --workspace -- -D warnings` y
  `cargo test --workspace` (2 tests en `engineering-core`) pasan limpios para
  todo el workspace, incluyendo `app/src-tauri`.
- `.gitignore` raíz y `.github/workflows/ci.yml` (Rust: fmt/clippy/test;
  frontend: check/build) escritos — el workflow no se ha ejecutado porque no
  hay remoto en GitHub todavía.

## M02 — lo que se implementó y se verificó con evidencia real

- **Tokens de diseño** (`app/src/lib/styles/tokens.css`): superficies,
  bordes, texto, estados, acento (incl. `--accent-solid-bg` separado para
  contraste correcto en botones sólidos), warning/error, tipografía,
  espaciado, alturas de control, iconos, radios, capas. Tema claro/oscuro
  vía `data-theme`, persistido en `localStorage`, sin flash (script inline
  en `app.html`). `--surface-document-page` fijo en ambos temas.
- **23 primitivas de UI** en `app/src/lib/ui/` (lista completa en
  `docs/DESIGN_SYSTEM.md`), con interacción real por teclado y semántica
  ARIA, usando `@lucide/svelte` para iconos (nunca emoji).
- **Sistema de ribbon** en `app/src/lib/ribbon/` (8 componentes), con
  navegación por teclado entre tabs, `disabledReason` en comandos
  deshabilitados, y un tab contextual de ejemplo.
- **Galería interna** en `/gallery`, no es la UI por defecto de la app
  (`/` sigue siendo el placeholder de M01).
- **ESLint + Prettier** configurados y limpios (`npm run lint`,
  `npm run format:check`) — 0 problemas.
- **Playwright** (`@playwright/test`) contra `vite preview` (frontend en
  navegador, no la ventana nativa de Tauri — ver limitación abajo): 13
  pruebas funcionales/de interacción/visuales (capturas en 1280×720,
  1366×768, 1920×1080, claro y oscuro) + 2 pruebas de accesibilidad
  automatizada con `@axe-core/playwright` (WCAG 2 A/AA). **Las 15 pasan, 0
  violaciones.**
- **Dos defectos reales encontrados y corregidos** gracias a estas pruebas
  (no hipotéticos): (1) axe detectó contraste insuficiente (2.72:1, se
  requiere 4.5:1) en el botón primario en tema oscuro — se separó el token
  `--accent-solid-bg` de `--accent-default` con un azul más oscuro
  (contraste ≈4.7:1); (2) axe detectó un `<button>` como hijo directo de un
  `role="tablist"` (estructura ARIA inválida) en `CollapsibleRibbon` — se
  movió el botón de contraer/expandir fuera del tablist.
- **Línea base de performance** (release, ver `docs/PERFORMANCE_BUDGET.md`
  para el detalle completo): arranque en frío 375ms (objetivo &lt;3s, ✅);
  CPU en reposo ~0% (✅); bundle frontend ~51KB gzip (✅); binario release
  4.2MB vs. 13MB en debug (✅ distinción dev/release documentada en
  `CONTRIBUTING.md`); **memoria en reposo ~325MB, excede el objetivo de
  &lt;200MB** (❌ — mayormente overhead de procesos de WebView2, no código
  propio; queda pendiente de decisión, ver abajo).
- `cargo fmt/clippy/test` siguen limpios tras todos estos cambios.

## Pendiente / fuera de alcance de esta sesión (M02 no se declara "completo")

- Overflow real del ribbon en ventanas angostas: hoy es scroll horizontal
  simple, no un menú de "más comandos" (ver limitación en
  `docs/DESIGN_SYSTEM.md`).
- `DropdownMenu`/`ContextMenu`/`ComboBox` duplican lógica de menú similar en
  vez de compartir un primitivo interno — refactor candidato, no urgente.
- No se verificó la ventana nativa de Tauri visualmente (ver limitación de
  herramientas abajo); solo el frontend en navegador vía Playwright.
- Medición de performance hecha en la máquina de desarrollo, no en la
  "máquina base" de gama baja (4GB/dual-core) descrita en
  `docs/PERFORMANCE_BUDGET.md`.
- Decisión pendiente sobre el hallazgo de memoria en reposo (~325MB): ajustar
  el presupuesto para reflejar overhead real de WebView2, o investigar cómo
  reducir el número de procesos hijos.
- No se creó remoto en GitHub todavía, así que `.github/workflows/ci.yml`
  no se ha ejecutado de verdad (requiere autorización explícita del usuario).

## Bloqueos conocidos

- Ninguno bloqueante. `rustup`/`cargo` se instalaron en esta sesión vía
  `winget`; el PATH de usuario ya los incluye, pero esta sesión de shell
  sigue usando `export PATH="$HOME/.cargo/bin:$PATH"` explícito en cada
  comando porque no se modificó `~/.bashrc` (bloqueado por la política de la
  sesión al intentarlo). Una terminal nueva del usuario debería heredar el
  PATH actualizado sin necesidad de ese export.
- No hay herramienta de control de escritorio/screenshot nativo disponible en
  esta sesión de Claude Code — la verificación visual de UI (sección 25 del
  master prompt) se hizo contra el frontend servido en navegador
  (`vite preview` + Playwright), no contra la ventana nativa de Tauri. Esto
  verifica apariencia/interacción del frontend, no la integración nativa.

## Decisiones pendientes de validar con evidencia (no bloquean M01)

- Librería de edición de documento: ProseMirror vs. integración Tiptap
  (decidir en M04, verificar con Context7/documentación oficial antes de
  comprometerse).
- Librería de entrada matemática visual: viabilidad real de MathLive en este
  stack (evaluar en M07).

## Cómo reanudar

1. Leer `CLAUDE.md`.
2. Leer este archivo completo.
3. Ejecutar los comandos de `CONTRIBUTING.md` y corregir este documento si
   alguno ya no es exacto.
4. Continuar con la sección "Pendiente / fuera de alcance de esta sesión"
   de M02, o decidir con el usuario si se cierra M02 como está y se pasa a
   M03 (workspace de la aplicación) — no asumir el avance a M03 sin esa
   decisión explícita.
