# Presupuesto de rendimiento

Detalle operativo en skill [[performance-engineering]]. Estos son objetivos
de ingeniería medibles, no afirmaciones de rendimiento ya alcanzado — se
registran mediciones reales a medida que existen en
[PROJECT_STATUS.md](PROJECT_STATUS.md).

## Máquina base de referencia

Laptop de gama baja equivalente a: dual-core antiguo, 4 GB RAM, gráficos
integrados. Toda medición de "cumple/no cumple" el presupuesto se hace contra
esta máquina base (o una comparable, documentando la diferencia real de
hardware usada si la base exacta no está disponible todavía).

## Objetivos iniciales

- Arranque en frío: menor a 3 segundos.
- Memoria de la aplicación en reposo: menor a 200 MB donde sea factible.
- Edición normal de documento: menor a 500 MB.
- Operaciones comunes de escritura/selección dentro de un presupuesto de
  frame de 16.7 ms donde sea factible.
- Edición responsiva mientras se ejecutan cómputos en background.
- Soportar documentos de estrés con 10,000 bloques.
- Sin GPU discreta requerida.
- Sin conexión a internet requerida para la funcionalidad core de escritorio.

## Metodología de medición

- Registrar: hardware real usado, sistema operativo, dataset/documento de
  prueba, metodología exacta y resultado medido — nunca una afirmación sin
  evidencia.
- Medir tanto el proceso de la aplicación como los procesos de WebView
  relevantes (Tauri).
- Benchmarks de regresión de rendimiento automatizados por milestone relevante
  (ver skill `milestone-workflow`: comparar contra la línea base del hito
  anterior antes de cerrar uno nuevo).

## Técnicas previstas

Carga diferida (lazy loading), layout incremental del documento, renderizado
consciente del viewport, evaluación incremental de dependencias, cachés
acotadas, presupuestos de memoria explícitos, serialización eficiente,
streaming para datasets grandes, cómputo en Web Workers / hilos nativos,
procesamiento paralelo opcional (evaluado solo cuando una medición lo
justifique), fallback de renderizado compatible con software, cancelación y
límites de recursos.

## Línea base medida (M02)

Medición real en la máquina de desarrollo de este proyecto — no es la
"máquina base de referencia" de gama baja descrita arriba, así que estos
números son optimistas respecto a lo que verá un usuario con hardware más
modesto; sirven como primera línea base para detectar regresiones, no como
cumplimiento del presupuesto final.

- **Hardware/SO real usado**: Windows 11, máquina de desarrollo del usuario
  (no es la máquina base de 4GB/dual-core — pendiente medir ahí).
- **Build medido**: release (`cargo build --workspace --release`; perfil con
  LTO, `codegen-units=1`, `panic=abort`, `strip=true`), commit de M02.
- **Arranque en frío** (proceso lanzado → ventana con título visible,
  medido con `Start-Process` + polling de `MainWindowTitle` en PowerShell):
  **375 ms**. Cumple el objetivo de &lt;3s con margen amplio.
- **Memoria total en reposo** (proceso principal + todos los procesos
  `msedgewebview2.exe` hijos, `WorkingSet64` sumado ~3s después de abrir):
  proceso principal **28.1 MB** + 6 procesos de WebView2 **296.9 MB** =
  **~325 MB total**. **No cumple** el objetivo de &lt;200 MB en reposo — ver
  limitación abajo.
- **CPU en reposo** (delta de tiempo de CPU del proceso principal y de los
  procesos de WebView2 durante 3s sin interacción): **~0%** de un núcleo en
  ambos casos. Cumple.
- **Bundle de producción del frontend** (`app/build/`, `npm run build`):
  206 KB en disco; JS+CSS sin comprimir ~155 KB, **~51 KB con gzip**.
- **Binario nativo**: `target/release/app.exe` (release, stripped) =
  **4.2 MB**, frente a `target/debug/app.exe` (sin optimizar) = 13 MB.

### Limitación encontrada: memoria en reposo excede el presupuesto

WebView2 usa una arquitectura multiproceso similar a Chromium (proceso de
red, GPU, renderer, crashpad, etc.); en esta medición aparecieron 6 procesos
`msedgewebview2.exe` hijos sumando ~297 MB, frente a solo 28 MB del binario
de la aplicación en sí. Esto es mayormente overhead de la plataforma
WebView2, no código de este proyecto — pero el presupuesto de &lt;200 MB en
reposo definido en M00 no lo tenía en cuenta explícitamente. Pendiente para
una sesión futura (ver `docs/PROJECT_STATUS.md`): decidir si (a) se ajusta
el presupuesto para reflejar el overhead real de WebView2, o (b) se
investigan flags/configuración de WebView2 para reducir el número de
procesos hijos en reposo. No se reporta esto como "cumplido" para no ocultar
el hallazgo.

## Regla de oro

El mismo archivo nativo debe abrir en todos los perfiles de hardware
soportados. Si un cómputo excede los recursos disponibles, se da un
diagnóstico explícito y alternativas razonables — nunca se cambia el
significado científico del resultado en silencio.
