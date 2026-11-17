# Scientific Ink — Master Design Document · v1.0

*The open scientific suite.*

16 de noviembre de 2026 · Línea base de diseño conceptual. Documento
aportado por el usuario; se conserva aquí como referencia. Su relación con
las reglas del repositorio está en [ADR-0006](adr/0006-master-design-baseline.md)
y el contraste con el código real en
[MASTER_DESIGN_AUDIT.md](MASTER_DESIGN_AUDIT.md).

## Propósito

Scientific Ink es una plataforma científica abierta, modular y local-first
para escribir, calcular, diseñar, experimentar y publicar. Su unidad central
es el proyecto científico: documentos, variables, modelos, datos y
resultados relacionados mediante identidades semánticas estables. La
primera aplicación es InkNote; las demás forman una visión de expansión, no
un requisito para lanzar la primera versión.

### Principios no negociables

- **Open source**: núcleo, aplicaciones oficiales y bibliotecas esenciales
  gratuitas y abiertas; formatos documentados y libertad de migración.
- **Data-driven**: propiedades, componentes, materiales, plantillas y
  unidades descritos mediante datos estructurados, no código rígido por cada
  elemento.
- **Community-driven**: científicos y desarrolladores pueden ampliar el
  ecosistema; procedencia y validación científica no son equivalentes.
- **Local-first**: trabajo offline, archivos del usuario, sin cuenta ni
  suscripción obligatorias; sincronización opcional.
- **Modular y ligero**: instalar y ejecutar solo lo necesario; ningún módulo
  pesado obligatorio para leer o escribir.
- **Rigor científico**: unidades, trazabilidad, diagnósticos, precisión y
  reproducibilidad por encima de la estética o el rendimiento aparente.

### Cómo utilizar este documento

Consolida las 17 direcciones generales aprobadas. No certifica que estén
implementadas. Los detalles de arquitectura y criterios de entrega aquí
propuestos son puntos de partida sujetos a auditoría del repositorio. Las
especificaciones de cada aplicación especializada y el protocolo de
interconexión permanecen pospuestos. No sustituye los contratos de datos ni
las pruebas técnicas.

Estatus: diseño general cerrado; alcance de primera versión recomendado;
implementación por verificar.

## 01 · Identidad y experiencia común

### Marca y sistema visual

Scientific Editorial combina el carácter de una libreta científica,
tipografía editorial, claridad suiza y herramientas de ingeniería. La marca
principal conserva la pluma de ave original (no un plumín metálico). El
lema de producto es «The open scientific suite»; «Write, calculate, design
and publish» puede funcionar como descriptor. Usar STIX Two Text para marca
y títulos, IBM Plex Sans para interfaz, IBM Plex Mono para código y STIX Two
Math para notación cuando sea compatible.

| Token | Claro | Oscuro |
|---|---|---|
| Superficie app | #F6F5F0 | #202526 |
| Papel / documento | #F8F7F3 / #FFFFFF | Según documento |
| Paneles | #EAE8E1 | #292F30 |
| Workspace | #EAE8E1 | #171B1C |
| Bordes | #D5D6D0 | #414B4D |
| Texto | #263238 | #E5E7E2 |
| Acento | #315D70 | #8CBCC6 |
| Selección | #DCE8E9 | #354F56 |
| Secundario | #59665F | #A5B0AA |
| Latón | #A38D65 | #C4AB7E |

La familia InkX utiliza símbolos y acentos diferenciados con proporciones,
composición y lenguaje comunes. Los nombres de trabajo están aprobados como
dirección; los logotipos finales, colores de cada app y disponibilidad legal
todavía requieren cierre.

### Interfaz y ribbons

Estuche de instrumentos científicos: superficies sobrias, bordes finos,
radios de 2–4 px, sin ornamentación gratuita. Phosphor Light 32 px para
herramientas grandes, Regular 20 px para pequeñas y 16 px compactas;
ejemplos matemáticos y técnicos originales donde un icono genérico no
comunica la acción.

Tabs: File, Home, Insert, Draw, Design, Layout, Mathematics, Engineering,
Data, Simulation, References, Review y View. Tabs contextuales para
ecuaciones, tablas, circuitos y figuras. Ribbon clásico (96–112 px de
cuerpo), simplificado (40–48 px) y colapsado; densidad táctil con objetivos
de interacción amplios. Registro central de comandos, atajos configurables,
estados accesibles y preservación de selección. Mostrar solo herramientas
disponibles, no funciones simuladas.

Inicio: biblioteca de recientes, crear/abrir/importar, aplicaciones
instaladas y acceso a gestión. Las apps también deben poder abrirse
directamente sin launcher obligatorio.

## 02 · Cuadernos, objetos y lenguaje científico

### Documento abierto y personalizable

Documento independiente, cuaderno o proyecto compuesto. Un cuaderno admite
capítulos, páginas, regiones y bloques anidados. Cada página puede tener
tamaño, orientación, márgenes, fondo, retícula, tipografía, columnas y
regiones propios. Herencia propuesta: aplicación → cuaderno → sección →
página → región → objeto, con overrides explícitos. Las plantillas son
puntos de partida editables, nunca límites de personalización.

Combinar flujo estructurado de texto con regiones libres y anotaciones.
Distinguir páginas conceptuales explícitas de páginas físicas generadas por
paginación; definir esta relación antes de cambiar el modelo existente.
Mantener separación entre apariencia del editor y presentación impresa.

### Objetos semánticos y edición anidada

- Un clic: seleccionar el bloque; arrastrar: moverlo o reordenarlo según el
  contexto. Doble clic: editar su interior. Los bloques pueden contener
  subbloques y componentes sin duplicar su identidad.
- Inspector contextual: apariencia, geometría, propiedades científicas,
  dependencias y metadatos. Selección, puertos, anclajes y restricciones
  coherentes.
- Los componentes tienen propiedades tipadas y unidades compatibles. Una
  resistencia acepta Ω, kΩ o MΩ, pero no Hz. Las conexiones y referencias
  permanecen estables al mover elementos dentro de su ámbito.
- Separar representación ilustrativa, paramétrica y computacional; un
  dibujo no es automáticamente un modelo simulable. Cualquier conversión
  requiere información suficiente.

### Lenguaje visual científico

Representación vectorial editorial con perfiles Editorial, Publication,
Blueprint y Dark Engineering. Grosor de línea jerárquico, retículas
configurables, símbolos adecuados a cada disciplina, modelo independiente
de su estilo. Usar vistas simbólicas, ilustrativas o físicas cuando sean
válidas. En gráficas, paletas científicas independientes de la marca (p.
ej., Okabe–Ito, viridis o cividis), patrones y marcadores redundantes, ejes
y unidades explícitos, contraste y legibilidad en impresión.

### Bibliotecas de recursos

Núcleo esencial instalado; catálogos de matemáticas, física, electrónica,
mecánica, materiales, semiconductores, fluidos, química y otros dominios
descargables. Cada recurso conserva versión, licencia, fuente, condiciones
de validez, dependencias y compatibilidad. Las bibliotecas pueden ser
locales, oficiales o comunitarias. La etiqueta oficial expresa procedencia
o curaduría, no prueba de exactitud científica.

## 03 · Matemáticas y cálculos vivos

### Modelo matemático

Distinguir notación de presentación, definición de variables, expresión
evaluable, ecuación o sistema a resolver y salida simbólica. El usuario no
necesita programar para escribir matemáticas. Ejemplo: `R := 1 kΩ;
C := 100 μF; τ := R·C; τ = 100 ms`. Una ecuación impresa no se ejecuta sin
intención explícita. Los resultados son objetos referenciables y pueden
alimentar tablas, modelos y gráficas.

| Visibilidad | Alcance |
|---|---|
| Global | Todo el proyecto, incluidos sus cuadernos. |
| Pública | Capítulo propietario y sus descendientes. |
| Privada | Ámbito local elegido: página, subcapítulo o bloque. |

Separar visibilidad de mutabilidad: una constante puede tener cualquiera de
los tres alcances. Ejemplo: un libro define f = 60 Hz globalmente; capítulo
A define V = 12 V, capítulo B V = 120 V. Cada ejercicio define su propia R
sin colisiones. La variable local puede ocultar una homónima de alcance
superior; el inspector debe revelar qué definición se está usando.
Propuesta técnica: referencias calificadas explícitas y vínculos por ID;
evitar reasignación silenciosa al mover o renombrar. Las referencias no
pueden violar visibilidad privada.

### Motor de dependencias

Grafo reactivo compartido: cada objeto declara entradas y salidas.
Recalcular únicamente los descendientes afectados, independientemente del
orden visual. Detectar ambigüedades y ciclos; los sistemas simultáneos
intencionales se resuelven mediante un solver, no un ciclo reactivo
accidental. Permitir ejecución manual, cancelación y estados de resultados
pendientes, obsoletos, válidos o inválidos. Una simulación pesada no debe
iniciarse por cada tecla.

### Rigor y extensibilidad

Unidades y dimensiones nativas, conversiones compatibles, temperaturas
absolutas frente a diferencias, precisión almacenada independiente de
formato, resultados exactos/aproximados diferenciados. Diagnósticos claros
para dimensiones incompatibles, variable indefinida, dominio inválido o
falta de convergencia. Motores simbólicos, numéricos, álgebra lineal,
estadística y solvers especializados comparten contratos de entradas,
resultados y diagnósticos; los motores avanzados son opcionales.

Prueba de aceptación propuesta: dos capítulos con V y R repetidos producen
resultados independientes; modificar una global actualiza solo sus
dependientes; una unidad incompatible genera diagnóstico; guardar, cerrar y
reabrir conserva las referencias.

## 04 · Proyectos, portabilidad e InkVersion

### Organización y persistencia

Proyecto → cuadernos → capítulos → páginas → regiones → bloques →
componentes. Los niveles son opcionales. Un proyecto puede contener modelos
independientes, datasets, simulaciones, publicaciones, assets y
bibliotecas. Al insertar un recurso: vincular al original, duplicar de
forma independiente o capturar una versión inmutable. Las publicaciones
conservan la versión exacta de los resultados que citan.

Formato híbrido aprobado: carpeta abierta para trabajar y paquete portátil
para intercambiar. Propuesta de organización: manifiesto, lockfile de
bibliotecas, notebooks/, models/, datasets/, simulations/, publications/,
assets/ y references/. Mantener compatibilidad y migración del formato
.engnb existente; la extensión .siproj es solo propuesta. Guardado atómico,
recuperación, migraciones versionadas y detección de referencias rotas son
criterios técnicos recomendados.

### Importación y exportación

Paquete completo, ligero (referencias a dependencias) o reproducible
(entradas, versiones, parámetros y resultados). Incluir todos los recursos
necesarios que se puedan redistribuir; informar faltantes, licencias y datos
externos. Importar debe reconstruir las relaciones originales; no ejecutar
extensiones desconocidas automáticamente.

| Salida | Dirección |
|---|---|
| Nativa | Proyecto y cuaderno editables; conservar semántica. |
| PDF / impresión | Páginas, capítulos o cuadernos; fondo opcional, figuras vectoriales. |
| DOCX / ODT / LaTeX | Texto, ecuaciones y figuras compatibles; advertir pérdidas. |
| HTML / EPUB / Markdown | Publicación e intercambio futuro. |
| SVG / PNG / TIFF / CSV / JSON / XLSX | Figuras y datos según necesidad. |
| IPYNB / SPICE / STEP / STL / DXF | Interoperabilidad futura según módulos. |

### InkVersion y colaboración

Historial local y puntos de restauración separados del autosave. Ramas para
variantes científicas, comparación semántica de ecuaciones, valores, modelos
y resultados; Git interoperable sin exigir comandos. Comentarios anclados a
objetos, propuestas de revisión y permisos de
propietario/editor/colaborador/revisor/lector. Sincronización y coedición en
tiempo real son etapas futuras optativas; no implican nube obligatoria.
Conflictos de modelos y datasets necesitan estrategias adicionales, no un
merge textual automático.

## 05 · Tinta, accesibilidad y dispositivos

### Ink Engine

Escritura libre en páginas, bloques de tinta anidados y anotaciones
ancladas a contenido. Trazos vectoriales con ID, instrumento, color,
opacidad, ancho, puntos, presión/inclinación/tiempo cuando estén
disponibles, transformación y capa. Plumas, lápices, pinceles y
resaltadores data-driven, presets editables y compartibles. Lazo, borrador
de trazo o parcial, agrupación, rotación, escala y bloqueo. Capas de papel,
contenido, escritura y anotaciones; exportación vectorial cuando sea
posible.

Regla, compás, escuadra, transportador y curvas con escala física y medidas
exactas. Stylus escribe, dedo desplaza y gestos permiten zoom; configurable
según equipo, con rechazo de palma cuando el hardware lo permita.
Reconocimiento futuro de texto, ecuaciones, geometrías y circuitos:
opcional, editable, confirmado y no destructivo. Renderizado de baja
latencia y conservación de tinta fuente.

### Accesibilidad e internacionalización

Inglés y español inicialmente; archivos de traducción comunitarios. Idioma
de interfaz separado del documento. Preferencias regionales de separador
decimal, unidades y papel cambian presentación, no magnitud física. Alto
contraste, tamaños/escalado configurables, atajos, navegación por teclado,
foco visible, reducción de movimiento, lectores de pantalla y gráficos que
no dependan solo del color. WCAG 2.2 AA donde aplique como objetivo
verificable, no certificación actual.

| Plataforma | Experiencia prevista |
|---|---|
| Windows | Primera plataforma; escritorio completo, ribbons, paneles y ventanas. |
| Linux / macOS | Escritorio posterior; verificar motores y empaquetado por plataforma. |
| Tablet | Lápiz y tacto prioritarios, herramientas flotantes, inspectores bajo demanda; adaptación con teclado/mouse. |
| Teléfono | Biblioteca, lectura, captura de mediciones/fotos, notas y cálculos rápidos. |

Formatos comunes y sincronización opcional; disponibilidad modular por
plataforma. No forzar paridad inicial ni motores pesados en teléfono. El
hardware modifica la capacidad de ejecución, no la exactitud científica de
una operación ya soportada.

## 06 · Suite modular y comunidad

### Familia InkX

| Aplicación | Responsabilidad prevista |
|---|---|
| InkNote | Documentos, cuadernos, bloques y cálculos vivos. |
| InkMath | Matemáticas simbólicas y numéricas avanzadas. |
| InkDesign | Diseño científico y geometría 2D/3D. |
| InkSim | Configuración y ejecución de simulaciones. |
| InkData | Datos, estadística y gráficas. |
| InkLab | Experimentos, protocolos y mediciones. |
| InkPublish | Publicación editorial y científica avanzada. |
| InkWrite | Escritura libre y stylus. |
| InkView | Lectura y visualización ligera. |

Ink Manager administra instalación, actualizaciones y módulos. InkVersion e
Ink Workshop son capacidades transversales, no apps obligatorias. Una
instalación mínima puede ejecutar una sola app; una estación de trabajo
puede abrir varios proyectos y ventanas. Ninguna app especializada debe
depender de InkNote solo para arrancar.

Arquitectura orientativa: plataforma (Tauri/Svelte/TypeScript + Rust), Core
de proyectos/identidades/persistencia, servicios científicos compartidos,
engines opcionales, aplicaciones y ecosistema. Carga diferida, cachés
acotadas, cancelación y aislamiento de solvers. El diseño concreto de
comunicación, concurrencia y propiedad de recursos entre apps queda
pospuesto. Probar independencia modular con una segunda app pequeña antes de
multiplicar productos.

### Ink Workshop e Ink SDK

Catálogo público gratuito con descarga sin cuenta obligatoria, instalación
local, uso offline, versiones fijadas y rollback. Ink Creator permite
contribuir sin programar; SDK para extensiones y solvers. Compartir
componentes, materiales, datasets, modelos, funciones, notebooks, proyectos,
plantillas, temas y presets. Identificar autores, licencias, fuentes y
validación documentada; restringir permisos del código ejecutable. El orden
recomendado es bibliotecas locales → catálogo oficial → editor visual →
comunidad → SDK. Donaciones y patrocinios pueden sostener el proyecto; no
marketplace de pago inicial.

### Simulaciones: dirección, no compromiso de motores

Preferir adaptadores a motores abiertos existentes (ngspice, SymPy,
OpenModelica, DEVSIM, CalculiX, Gmsh, OpenFOAM como candidatos). Evaluar
licencias, plataformas y casos de referencia. Configuraciones detalladas,
geometría, mallado y validación especializada quedan para etapas futuras.

## 07 · Roadmap técnico consolidado

El roadmap previo M00–M26 se conserva como referencia. La agrupación
siguiente ordena entregas y no renumera milestones existentes. No se da por
completado un milestone sin evidencia actual del código y sus pruebas.

| Hitos | Entregable y puerta de salida propuesta |
|---|---|
| M00–M03 | Arquitectura, foundation, design system y workspace. Comandos, temas y shell verificables. |
| M04–M06 | Motor documental, paginación/zoom, persistencia. Guardado y recuperación sin pérdidas. |
| M07–M09 | Autoría matemática, unidades y grafo reactivo. Alcances, errores y actualización selectiva. |
| M10–M12 | Tablas, gráficas y diagramas vectoriales. Contenido científico editable y exportable. |
| M13–M15 | Electrónica, mecánica y métodos numéricos. Casos de referencia por dominio. |
| M16–M17 | Módulos e ingeniería de semiconductores. Prueba real de instalación independiente. |
| M18–M20 | Publicación, laboratorio y visualización avanzada. Priorizar capacidades útiles, no crear todas las apps simultáneamente. |
| M21–M23 | Extensiones, CLI/headless y multiplataforma. SDK/paquetes versionados y plataformas verificadas. |
| M24–M26 | Rendimiento, release y 1.0. Pruebas de aceptación, migración y distribución reproducible. |

Ajuste recomendado: los contratos mínimos de módulos y la separación del
Core deben prepararse desde ahora, aunque M16 siga siendo el hito de
implementación modular avanzada. No migrar el repositorio de golpe ni
desarrollar las nueve aplicaciones a la vez. Integrar exportación PDF básica
y accesibilidad desde etapas tempranas; publicación avanzada permanece
posterior.

### Estado conocido, no auditado (en el documento original)

Reportes históricos compartidos en el diseño mencionan M00/M01, M02, M03 y
trabajo M04; también refinamientos D01–D03 (branding, iconografía,
workspace) y prompts D04–D07. Se reportaron 109 pruebas en D03 y una
medición de working set cercana a 398 MB (private bytes ~226 MB). No se ha
verificado el HEAD actual, ni qué cambios están integrados, ni que esos
resultados sigan vigentes. El objetivo inicial de 200 MB idle es
aspiracional; definir medición comparable antes de fijar límites de
release.

Siguiente acción: auditar repo, formato .engnb y tests; confirmar estado de
M04 y si M05 ya comenzó. Cerrar brechas de paginación/zoom, recuperación y
persistencia antes de iniciar motores especializados. Registrar decisiones
como ADR y actualizar el backlog sin sobreescribir trabajo existente.

> La auditoría de este estado está en
> [MASTER_DESIGN_AUDIT.md](MASTER_DESIGN_AUDIT.md) (HEAD `e7f716c`).

## 08 · Primera versión de InkNote

### Alcance recomendado del primer lanzamiento

No confundir la primera entrega pública útil (InkNote inicial) con la suite
completa ni con M26/1.0. Prioridad: un cuaderno científico que se pueda
utilizar de forma cotidiana, incluso sin instalar otros módulos.

| Esencial para InkNote inicial | Posterior / fuera del primer alcance |
|---|---|
| Editor estable, estilos y bloques básicos | Suite completa y aplicaciones independientes avanzadas |
| Cuadernos, capítulos y páginas personalizables | CAD 3D, FEA, CFD, TCAD y multifísica |
| Guardar/abrir .engnb y recuperar borradores | Colaboración en tiempo real y nube |
| Ecuaciones, variables y unidades básicas | Reconocimiento de escritura y modelos |
| Cálculos vivos, alcances y diagnósticos | Workshop público y SDK completo |
| Tablas, gráficas y diagramas esenciales | InkVersion con ramas y merge semántico |
| PDF/impresión; paquete nativo básico si hay recursos | Exportadores DOCX/LaTeX y otros avanzados |
| Inglés/español, temas, teclado y zoom | Tablet, móvil, Linux y macOS completos |

### Criterios de aceptación propuestos

- Crear un libro con dos capítulos, fórmulas homónimas y una constante
  global; comprobar aislamiento y actualización selectiva.
- Guardar, cerrar, reabrir y recuperar tras una interrupción sin perder
  objetos ni referencias; verificar migraciones.
- Configurar páginas distintas; imprimir PDF con ecuaciones y figuras
  legibles sin alterar el documento.
- Abrir y trabajar sin conexión, sin cuenta ni solvers avanzados
  instalados. Ejecutar pruebas funcionales, de accesibilidad y de
  rendimiento con hardware real.
- Documentar limitaciones, licencias, formatos y casos de referencia; no
  declarar soporte o precisión que no se haya validado.

### Registro de alcance pendiente

Las 17 direcciones generales están definidas conceptualmente. Quedan siete
áreas especializadas pospuestas: simulaciones, modelado 2D/3D,
interconexión entre apps, diseño individual de apps, datos científicos
avanzados, laboratorio y publicación avanzada. Quedan además decisiones de
producción dentro de áreas generales (logos finales, licencias concretas,
contratos de formatos, límites de rendimiento y pruebas). No constituyen
promesas de la primera versión.

**Regla de desarrollo**: cada milestone debe dejar un producto ejecutable,
probado y compatible con el trabajo anterior. Si una funcionalidad futura
amenaza la estabilidad del cuaderno, diseñar su punto de extensión y
posponer su implementación.
