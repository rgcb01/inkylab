# Contribuir

## Requisitos de entorno

- Rust estable (vía `rustup`), target `x86_64-pc-windows-msvc` en Windows.
- Node.js 20+ y npm.
- Tauri: requiere WebView2 (Windows, normalmente preinstalado) y, en Windows,
  Visual Studio Build Tools con el workload de C++.
- `cargo-clippy` y `cargo-fmt` (incluidos con rustup).

## Estructura del repositorio

```
crates/               # Workspace de Rust: core de ingeniería, independiente de la UI
  engineering-core/   # Primer crate del core (modelo de documento real llega en M04)
app/                  # Proyecto Tauri: frontend + shell de escritorio
  src/                # Frontend Svelte + TypeScript (SvelteKit, Vite)
  src-tauri/          # Shell de escritorio Tauri; depende de crates/engineering-core
docs/                 # Documentación técnica y de producto
.claude/skills/       # Skills de dominio del proyecto + skills genéricas instaladas
  (frontend-design, webapp-testing, Superpowers, etc.)
```

`app/src-tauri` es miembro del mismo workspace de Cargo que `crates/` (ver
`Cargo.toml` en la raíz), así que `cargo build/test/clippy --workspace` desde
la raíz cubre ambos.

## Comandos básicos

```bash
cargo build --workspace
cargo test --workspace
cargo clippy --workspace -- -D warnings
cargo fmt --all
```

```bash
cd app
npm install
npm run dev
npm run build
npm run test
```

```bash
cd app
npm run tauri dev
npm run tauri build
```

### Build de desarrollo vs. build de release

- **Desarrollo** (`npm run tauri dev` / `cargo build` sin `--release`):
  requiere el servidor de Vite corriendo (carga el frontend desde
  `http://127.0.0.1:1420`, con hot-reload), binario sin optimizar con
  símbolos de depuración (`target/debug/app.exe`, ~13 MB en esta máquina).
  No representativo del rendimiento real para el usuario — nunca medir
  presupuestos de rendimiento (ver docs/PERFORMANCE_BUDGET.md) contra un
  build de desarrollo.
- **Release**: **usar siempre `npm run tauri build -- --no-bundle`** (o sin
  ese flag para generar también instaladores). **Nunca `cargo build
  --release` suelto** — Tauri decide si usar `devUrl` o `frontendDist`
  según el contexto de build que establece `tauri-cli`, no según el perfil
  de Cargo; un `cargo build --release` directo produce un binario que
  intenta conectarse a `http://localhost:1420` (el dev server) y muestra una
  página de error de Chromium en vez de la app real si ese server no está
  corriendo. Este error ya se cometió dos veces en este proyecto (M02 y de
  nuevo al empezar M03) precisamente por usar el comando equivocado — **no
  confiar en la memoria, usar siempre el comando de esta línea**. Verificar
  que cargó contenido real antes de medir cualquier cosa (ver
  `docs/PERFORMANCE_BUDGET.md` para cómo). El frontend se compila a
  estático (`npm run build`, vía `beforeBuildCommand`) y se empaqueta
  dentro del binario; con el perfil de release del workspace (LTO,
  `codegen-units = 1`, `panic = "abort"`, `strip = true`) el resultado es
  standalone (`target/release/app.exe`, ~4.3 MB en esta máquina) y no
  depende de que Vite esté corriendo. Es el único build contra el que
  tienen sentido las mediciones de `docs/PERFORMANCE_BUDGET.md`.

(Los comandos exactos se confirman y corrigen en
[docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) a medida que el proyecto
avanza; si algo de lo anterior no funciona todavía, ese documento tiene la
versión verificada más reciente.)

## Flujo de trabajo

1. Leer [CLAUDE.md](CLAUDE.md) y [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md).
2. Trabajar en incrementos pequeños y verificables (ver skill
   `milestone-workflow`).
3. Todo cambio de lógica científica/de negocio va en los crates de Rust, no en
   el frontend.
4. Ningún cambio se da por terminado sin pruebas reales ejecutadas
   (ver [docs/TESTING.md](docs/TESTING.md)).
5. Usar Context7 o documentación oficial para verificar APIs de librerías
   antes de usarlas; nunca inventar una API.
6. Actualizar la documentación relevante (`docs/PROJECT_STATUS.md` como
   mínimo) al cerrar una sesión de trabajo.

## Estilo de commits

Mensajes en imperativo, explicando el porqué cuando no sea obvio. Un commit
por cambio coherente, no mezclar refactors grandes con features nuevas.
