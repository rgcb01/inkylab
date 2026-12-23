# Roadmap maestro

Cada milestone se expande en sub-milestones y criterios de aceptación
concretos cuando se empieza a trabajar en él (ver skill `milestone-workflow`).
Este roadmap se ajusta cuando la evidencia técnica lo requiere, registrando la
justificación aquí y/o en un ADR.

| Milestone | Nombre | Entregable central |
|---|---|---|
| M00 | Definición del proyecto | Arquitectura, requisitos, licencias, factibilidad, referencias de diseño, metodología de benchmarking, plan |
| M01 | Fundación del repositorio | Workspace Rust, frontend, shell Tauri, CI, formato/lint, comandos de build, pruebas iniciales |
| M02 | Sistema de diseño profesional | Tokens, iconos, botones, menús, ribbons, tooltips, diálogos, navegación por teclado, primitivas de UI |
| M03 | Workspace de la aplicación | Pestañas de documento, comandos de archivo, navegación, inspector de propiedades, barra de estado, paneles |
| M04 | Motor de documentos | Modelo estructurado, integración del editor, rich text, transacciones, historial, portapapeles, selección |
| M05 | Layout de página profesional | Formatos de página, reglas, márgenes, paginación, encabezados/pies, numeración, impresión |
| M06 | Persistencia local | Archivos portables, abrir/guardar, autoguardado, recuperación ante fallos, almacenamiento, migraciones |
| M07 | Autoría matemática | Editor visual de ecuaciones, entrada LaTeX, AST matemático, notación, ecuaciones inline/display |
| M08 | Motor de expresiones científicas | Variables, definiciones, evaluación, unidades, análisis dimensional, diagnósticos |
| M09 | Documentos reactivos | Grafo de dependencias, recómputo incremental, caché, detección de ciclos, cancelación |
| M10 | Tablas profesionales | Tablas enriquecidas, datasets científicos, fórmulas y referencias |
| M11 | Graficación científica | Gráficos 2D, funciones, datasets, gráficos estadísticos, personalización |
| M12 | Motor de diagramas vectoriales | Geometría, selección, transformaciones, snapping, conectores, propiedades, serialización |
| M13 | Ingeniería eléctrica | Componentes de circuito semánticos, conectividad, resolución básica validada, visualización |
| M14 | Mecánica de ingeniería | Diagramas de cuerpo libre, sistemas de fuerzas, reacciones, vigas, cálculos de estática validados |
| M15 | Cómputo numérico | Álgebra lineal, métodos numéricos, sistemas de ecuaciones, infraestructura de solvers |
| M16 | Expansión de módulos científicos | Termodinámica, fluidos, control, óptica, química, materiales |
| M17 | Ingeniería de semiconductores | Diagramas de dispositivo, capas, bandas, procesos, integraciones computacionales validadas donde existan |
| M18 | Publicación profesional | Pies de figura, referencias, bibliografía, estilos de documento, fidelidad de impresión, exportación |
| M19 | Laboratorio computacional | Controles interactivos, experimentos, comparación de escenarios, calculadoras reutilizables |
| M20 | Visualización avanzada | Visualización 3D, graficación avanzada, renderizado de datasets grandes |
| M21 | Arquitectura de extensiones | Interfaces de extensión, contratos de validación, SDK, aislamiento de módulos |
| M22 | Cómputo headless | Evaluación por CLI, ejecución nativa, flujos reproducibles, interfaces de ejecución remota opcional |
| M23 | Compatibilidad multiplataforma | Verificación en Windows, macOS, Linux y navegador |
| M24 | Rendimiento y escalabilidad | Profiling, optimización de memoria, stress tests, perfiles de hardware, líneas base de regresión |
| M25 | Hardening de release | Seguridad, accesibilidad, recuperación, empaquetado, instalación, migración, documentación, RCs |
| M26 | Versión 1.0 | Release solo tras implementar, verificar y documentar el alcance funcional acordado |

## Agrupación de entregas (documento maestro v1.0, ADR-0006)

No renumera los milestones: los ordena en entregas con una puerta de salida
cada una. Un milestone no se da por completado sin evidencia actual del
código y sus pruebas.

`Tamaño` es el esfuerzo relativo esperado de la entrega (S/M/L/XL — no un
plazo de calendario: este proyecto no tiene fechas fijas), para calibrar
qué tan grande es cada paso frente a los demás (M00–M09 son fundacionales
y chicos frente a M13–M20, que son motores de dominio completos).
`Estado` es una foto rápida; el detalle vivo, por milestone individual,
vive en [PROJECT_STATUS.md](PROJECT_STATUS.md) §Milestone actual.

| Hitos | Entregable y puerta de salida | Tamaño | Estado (2026-11-28) |
|---|---|---|---|
| M00–M03 | Arquitectura, fundación, sistema de diseño y workspace. Comandos, temas y shell verificables. | S | Hecho |
| M04–M06 | Motor documental, paginación/zoom, persistencia. Guardado y recuperación sin pérdidas. | M | **Hecho — M04, M05 y M06 cerrados** |
| M07–M09 | Autoría matemática, unidades y grafo reactivo. Alcances, errores y actualización selectiva (ADR-0007). | M | **Hecho — M07, M08 y M09 cerrados** |
| M10–M12 | Tablas, gráficas y diagramas vectoriales. Contenido científico editable y exportable. | L | Parcial — **M10 hecho** (fórmulas/referencias en tablas); **M11 en progreso** (función con referencias a cálculos, dataset de puntos propios, personalización y gráfico de barras hechos; dispersión con regresión pendiente); **M12 en progreso** (arquitectura, formas simples seleccionables, snapping a grilla/otras formas/ángulos y conectores hechos; sistema único de dibujo con bibliotecas Estática, Dinámica, Eléctrica, Control y Termodinámica hecho — ADR-0016; conectores con codos a 90°, etiqueta y ruteo que esquiva formas, selección múltiple, copiar/pegar, alinear, orden, grupos, estilo de texto, exportar como imagen, pegado, guías de alineación, tamaño del lienzo, curvas, giro libre, zonas sombreadas, trazo y relleno, área de ciclo y plantillas hechos) |
| M13–M15 | Electrónica, mecánica y métodos numéricos. Casos de referencia por dominio. | XL | Parcial — **M13 implementado** (esquemático semántico, resolución serie DC/AC/estado-estable-reactivo, análisis nodal general para ramas en paralelo y varias fuentes, snapping, accesibilidad por teclado y guía visual de enganche; falta la validación nativa en Windows de la última porción para cerrarlo formalmente). **M14 empezado**: cuerpo libre de una barra rígida con reacciones calculadas en Rust, cargas distribuidas y diagramas de cortante y momento (ADR-0015). M15 sin empezar |
| M16–M17 | Módulos e ingeniería de semiconductores. Prueba real de instalación independiente. | XL | Pendiente |
| M18–M20 | Publicación, laboratorio y visualización avanzada, priorizando lo útil. | L | Pendiente |
| M21–M23 | Extensiones, CLI/headless y multiplataforma. SDK y paquetes versionados. | L | Pendiente |
| M24–M26 | Rendimiento, release y 1.0. Aceptación, migración y distribución reproducible. | M | Pendiente |

Ajustes adoptados: los contratos mínimos de módulos y la separación del
Core se preparan desde ya (con el primer servicio compartido de ADR-0007),
aunque M16 siga siendo la implementación modular avanzada; **PDF básico y
accesibilidad (incluida la traducción al inglés) entran temprano**; la
publicación avanzada queda en M18.

## InkNote inicial (primera entrega pública útil)

Distinta de M26/1.0. Alcance esencial: editor estable con estilos y bloques
básicos; cuadernos, capítulos y páginas personalizables (ADR-0008);
`.engnb` con recuperación; ecuaciones, variables y unidades básicas;
cálculos vivos con alcances y diagnósticos (ADR-0007); tablas, gráficas y
diagramas esenciales; PDF/impresión; inglés/español, temas, teclado y zoom.
Criterios de aceptación en MASTER_DESIGN.md §08. Posición actual frente a
este alcance: MASTER_DESIGN_AUDIT.md §08.

### Backlog ordenado (2026-11-16)

1. ~~M05: encabezados, pies y numeración~~ — hecho (esquema 2,
   DOCUMENT_DESIGN.md §Encabezados y pies).
2. ~~M05: impresión / PDF básico~~ — hecho (DOCUMENT_DESIGN.md
   §Impresión y PDF).
3. Accesibilidad temprana: ~~`forced-colors`~~, ~~árbol de UI
   Automation~~ y ~~interfaz en inglés (ADR-0009)~~ hechos; pendiente la
   escucha real con NVDA/Narrador.
4. ADR-0008 (aceptado el 2026-11-17): ~~páginas conceptuales con formato
   propio y orientación (`schemaVersion` 3)~~, ~~capítulos
   (`schemaVersion` 5)~~ y ~~carpeta de proyecto (manifest.json +
   notebooks/, primera porción)~~ hecho; pendientes las demás subcarpetas
   del documento maestro, el paquete `.siproj` y recordar el último
   proyecto abierto.
5. ~~M08–M09 con ADR-0007 (aceptado el 2026-11-17)~~ — hecho: variables en
   un documento, grafo y diagnósticos; unidades y dimensiones; alcances
   por capítulo; estados pendiente/obsoleto visibles; referencias
   guardadas por id; contratos mínimos del Core; visibilidad "pública"
   intermedia (por página); referencia calificada explícita (`capA.V`).
   Pendiente, fuera de este punto: subcapítulos reales y mutabilidad
   `constante | variable` (ver ADR-0007).
6. M05 **cerrado formalmente** (2026-11-28, ver PROJECT_STATUS.md):
   ~~partir tablas largas entre hojas por filas~~, ~~repetir el
   encabezado de una tabla partida~~, ~~partir párrafos largos por
   líneas~~ y ~~reglas horizontal/vertical~~ hecho (un párrafo de 2 líneas
   nunca se parte, a propósito — evita la huérfana/viuda exacta; las
   reglas reflejan la hoja del cursor, no la del scroll). Pendiente,
   deliberadamente fuera del cierre: el resto de huérfanas/viudas (un
   párrafo de 3+ líneas puede dejar 1 sola línea de un lado — intento
   revertido y documentado en PROJECT_STATUS.md, bug real no
   diagnosticado).
7. M07 **cerrado formalmente** (2026-11-28, ver PROJECT_STATUS.md):
   ecuaciones visuales (MathLive) y **AST matemático real** — traductor
   LaTeX → el mismo `Expr` del motor de cálculo de M08, en vez de un
   segundo AST paralelo (ADR-0012); una revisión final de toda la rama
   encontró y corrigió un bug Critical real (profundidad del índice de
   `\sqrt[...]` descartada). Pendiente, deliberadamente fuera del
   cierre: `\pm`, más de un `=`, unidades en una ecuación LaTeX, bases de
   log ≠ 10, y toda integración visual (el comando de Tauri existe y está
   probado, pero nada en el frontend lo llama todavía).
8. **Siguiente tramo** (decidido con el usuario, 2026-11-21): con M08–M09
   cerrados, pasar a M10–M11 en vez de seguir profundizando el modelo de
   cálculo — mostrar valor de dominio demostrable.
   - ~~**M10**: tablas con fórmulas y referencias reales al motor de
     cálculo~~ — hecho: era un hallazgo, no una construcción (una celda ya
     admitía un bloque de cálculo real sin ningún cambio de código, ver
     DOCUMENT_DESIGN.md §Tablas con fórmulas). Pendiente, fuera de esta
     porción: Tab dentro del campo de un cálculo, prueba dedicada de
     paginación de filas con cálculo, copiar/pegar.
   - **M11**: graficación 2D de funciones y datasets. ~~Primera porción
     (gráfica de `y = f(x)`, SVG propio, ADR-0010)~~, ~~segunda porción
     (referenciar una variable de otro cálculo del documento, misma regla
     de alcance que `sheet.rs`)~~, ~~tercera porción (dataset de puntos
     propios, marcadores con unión opcional)~~, ~~cuarta porción
     (personalización: título, etiquetas de eje, color, viewBox
     dinámico)~~ y ~~quinta porción (gráfico de barras, línea base en 0,
     eje categórico)~~ hechas; pendiente: referencia calificada por
     capítulo y referencias por id desde una gráfica, referenciar un
     cálculo desde un dataset o un gráfico de barras, dispersión con
     regresión lineal, número de muestras configurable, ticks
     intermedios reales (ver ADR-0010 §Pendiente).
   - **M12**: motor de diagramas vectoriales. Arquitectura decidida,
     ~~primera porción (rectángulo y línea seleccionables, arrastre con
     vista previa, entrada numérica exacta, undo/redo)~~, ~~segunda
     porción (snapping a grilla durante el arrastre)~~, ~~tercera porción
     (snapping a esquinas/extremos de otras formas)~~, ~~cuarta porción
     (conectores entre formas: botón "Conectar" + dos clics, recortados
     en el borde de cada forma, recalculados en cada render, borrado en
     cascada)~~, ~~quinta porción (manijas de extremo de una línea y
     snapping a ángulos notables cada 45°)~~ y ~~sexta porción
     (redimensionar un rectángulo con 8 manijas, esquina/borde, volteo
     seguro sin tamaño negativo)~~ hechas (ADR-0011); pendiente enganchar
     un borde al borde de otra forma, guía visual de enganche, arrastrar
     desde el borde para crear un conector, restricciones, cotas con
     unidad real, más formas, integración con el inspector de propiedades
     (ver ADR-0011 §Pendiente).
   - **M13**: ingeniería eléctrica. ~~Primera porción (modelo esquemático:
     nodo `circuit` independiente de los diagramas de M12 por tener
     terminales fijos en vez de formas libres; resistencia y fuente con
     símbolo ANSI, rotación en pasos de 90°; cable entre terminales que
     nunca guarda sus propias coordenadas, solo referencias que se
     resuelven en cada render; el valor de cada componente es una
     variable real del documento evaluada por el mismo motor
     `evaluate_sheet` que los cálculos, heredando alcance por
     capítulo/página sin cambio de esquema)~~ y ~~segunda porción
     (resolución de circuito serie: ley de Ohm cuando el esquemático
     forma una única malla con exactamente una fuente, vía un
     union-find de terminales en el nuevo módulo puro
     `engineering_core::circuit`; cualquier otra topología —abierta,
     corto, rama paralela, más de una fuente, sin fuente, unidad
     incompatible— es diagnóstico explícito, nunca un número
     incorrecto)~~ y ~~tercera porción (snapping entre componentes: al
     arrastrar uno, se engancha exacto a la terminal de otro cercano
     dentro de un radio, ganando sobre la grilla — mismo criterio que
     M12)~~, ~~cuarta porción (accesibilidad por teclado: cada forma es
     recorrible con Tab/Mayús+Tab, Enter/Espacio sobre un terminal
     enfocado crea o cierra un cable, foco por teclado y selección por
     mouse comparten el mismo estado — mismo hueco que M12 todavía deja
     pendiente)~~ y ~~quinta a novena porción (punto de unión IEEE 315
     donde 3+ cables comparten terminal; capacitor, inductor y fuente AC
     con el mismo modelo de dos terminales, sin resolución en
     `solve_series` — diagnóstico explícito, nunca un número incorrecto;
     comandos de circuito/diagrama movidos de su barra inline a dos
     pestañas contextuales nuevas de la cinta, "Circuito" y "Diagrama",
     mismo patrón que Tabla/Ecuación)~~ y ~~décima porción (tierra/
     referencia: una sola terminal, sin nombre ni valor propio, excluida
     de `solve_circuits` sin cambios en Rust — ya no está en la lista
     blanca de `kind`s que arma `documentSheet.ts`; símbolo IEEE 315/
     ANSI Y32.2 — última pieza para el Ejemplo A completo de
     PRODUCT_VISION.md)~~ y ~~décima-primera porción (rotulado automático
     — letra fija por tipo, fuente DC y AC comparten contador de "V",
     sin colisión con nombres ya en uso; e integración con el Inspector
     global — Nombre/Valor/X/Y de la forma seleccionada se editan en
     `PropertiesInspector.svelte`, nunca más en una franja propia dentro
     del bloque, mismo criterio que tabla/imagen/cálculo)~~ y
     ~~décima-segunda porción (resolución real de capacitor/inductor/
     fuente AC en un lazo — análisis fasorial, `solve_series_ac` nuevo y
     separado de `solve_series`; la fuente AC gana un campo propio
     "Frecuencia"; impedancia compleja por tipo, suma en serie,
     resultado mostrado como magnitud ∠ fase; solo cuando la única
     fuente del lazo es AC)~~ y ~~décima-tercera porción (guía visual al
     enganchar un cable a un terminal — anillo resaltado durante el
     arrastre de un componente mientras cae dentro del radio de enganche
     de otra terminal, nunca después de soltar; resaltado por hover de
     una terminal en modo "Cable" antes del clic)~~ y ~~décima-cuarta
     porción (resolución de estado estable DC con capacitor/inductor
     presente, sin fuente AC — `solve_series_dc_steady_state` nuevo y
     separado; inductor como cable ideal, capacitor bloquea DC por
     completo; acotado a 0 o 1 capacitor)~~ y ~~décima-quinta porción
     (análisis nodal modificado para ramas en paralelo y varias fuentes,
     DC y AC, con un solver lineal mínimo propio que M15 podrá
     reemplazar)~~ hechas (ADR-0014); pendiente: validación nativa en
     Windows de la décima-quinta porción, superposición DC+AC y
     frecuencias mixtas (ver ADR-0014 §Pendiente).

9. **Fase Word** (decidido con el usuario, 2026-11-29: "termina la fase de
   word" — cerrar los huecos de paridad con Word documentados en
   RIBBON_SPEC.md §9): ~~Buscar/Reemplazar (ADR-0013)~~, ~~tipografía y
   formato de párrafo (B01/B02)~~, ~~portapapeles enriquecido (B03)~~,
   ~~imágenes/hipervínculos (B04)~~ y ~~estilos y plantillas (B05)~~ hechos
   (ver PROJECT_STATUS.md §Milestone actual — fusionados en 28 PRs el
   2026-11-30, CI verde, verificación local 456 Playwright/152 Rust);
   pendiente, sin pieza siguiente elegida todavía: comentarios, notas al
   pie, revisión ortográfica, importar `.docx`, atajos configurables,
   Ink. Validación nativa real (WebView2, portapapeles, impresión) de
   B01–B05 sigue pendiente — ver PROJECT_STATUS.md.

Más allá de M26: mantener un roadmap de capacidades avanzadas post-1.0 en vez
de pretender que toda simulación científica posible ya está implementada.

## Siguiente tramo — estabilización e InkNote Alpha (2026-11-29)

PR #2 fusionado: estabilización de las pruebas de paginación y
persistencia con 540 pruebas aprobadas; comprobación nativa y benchmarks
aún pendientes. B02 en rama dependiente de B01: alineación, interlineado,
sangría izquierda y primera línea; esquema 10, CI pendiente.
B04.1 en rama dependiente de B03: imágenes locales embebidas, ancho por
presets y esquema 11; manijas, pies, enlaces y verificación pendientes.
B03 en rama dependiente de B02: normalización de HTML del portapapeles,
lectura enriquecida cuando esté disponible y fallback de texto nativo.
B01 en revisión: familias locales, tamaños, colores,
resaltado y super/subíndice; esquema 9. No se cierra B01 hasta validar
edición, migración, guardado, reapertura e impresión.

El PR #1 ya está fusionado en `main`: ecuaciones MathLive en bloque
optativas en el grafo de cálculo, esquema 8, Buscar/Reemplazar robusto
y normalización del formato de CI. El primer CI de main fue exitoso,
con una prueba de Carta intermitente. Prioridad propuesta:

1. Estabilizar la paginación y verificar migración 7 → 8 y guardado/reapertura;
   validar en Windows nativo y medir MathLive/búsqueda en documentos grandes.
2. Fase Word: formato de fuente y párrafo, portapapeles enriquecido,
   imágenes y vínculos; diferir mejoras avanzadas según uso.
3. M10: navegación de cálculos en tablas, copiar/pegar rangos y datasets
   con unidades, referencias y conexión a gráficas.
4. M11: regresión lineal, series, ejes y datos reactivos; corregir la
   ambigüedad de coma decimal.
5. M12: manijas de rectángulo, más formas, cotas y restricciones.
6. InkNote Alpha: cuaderno usable de principio a fin, persistencia,
   impresión y accesibilidad verificadas. Ink básico como línea
   transversal; motores especializados M13+ después de la base.

Subdivisión orientativa; no modifica los criterios formales de M00–M26.

## Reanudación de M10 (2026-11-30)

Fase B integrada: PR #3–#12 fusionados, main 6af0551, CI 46376709415
aprobado (421 Playwright y 143 Rust). Verificación nativa e impresión
pendientes. M10 ya admite fórmulas dentro de celdas; no reconstruir el
motor de cálculo ni las tablas.

Orden de ampliación:
1. M10.1: navegación desde campos de cálculo y pruebas de paginación.
2. M10.2: copiar/pegar rangos, preservación de fórmulas y referencias.
3. M10.3: datasets científicos, metadatos de columnas y unidades.
4. M10.4: conexión de datasets a gráficas reactivas, validación y
   cierre del tramo antes de retomar M11.

Estos subhitos son una propuesta de implementación, no un nuevo
alcance de release ni un plazo de calendario.

## Estado

Ver [PROJECT_STATUS.md](PROJECT_STATUS.md) para el milestone activo real y su
progreso verificado.
