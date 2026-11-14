# Estado del proyecto

> Este archivo es la fuente de verdad sobre "dónde estamos". Cualquier sesión
> de Claude Code debe poder reanudar el trabajo leyendo solo este archivo y
> el resto de `docs/`, sin reconstruir contexto desde el historial de chat.

## Milestone actual

**M00 — Definición del proyecto**: completo.
**M01 — Fundación del repositorio**: funcionalmente completo y verificado de
extremo a extremo (ver evidencia abajo). Pendiente: CI real (no hay remoto
todavía) y ESLint/Prettier para el frontend.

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

## En progreso / próxima tarea concreta

- Configurar ESLint/Prettier (o equivalente) para `app/` — hoy solo hay
  `svelte-check`, que no es un linter de estilo.
- Decidir cuándo crear un remoto en GitHub para que `ci.yml` se ejecute de
  verdad (requiere autorización explícita del usuario antes de crear/pushear
  un repositorio remoto).
- Empezar M02 (sistema de diseño profesional): tokens reales, primitivas de
  UI, sustituyendo el placeholder actual de `+page.svelte`.

## Bloqueos conocidos

- Ninguno bloqueante. `rustup`/`cargo` se instalaron en esta sesión vía
  `winget`; el PATH de usuario ya los incluye, pero esta sesión de shell
  sigue usando `export PATH="$HOME/.cargo/bin:$PATH"` explícito en cada
  comando porque no se modificó `~/.bashrc` (bloqueado por la política de la
  sesión al intentarlo). Una terminal nueva del usuario debería heredar el
  PATH actualizado sin necesidad de ese export.
- No hay herramienta de control de escritorio/screenshot nativo disponible en
  esta sesión de Claude Code — la verificación visual de UI (sección 25 del
  master prompt) necesitará Playwright (para la versión web, cuando exista) o
  pedirle al usuario que confirme visualmente lo que ve en pantalla.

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
4. Continuar con la "próxima tarea concreta" de arriba (M02).
