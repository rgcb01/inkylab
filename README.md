# Engineering Notebook (working title)

Un entorno profesional de autoría y cómputo científico: documentos de
ingeniería "vivos" donde ecuaciones, variables, datasets, gráficos y
diagramas técnicos comparten información y se actualizan de forma
consistente.

Combina las ideas más fuertes de Word, Excel, Mathcad, Mathematica, MATLAB,
Overleaf, GeoGebra, Obsidian, VS Code, Fusion 360 y KiCad — sin copiar su
interfaz, con un modelo de documento semántico como innovación central: una
resistencia es un componente eléctrico semántico, no un dibujo; una fuerza
tiene magnitud, dirección, punto de aplicación y unidades.

Este es un producto real de largo plazo, no una demo. Ver
[docs/PRODUCT_VISION.md](docs/PRODUCT_VISION.md) para la visión completa y
[docs/ROADMAP.md](docs/ROADMAP.md) para el plan de hitos (M00–M26).

## Capturas

Capturas reales de la aplicación de escritorio (Windows, app nativa, sin
retoque), no mockups.

| Documento con texto, ecuaciones y navegación por capítulos | Cálculo vivo con unidades reales |
|---|---|
| ![Documento de demostración](docs/screenshots/readme-overview.png) | ![Cálculo vivo](docs/screenshots/readme-calculo-vivo.png) |

| Gráfica de función | Diagrama vectorial |
|---|---|
| ![Gráfica de función](docs/screenshots/readme-grafica.png) | ![Diagrama vectorial](docs/screenshots/readme-diagrama.png) |

## Estado actual

Ver [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) — milestone en curso,
bloqueos conocidos y próxima tarea concreta.

## Stack

- **Core de ingeniería**: Rust (workspace de Cargo).
- **Frontend**: Svelte + TypeScript + Vite.
- **Escritorio**: Tauri.
- **Web**: mismo frontend, core compilado a WebAssembly.
- **Headless**: CLI nativo sobre los mismos crates del core.

Ver [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) para el detalle y las
justificaciones.

## Principios no negociables

Local-first, offline-capable, sin cuenta ni nube obligatoria, sin GPU
dedicada obligatoria, formato de archivo abierto y versionado, resultados
científicamente verificables y reproducibles, accesible por diseño. Ver la
lista completa en [docs/PRODUCT_VISION.md](docs/PRODUCT_VISION.md).

## Desarrollo

Ver [CONTRIBUTING.md](CONTRIBUTING.md) para cómo compilar, probar y
contribuir, y [CLAUDE.md](CLAUDE.md) para las reglas de ingeniería que
cualquier colaborador (humano o agente) debe seguir.
