# ADR-0001: Stack técnico base

## Estado

Aceptado (M00).

## Contexto

El producto necesita: un núcleo científico/de negocio único compartido entre
escritorio, web y headless; una UI de calidad profesional de escritorio;
local-first sin dependencias de nube obligatorias; rendimiento viable en
hardware de gama baja; y portabilidad multiplataforma futura.

## Decisión

- **Core de ingeniería**: Rust, en un workspace de Cargo. Toda la lógica
  científica y de negocio vive aquí. Único lugar con esa lógica — nunca
  duplicada en TypeScript.
- **Frontend**: Svelte + TypeScript estricto + Vite.
- **Shell de escritorio**: Tauri. Windows como plataforma primaria de
  desarrollo; portabilidad a Linux/macOS mantenida desde el diseño (sin
  asunciones de plataforma dentro del core).
- **Web**: mismo frontend y mismo modelo de documento, core compilado a
  WebAssembly.
- **Headless**: CLI nativo que reutiliza los mismos crates del core, pensado
  para que la ejecución remota futura use los mismos contratos.

## Por qué

- Rust da control de memoria y rendimiento predecible sin GC, con un
  ecosistema maduro de WASM — necesario para compartir el mismo motor
  científico entre escritorio, web y CLI sin reescribirlo.
- Tauri evita el footprint de memoria de Electron (sin Chromium embebido
  propio; usa el WebView del sistema — WebView2 en Windows, ya presente en
  esta máquina) y es consistente con el presupuesto de rendimiento del
  proyecto.
- Svelte compila a JS sin runtime pesado de framework, favoreciendo los
  presupuestos de arranque y memoria.

## Verificación de factibilidad hecha en esta sesión

- `rustc`/`cargo` instalados y funcionando (`rustc 1.100.0`, target
  `x86_64-pc-windows-msvc`).
- WebView2 Runtime presente (157.0.4341.46).
- Visual Studio Build Tools 2022 y 2026 presentes (linker MSVC necesario
  para compilar Rust nativo en Windows).
- Node.js 24.16.0 / npm 11.13.0 presentes.

## Consecuencias

- Cualquier contribuidor necesita Rust + Node + (en Windows) MSVC Build
  Tools. Documentado en `CONTRIBUTING.md`.
- La UI nunca puede implementar lógica científica "para ir más rápido"; todo
  pasa por el core de Rust, incluso si eso significa más fricción de
  bindings al principio.
- Las librerías de edición de documento/matemáticas (ProseMirror/Tiptap,
  MathLive, KaTeX) se evalúan y verifican con evidencia antes de
  comprometerse, no se asumen por estar mencionadas en la especificación
  original.
