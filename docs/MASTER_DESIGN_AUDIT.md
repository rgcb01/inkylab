# Auditoría del repositorio frente al documento maestro v1.0

Fecha: 2026-11-16. HEAD auditado: `e7f716c` (29 commits locales, sin
publicar). Contraste entre [MASTER_DESIGN.md](MASTER_DESIGN.md) y el
código real; cada fila cita su evidencia. Estados: **Hecho** (implementado
y probado), **Parcial**, **No iniciado**, **Discrepancia** (el código hace
otra cosa que el documento: requiere decisión, no se cambió en silencio).

## Corrección del "estado conocido, no auditado"

| El documento decía | Estado verificado |
|---|---|
| M00/M01, M02, M03 y trabajo M04 | M00–M03 cerrados; M04, M05, M06, M07 y M08 con primera porción real cada uno (PROJECT_STATUS.md). |
| 109 pruebas en D03 | **229** pruebas Playwright en 25 archivos, todas pasando (2026-11-16, tras esta auditoría), más pruebas Rust del core. |
| Working set ~398 MB, privada ~226 MB | Working set **~420 MB**, memoria privada **~256 MB** en reposo (PERFORMANCE_BUDGET.md §Cinta: refinamiento). Medición comparable ya definida: `tools/perf/measure-native.ps1` (3 corridas, árbol de procesos completo, mediana). El objetivo de 200 MB sigue sin cumplirse; la mayor parte es el piso de WebView2 (procesos browser y GPU). |
| ¿M05 ya comenzó? | Sí: tamaño y márgenes reales, paginación de vista en hojas reales, salto de página manual, zoom 25–400 % y ajustar al ancho. Faltan encabezados, pies, numeración e impresión/PDF. **Actualización**: encabezados, pies y numeración hechos (esquema 2). |

## 01 · Identidad y experiencia común

| Dirección | Estado | Evidencia / nota |
|---|---|---|
| Pluma de ave, Scientific Editorial | Hecho | BRAND_GUIDELINES.md, `tools/brand/`. |
| Lema «The open scientific suite» | Hecho (docs) | BRAND_GUIDELINES.md actualizado en esta auditoría; el anterior pasa a descriptor. |
| STIX Two Text / Plex Sans / Plex Mono | Hecho | `app/src/lib/styles/fonts.ts`. |
| STIX Two Math para notación | Discrepancia aceptada | MathLive usa sus fuentes KaTeX y no admite una fuente OpenType MATH ("cuando sea compatible": no lo es hoy). |
| Tokens de color | Parcial / Discrepancia | Coinciden: superficie app, bordes, texto, acento, selección, secundario, latón, workspace oscuro. **Difieren**: paneles claro (`#F0EFEA` frente a `#EAE8E1`), workspace claro (`#E4E2DA` frente a `#EAE8E1`), paneles oscuro (`#252B2C` frente a `#292F30`). No se cambiaron: la jerarquía actual separa panel y workspace por tono, y en el documento ambos son `#EAE8E1`. Pendiente de decisión (ADR-0006 §Pendientes). |
| Familia InkX, logos por app | No iniciado | Solo existe una aplicación. |
| Ribbon: tamaños, Phosphor 32/20/16, muestras originales | Hecho | RIBBON_SPEC.md §1, §8. |
| Pestañas de la suite | Parcial | En producción: Archivo, Inicio, Insertar, Disposición, Matemáticas, Vista + contextuales Tabla y Ecuación. Las demás no tienen funcionalidad (RIBBON_SPEC.md §10). |
| Clásico / simplificado / colapsado | Hecho | `ribbon-home.spec.ts`. |
| Densidad táctil | No iniciado | Preparada en tokens; sin modo táctil. |
| Registro central, estados accesibles, preservación de selección | Hecho | `appCommands.ts`, `ribbon-home.spec.ts`. |
| Atajos configurables | No iniciado | Atajos fijos en el registro. |
| Inicio: recientes, crear, abrir | Hecho | `Backstage.svelte`, `home-file.spec.ts`. |
| Inicio: importar, apps instaladas, gestión | Parcial | Importar de Word (`.docx`, ADR-0028), en Inicio y Archivo; sin apps instaladas ni otros importadores. |

## 02 · Cuadernos, objetos y lenguaje científico

| Dirección | Estado | Evidencia / nota |
|---|---|---|
| Documento independiente | Hecho | Un `.engnb` = un documento de flujo continuo. |
| Cuaderno / capítulos / proyecto compuesto | Parcial | Capítulos reales (marca de bloque, identidad propia, empiezan hoja nueva, delimitan alcance de cálculo; esquema 5, ADR-0008). Carpeta de proyecto con varios cuadernos (manifest.json + notebooks/); sin paquete `.siproj` ni subcarpetas además de notebooks/. |
| Configuración por página (tamaño, orientación, fondo, retícula, columnas) | Parcial | Tamaño, márgenes y orientación por documento y **por página** (ADR-0008, esquema 3); sin fondo, retícula ni columnas. |
| Páginas conceptuales frente a físicas | Parcial | Implementadas como marcas «Página nueva» con identidad y formato propio (ADR-0008, esquema 3); las físicas siguen siendo de vista. Falta la jerarquía cuaderno/capítulos. |
| Regiones libres y anotaciones | No iniciado | |
| Selección/edición anidada de bloques | Parcial | Ecuaciones, cálculos y tablas son nodos con edición interior; sin arrastrar para reordenar ni subbloques. |
| Inspector contextual | Parcial | Muestra documento, página y tipo de selección; sin propiedades científicas, dependencias ni geometría. |
| Propiedades tipadas con unidades | No iniciado | M08. |
| Perfiles visuales, paletas científicas | No iniciado | Contrato en SCIENTIFIC_VISUAL_LANGUAGE.md. |
| Bibliotecas de recursos | Parcial | Bibliotecas de símbolos por dominio (ADR-0016) y Mis figuras: dibujos propios guardados en el equipo, con búsqueda en todas (ADR-0034) y archivo para exportarlas, importarlas y compartirlas (ADR-0036). |

## 03 · Matemáticas y cálculos vivos

| Dirección | Estado | Evidencia / nota |
|---|---|---|
| Notación de presentación | Hecho | Ecuaciones en línea y en bloque (MathLive, ADR-0004), estructuras y símbolos desde la cinta. |
| Expresión evaluable | Parcial | Árbol de expresión en Rust (`expression.rs`): `+ - * / ^`, notación científica, `pi`, `e`, `sqrt`, `sin`, `cos`, `tan`, `exp`, `ln`, `log10`, `abs`. |
| Variables, alcances global/público/privado | Parcial | Variables `nombre := expr` con id de bloque estable (`sheet.rs`, ADR-0007); visibilidad de tres niveles (`Visibility`, esquema 6): privada (su propia página), pública por defecto (todo su capítulo, páginas incluidas) y global (cruza capítulos) — el más interno sombrea sin pedirlo. Referencia calificada explícita `capítulo.nombre` para nombrar la pública de otro capítulo (el título, solo si es él solo un nombre válido), sin alcanzar nunca una privada. Referencias por id: sobreviven a un renombrado o traslado del definidor, sin reasignarse nunca en silencio a otra definición distinta (ADR-0007 §2) — aprendidas en la sesión, todavía no persistidas en el archivo; la referencia calificada todavía no participa de este mecanismo. Sin subcapítulos reales. |
| Grafo reactivo, estados pendiente/obsoleto/válido/inválido | Parcial | Grafo de dependencias en orden topológico (el orden del documento no importa), ciclos como diagnóstico; se recalcula todo el documento (determinista: lo independiente no cambia). Pendiente/obsoleto visibles mientras se espera el resultado nuevo (ADR-0007 §5); sin sistemas simultáneos. |
| Unidades y dimensiones | Parcial | 7 dimensiones base SI, prefijos, unidades derivadas con nombre (`units.rs`); valor en SI, se muestra en una unidad legible con prefijo de ingeniería. Suma/resta de dimensiones distintas es diagnóstico. Sin °C/°F (cero desplazado) ni unidades imperiales. |
| Diagnósticos | Parcial | Por bloque y en el idioma de la interfaz: sintaxis, no definida, definida dos veces, nombre reservado o inválido, definición circular (con el ciclo real), depende de un error, resultado no finito. |

## 04 · Proyectos, portabilidad e InkVersion

| Dirección | Estado | Evidencia / nota |
|---|---|---|
| `.engnb`, guardado atómico, autoguardado, recuperación | Hecho | FILE_FORMAT.md, `persistence.ts`, `crashRecovery.ts`. |
| Migraciones versionadas | Parcial | Dos reales (0 → 1 y 1 → 2, encabezados y pies); `schemaVersion` sale del core de Rust. |
| Carpeta de proyecto + paquete portátil | Parcial | Carpeta con `manifest.json` y `notebooks/` (`projectFiles.ts`, ADR-0008 §4); crear, abrir y listar cuadernos reales. Sin las demás subcarpetas (`models/`, `datasets/`…), sin paquete `.siproj` ni último proyecto recordado. |
| Referencias rotas | No aplica aún | No hay referencias entre archivos. |
| PDF / impresión | Hecho (básico) | Imprimir (Ctrl+P) y Exportar a PDF vectorial al tamaño del papel, con encabezados y pies (DOCUMENT_DESIGN.md §Impresión y PDF). |
| Word (`.docx`) | Hecho | Exportar e importar (ADR-0028): formato, listas, tablas, notas, comentarios, ecuaciones editables (OMML ↔ LaTeX), imágenes y dibujos como PNG; advierte pérdidas. `word.spec.ts`. |
| LaTeX | Hecho | Exportar a un `.zip` con `main.tex` y figuras (ADR-0030): capítulos, secciones, ecuaciones con `\label`/`\eqref`, citas, notas, tablas, cajas `amsthm`, índices, página y pie. `latex.spec.ts`; compilado con pdfLaTeX. |
| Otros exportadores (ODT, HTML) | No iniciado | |
| InkVersion, comentarios, permisos | Parcial | Comentarios (ADR-0027) y control de cambios (ADR-0031) en Revisar, de ida y vuelta con Word; sin historial de versiones ni permisos. |

## 05 · Tinta, accesibilidad y dispositivos

| Dirección | Estado | Evidencia / nota |
|---|---|---|
| Ink Engine | No iniciado | Contrato de cinta Dibujar en RIBBON_SPEC.md §10. |
| Teclado, foco visible, F6, reducción de movimiento, reflow | Hecho | ACCESSIBILITY.md, `keyboard-walkthrough.spec.ts`, `layout-scaling.spec.ts`. |
| Contraste WCAG AA (axe) | Hecho | axe en claro y oscuro en todas las vistas principales. |
| Idioma declarado | **Corregido en esta auditoría** | `app.html` decía `lang="en"` con toda la interfaz en español: un lector de pantalla la leía con voz inglesa. Ahora `lang="es"`, con prueba. |
| Inglés + español, traducciones comunitarias | Parcial | Español e inglés con diccionario tipado (ADR-0009); sin traducciones comunitarias. |
| Idioma del documento separado del de la interfaz | No iniciado | El documento hereda el idioma de la interfaz. |
| Alto contraste de Windows (`forced-colors`) | Hecho | Estados por ARIA con colores del sistema; emulado en Chromium y WebView2 (ACCESSIBILITY.md). |
| Lector de pantalla | Parcial | Árbol de UI Automation nativo verificado y corregido (ecuaciones, nombres); sin escucha real con NVDA/Narrador. |
| Windows | Hecho | Verificación nativa (WebView2) en cada porción. |
| Linux, macOS, tablet, teléfono | No iniciado | La compilación web se usa solo para pruebas. |

## 06 · Suite modular y comunidad

| Dirección | Estado | Evidencia / nota |
|---|---|---|
| Tauri + Svelte + Rust | Hecho | ADR-0001. |
| Core separado (proyectos, identidades, persistencia) | Parcial | Un solo crate `engineering-core` (versión de esquema y expresiones); la persistencia vive en TypeScript (`persistence.ts`) porque solo escribe el JSON del documento. |
| Contratos mínimos de módulos | Parcial | `contract.rs`: trait `Diagnostic` compartido por `EvalError` y `SheetError`, los dos tipos de error del único motor real hoy; documentado como el patrón para un motor nuevo (M13+). Sin contratos de entrada/salida genéricos: no hay un segundo motor que confirme su forma todavía. |
| Ink Manager, Workshop, SDK | No iniciado | |
| Adaptadores a motores abiertos | No iniciado | |

## 08 · InkNote inicial: posición frente al alcance esencial

*(actualizado 2026-11-21 — la versión anterior, de 2026-11-16, quedó
congelada antes de ADR-0007/0008 y decía "no iniciado" para trabajo que
ya estaba hecho; ver la auditoría de roadmap de esa fecha.)*

| Esencial | Estado |
|---|---|
| Editor estable, estilos y bloques básicos | Parcial (sin fuentes, alineación ni buscar) |
| Cuadernos, capítulos y páginas personalizables | Parcial (capítulos y páginas reales con formato propio, ADR-0008; carpeta de proyecto con `notebooks/`; sin cuaderno como jerarquía propia ni las demás subcarpetas) |
| Guardar/abrir `.engnb` y recuperar borradores | Hecho |
| Ecuaciones, variables y unidades básicas | Hecho (ecuaciones MathLive; variables con alcances de tres niveles, referencia calificada y unidades con 7 dimensiones SI — ADR-0007, M08/M09 cerrados) |
| Cálculos vivos, alcances y diagnósticos | Hecho (grafo reactivo, pendiente/obsoleto visibles, diagnósticos bilingües — M08/M09 cerrados) |
| Tablas, gráficas y diagramas esenciales | Parcial (tablas reales con partición entre hojas y fórmulas/referencias al motor de cálculo — M10, hecho; gráfica de función con referencias a cálculos del documento y dataset de puntos propios — M11, hecho; diagrama vectorial con formas simples seleccionables y snapping a grilla/otras formas — M12, hecho; sin estadísticos ni conectores/restricciones) |
| PDF/impresión | Hecho (básico) |
| Inglés/español, temas, teclado y zoom | Hecho (ADR-0009: diccionario tipado; falta idioma del documento separado) |

## Brechas que el documento manda cerrar antes de motores especializados

*(actualizado 2026-11-27, continuación)*

1. **Paginación**: ~~encabezados, pies y numeración~~, ~~tablas largas
   entre hojas~~, ~~párrafos largos por líneas~~, ~~huérfanas/viudas y títulos
   con lo que sigue~~ (hecho, ADR-0025).
2. ~~Impresión / PDF básico~~ (hecho).
3. **Persistencia**: ~~el modelo de proyecto/cuaderno (ADR-0008)~~ (primera
   porción hecha); detección de referencias rotas cuando existan
   referencias entre archivos.
4. **Accesibilidad temprana**: ~~capa de traducción (inglés)~~,
   ~~`forced-colors`~~ (hechos); falta la prueba con lector de pantalla.
5. ~~M08–M09 con el modelo de ADR-0007~~ (cerrados 2026-11-21: variables,
   alcances de tres niveles, referencia calificada, unidades, grafo
   reactivo). ~~M10 (tablas con fórmulas y referencias reales al motor de
   cálculo)~~ (hecho 2026-11-21 — un hallazgo, no una construcción: una
   celda ya admitía un bloque de cálculo real sin ningún cambio de código,
   ver DOCUMENT_DESIGN.md §Tablas con fórmulas). **M11** (gráficas 2D) en
   progreso: ~~gráfica de función `y = f(x)`, SVG propio (ADR-0010)~~,
   ~~referenciar una variable de otro cálculo del documento (`y = R * x`,
   misma regla de alcance que `sheet.rs`)~~ y ~~dataset de puntos propios
   (marcadores, unión opcional)~~ hechas; pendiente referencia calificada
   por capítulo y por id desde una gráfica, referenciar un cálculo desde
   un dataset y gráficos estadísticos. **M12** (diagramas vectoriales) en
   progreso: ~~arquitectura (ADR-0011), primera porción (rectángulo y
   línea seleccionables, arrastre, entrada numérica exacta), segunda
   porción (snapping a grilla) y tercera porción (snapping a otras
   formas)~~ hechas; pendiente snapping a ángulos notables, conectores,
   restricciones y cotas con unidad real.
