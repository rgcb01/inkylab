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

## Libro grande (ADR-0087)

Banco: `tests/perf/large-book.spec.ts` (`playwright.perf.config.ts`, fuera
de la suite). Chromium de Playwright en el contenedor de desarrollo
(Linux), build de producción. Libro de 12 capítulos, 1 670 bloques, 276
páginas.

| Medida | Antes | Después |
|---|---|---|
| Tecla al principio, mediana | 8 423 ms | 53 ms |
| Tecla en medio / al final | 7 825 / 3 045 ms | 62 / 46 ms |
| Abrir (pegar hasta asentarse) | 8.2 s | 2.8 s |
| Repaginar tras Enter | — | 0.8–0.9 s (3 pasadas, en la pausa de escritura) |
| Montón de JS con el libro | 34.7 MB | 33.6 MB |

Libro de 70 páginas: tecla 19 ms (antes 19.8 s), abrir 1.3 s, Enter 0.5 s.
Libro de 23 páginas: tecla 13 ms (antes 10 s).

No cumple todavía el cuadro de 16.7 ms por tecla en 276 páginas; ver
pendientes en ADR-0087.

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

### Corrección crítica (M02B): la medición de M02 estaba midiendo un build roto

Al investigar memoria a fondo en M02B se descubrió que el "build de
release" medido en M02 (`cargo build --workspace --release` invocado
directamente, sin pasar por `tauri build`) **no cargaba el frontend
embebido**: Tauri decide devUrl vs. frontendDist según el contexto de build
que establece `cargo tauri build`/`npm run tauri build`, no solo el perfil
de Cargo. Como resultado, el binario de M02 intentaba conectarse a
`http://localhost:1420` (el servidor de Vite de desarrollo, que no estaba
corriendo) y mostraba una página de error de Chromium en vez de la
aplicación real. Las cifras de "325 MB en reposo" y "375 ms de arranque"
de M02 son por lo tanto inválidas — medían una página de error estática,
no la app. Ver `CONTRIBUTING.md` para el comando correcto
(`npm run tauri build`, nunca `cargo build --release` suelto).

### Línea base corregida y con desglose real (M02B)

Build correcto: `npm run tauri build -- --no-bundle` (compila el frontend
real vía `beforeBuildCommand` y genera `target/release/app.exe` apuntando
de verdad a `frontendDist`). Verificado cargando contenido real
(`http://tauri.localhost/...`, no un error de conexión) antes de medir, vía
WebView2 con depuración remota (`WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=
--remote-debugging-port=NNNN`) + Playwright conectado por CDP
(`chromium.connectOverCDP`) a la ventana nativa real — no una pestaña de
navegador aparte.

- **Heap de JavaScript real** (`performance.memory`, vía CDP sobre la
  ventana nativa): 1.86 MB usados en `/` (placeholder M01) → 4.79 MB al
  navegar a `/gallery` → 7.12 MB tras 10 ciclos de abrir/cerrar
  diálogo+menú+tema → **7.13 MB estable** 1s después (sin crecimiento
  continuo — no hay indicio de fuga de memoria JS en ese ciclo de prueba).
- **Memoria de proceso, desglosada por tipo real** (`WorkingSet64`, vía
  `Win32_Process.CommandLine` para identificar cada `--type=`), con
  `/gallery` cargada y tras las mismas 10 interacciones:
  | Proceso | Tipo | Memoria |
  |---|---|---|
  | `app.exe` | nativo (Rust/Tauri, host de la ventana) | 26.2 MB |
  | `msedgewebview2.exe` | browser (host principal de WebView2) | 116.1 MB |
  | `msedgewebview2.exe` | gpu-process | 79.1 MB |
  | `msedgewebview2.exe` | renderer (nuestra página real) | 83.1 MB |
  | `msedgewebview2.exe` | utility (×2 — red/otros servicios) | 34.2 + 19.4 MB |
  | `msedgewebview2.exe` | crashpad-handler | 18.5 MB |
  | **Total** | | **~374.7 MB** |
- **Comparación `/` (placeholder M01) vs. `/gallery`** (heap JS): 1.86 MB
  vs. 4.79 MB — la diferencia (~3 MB) es atribuible al código real de la
  aplicación (23 primitivas + ribbon + galería). El resto de los ~375 MB
  totales (los ~349 MB de los procesos de WebView2) es esencialmente fijo
  sea cual sea el contenido de la página — confirmado comparando contra la
  medición (inválida) de M02 sobre una página de error vacía, que ya
  mostraba ~297 MB solo en procesos de WebView2.
- **Conclusión**: el overhead dominante (~93% de la memoria total) es la
  arquitectura multiproceso de WebView2 en sí (browser host + GPU +
  renderer + servicios de utilidad + crashpad), no código de este
  proyecto. El contenido real de la aplicación cuesta unos pocos MB
  adicionales de heap JS, consistente con el bundle de ~51 KB gzip medido
  en `npm run build`.
- **¿Sigue siendo realista el presupuesto de &lt;200 MB?** No tal como está
  escrito para WebView2 en Windows: ni siquiera una página vacía lo
  cumple. Se mantiene como aspiración de largo plazo (relevante sobre todo
  si en el futuro se evalúa un shell nativo sin WebView, fuera de alcance
  ahora) pero el objetivo práctico de corto/mediano plazo pasa a ser "no
  agregar overhead evitable por encima del piso de la plataforma", medido
  contra esta línea base de ~375 MB, no contra los 200 MB originales. Esto
  se decide aquí explícitamente, no se deja implícito: el presupuesto de
  200MB en `docs/PRODUCT_VISION.md`/este archivo queda marcado como
  **revisado, no cumplido, con el porqué documentado** — no se reduce
  funcionalidad ni se cambia de stack solo para perseguir ese número (tal
  como se pidió explícitamente evitar).
- **Pendiente**: medir esta misma línea base en la "máquina base" real de
  gama baja (4GB/dual-core) descrita más arriba, no solo en la máquina de
  desarrollo.
- **Arranque en frío** (reconfirmado con el build correcto, método GDI
  `GetWindowRect` + `MainWindowTitle`): la ventana aparece visible en bien
  menos de 1s; no se repitió la medición de precisión al milisegundo de M02
  porque ese número tampoco es el hallazgo relevante aquí — lo era la
  memoria.

## D03 — antes/después del refinamiento del workspace

Método reproducible: `powershell -ExecutionPolicy Bypass -File
tools/perf/measure-native.ps1 -Runs 3` sobre `target/release/app.exe`
(build `npm run tauri build -- --no-bundle`). Por corrida: arranque en
frío hasta que la ventana tiene título, 6 s de reposo, suma de
WorkingSet64 y PrivateMemorySize64 del árbol app.exe + msedgewebview2,
CPU del árbol durante 5 s. Mismo estado de disco en ambas mediciones (14
borradores de recuperación abiertos al arrancar). Máquina de desarrollo,
Windows 11.

| Métrica (mediana) | Antes (`4f4acb8`) | Después (D03) |
|---|---|---|
| Arranque hasta ventana con título | 64 ms | 53 ms |
| Working set total (7 procesos) | 398.2 MB | 398.1 MB |
| Memoria privada total | 227.6 MB | 225.6 MB |
| CPU en reposo (todos los núcleos) | 0.04 % | 0.02 % |
| `app.exe` | 5.75 MB | 5.75 MB |
| JS del frontend (sin comprimir / gzip) | 1 516 254 B / 431 422 B | 1 526 496 B / 434 329 B |

Conclusión: sin regresión fuera del ruido de medición; el frontend creció
unos 10 KB (unos 2.9 KB gzip) por el inspector contextual, el esquema y el
desborde de pestañas. Limitación: "arranque" mide la ventana, no el
primer pintado del contenido.

## D04 — pantalla de inicio y vista Archivo

Mismo método que §D03 (14 borradores de recuperación en disco, que la app
reabre al arrancar; no se tocaron). La línea base se **volvió a medir el
mismo día** recompilando `c4c1cfe`, porque la máquina no estaba en el
mismo estado que en D03 (lo cual mostraba una "regresión" de ~70 ms que
no era real).

Nueva métrica — **editor listo para interactuar**
(`node app/scripts/measure-ready.mjs`, mediana de 3 arranques): lanza
`app.exe` con CDP y espera a que el comando "Nuevo documento" esté
habilitado **y** exista un editor `contenteditable` activo o la pantalla
de inicio marque `data-home-ready` (recuperación terminada). Mide desde
el lanzamiento del proceso y desde `performance.now()` de la página.

| Métrica (mediana) | Antes (`c4c1cfe`, re-medido) | Después (D04) |
|---|---|---|
| Arranque hasta ventana con título | 68 ms | 51–58 ms |
| Editor listo, desde lanzamiento | 687–696 ms | 696–707 ms |
| Editor listo, desde la página | 303–310 ms | 323–330 ms |
| Working set total | 397.8 MB | 409.6 MB |
| Memoria privada total | 226.8 MB | 243.9 MB |
| CPU en reposo | 0.04 % | 0.06 % |
| `app.exe` | 5.75 MB | 5.77 MB |
| JS del frontend (sin comprimir / gzip) | 1 526 496 B / 434 329 B | 1 599 130 B / 453 242 B |

Hallazgos:

- **Memoria privada +17 MB (+7.5 %)**. Experimento aislado: la misma
  build sin la regla global de barras de desplazamiento temáticas
  (`scrollbar-width`/`scrollbar-color`) da 234.4 MB, así que ~10 MB son
  del pintado no nativo de las barras en WebView2. Las barras temáticas
  son un requisito de D04; se dejó la forma más barata (color heredado
  desde `:root`, sin regla universal `*:hover`). Los ~7 MB restantes no
  se aislaron (candidatos: acceso rápido, lista de recientes compartida,
  13 iconos nuevos).
- **Editor listo +~15 ms desde el lanzamiento** (+~20 ms en la página):
  dentro de la variación entre corridas; no bloquea.
- **JS +72 KB (+19 KB gzip)**: Backstage, plantillas, lista de recientes
  y 13 iconos de Phosphor (cada componente incluye sus 6 pesos).
- Sigue sin cumplirse el objetivo histórico de <200 MB en reposo (ver
  arriba: lo domina WebView2).

## D05 — escalado, teclado y ventana

Mismo método y estado de disco que §D04 (14 borradores reabiertos).

| Métrica (mediana) | D04 | D05 |
|---|---|---|
| Arranque hasta ventana con título | 51–58 ms | 62 ms |
| Editor listo, desde lanzamiento | 696–707 ms | 655–663 ms |
| Editor listo, desde la página | 323–330 ms | 305–313 ms |
| Working set total | 409.6 MB | 410.0 MB |
| Memoria privada total | 243.9 MB | 245.9 MB |
| CPU en reposo | 0.06 % | 0.02 % |
| JS del frontend (sin comprimir / gzip) | 1 599 130 B / 453 242 B | 1 600 804 B / 454 274 B |

Sin regresión fuera del ruido. El ajuste de la ventana al monitor
(`fit_main_window_to_monitor`) corre una vez al arrancar y no cambia el
tiempo hasta la ventana.

## M05 — zoom de vista y escritura en ecuaciones

Mismo método y estado de disco que §D04–§D05.

| Métrica (mediana) | D05 | M05 (zoom) |
|---|---|---|
| Arranque hasta ventana con título | 62 ms | 54–55 ms |
| Editor listo, desde lanzamiento | 655–663 ms | 683–687 ms |
| Editor listo, desde la página | 305–313 ms | 322 ms |
| Working set total | 410.0 MB | 412.0 MB |
| Memoria privada total | 245.9 MB | 247.9 MB |
| CPU en reposo (5 corridas) | 0.02 % | 0.06 % (igual que D04) |
| JS del frontend (sin comprimir / gzip) | 1 600 804 B / 454 274 B | 1 617 685 B / 457 236 B |

"Editor listo" +~25 ms y +2 MB: dentro de la variación entre sesiones de
medición (D04 midió ~700 ms con casi el mismo código). JS +17 KB (+3 KB
gzip): control de zoom, comandos y 4 iconos.

## M05 — paginación de vista y salto de página

Mismo método y estado de disco (14 borradores de recuperación abiertos al
arrancar).

| Métrica (mediana) | M05 (zoom) | M05 (paginación) |
|---|---|---|
| Arranque hasta ventana con título (5 corridas) | 54–55 ms | 50 ms |
| Editor listo, desde lanzamiento | 683–687 ms | 621 ms |
| Editor listo, desde la página | 322 ms | 288 ms |
| Working set total | 412.0 MB | 411.6 MB |
| Memoria privada total | 247.9 MB | 247.6 MB |
| CPU en reposo (5 corridas) | 0.06 % | 0 % |
| JS del frontend (sin comprimir / gzip) | 1 617 685 B / 457 236 B | 1 626 038 B / 459 826 B |

Costo propio de paginar, en la app nativa
(`app/scripts/native-pagination-check.mjs`):

- Documento de ~30 hojas (400 párrafos) pegado de una vez: paginado en
  ~145 ms (incluye el pegado).
- Escribir con 30 ms entre teclas al final de un documento de 5 hojas y
  al inicio del de 30 hojas (donde cada tecla obliga a revisar todos los
  cortes): **0 tareas largas** (> 50 ms) en el hilo principal.
- La medición lee la posición de cada bloque una vez por cuadro
  (`requestAnimationFrame`, un solo recálculo de layout) y solo vuelve a
  pintar si cambia algún corte.

"Editor listo" −60 ms frente a la medición anterior: variación entre
sesiones (no hay cambio de arranque en esta porción). JS +8 KB (+2.6 KB
gzip).

## Cinta: pestaña Insertar, contextual Tabla, cinta temporal

| Métrica (mediana) | M05 (paginación) | Cinta |
|---|---|---|
| Arranque hasta ventana con título (3 corridas) | 50 ms | 52 ms |
| Editor listo, desde lanzamiento | 621 ms | 609 ms |
| Editor listo, desde la página | 288 ms | 282 ms |
| Working set total | 411.6 MB | 412.2 MB |
| Memoria privada total | 247.6 MB | 249.1 MB |
| CPU en reposo | 0 % | 0.02 % |
| JS del frontend (sin comprimir / gzip) | 1 626 038 B / 459 826 B | 1 644 301 B / 462 335 B |

JS +18 KB (+2.5 KB gzip): 4 iconos de filas/columnas y 7 comandos de
tabla. +1.5 MB de memoria privada: dentro de la variación entre sesiones.

## Cinta: teclas de acceso (Alt)

| Métrica (mediana) | Cinta | Teclas de acceso |
|---|---|---|
| Arranque hasta ventana con título (3 corridas) | 52 ms | 51 ms |
| Editor listo, desde lanzamiento | 609 ms | 620 ms |
| Editor listo, desde la página | 282 ms | 291 ms |
| Working set total | 412.2 MB | 410.2 MB |
| Memoria privada total | 249.1 MB | 245.8 MB |
| CPU en reposo | 0.02 % | 0 % |
| JS del frontend (sin comprimir) | 1 644 301 B | 1 649 164 B |

JS +4.9 KB. Sin trabajo en reposo: dos escuchas de teclado en la ventana
que solo comparan la tecla; las letras se miden (una lectura de
posiciones por control visible) solo mientras se muestran. Arranque
+11 ms: dentro de la variación entre corridas (609–629 ms).

## Cinta: refinamiento R01–R06

Medido en la misma sesión con el binario anterior (`c133800`) y el nuevo,
mismo equipo y el mismo estado de usuario en disco (recientes y
borradores; `measure-ready` declara "listo" con 2 documentos ya
abiertos). Medidas de otras sesiones daban 620 ms: la diferencia era de
sesión, no del código.

| Métrica (mediana) | Anterior `c133800` | Cinta refinada |
|---|---|---|
| Editor listo, desde lanzamiento (5 corridas) | 717 ms | 710 ms |
| Editor listo, desde la página | 339 ms | 337 ms |
| Arranque hasta ventana con título | 56 ms | 61 ms |
| Memoria privada total | 248.9 MB | 256.4 MB |
| — proceso de la página (renderer) | 77.5–79.5 MB | 77.7–78.1 MB |
| — proceso GPU de WebView2 | 104.5–105.9 MB | 109.1–111.5 MB |
| CPU en reposo | 0.04 % | 0.1 % |
| JS del frontend (sin comprimir) | 1 649 164 B | 1 695 472 B |
| Heap JS con 3 documentos (navegador, A/B) | 9.8 MB | 9.9 MB |
| Nodos DOM con 3 documentos (navegador, A/B) | 2 728 | 2 572 |

- Arranque: igual. Memoria: +7.5 MB, toda en el proceso GPU (rasterizado
  de la cinta más alta y de las fichas de papel); la página (JS y DOM) no
  creció y tiene menos nodos (la cinta ya no se reconstruye en cada
  tecla). JS +46 KB: ~50 comandos nuevos (estructuras, símbolos, formato),
  muestras y configuración declarativa.
- Interacción en la app nativa (`app/scripts/native-ribbon-perf.mjs`, del
  evento al segundo fotograma): cambio de pestaña 12.4 ms (máx. 14.3),
  abrir un menú 11.5 ms, cambiar de presentación 9.4 ms, tecla a pantalla
  5.6 ms con la cinta en Inicio reaccionando; 0 tareas largas escribiendo
  267 caracteres.
- `measure-ready.mjs` detectaba "cinta lista" por el botón "Nuevo
  documento", que ya no está en Inicio; ahora usa el botón Negrita
  (equivalente: cinta construida desde el registro).

## Regla de oro

El mismo archivo nativo debe abrir en todos los perfiles de hardware
soportados. Si un cómputo excede los recursos disponibles, se da un
diagnóstico explícito y alternativas razonables — nunca se cambia el
significado científico del resultado en silencio.
