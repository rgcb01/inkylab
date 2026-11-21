# ADR-0008: Proyecto, cuaderno y relación entre páginas conceptuales y físicas

## Estado

Aceptado (2026-11-17, por el usuario). Propuesto el 2026-11-16. Queda
abierto dentro de la decisión: la extensión del proyecto (`.siproj`
provisional) y la representación concreta de la página conceptual en el
modelo de Tiptap, que se fija al empezar su primera porción.

## Contexto

Documento maestro §02 y §04: jerarquía opcional proyecto → cuadernos →
capítulos → páginas → regiones → bloques; páginas configurables una a una;
formato híbrido (carpeta de trabajo + paquete portátil); compatibilidad con
`.engnb`. Además pide **definir la relación entre páginas conceptuales y
físicas antes de cambiar el modelo existente**.

Hoy: un `.engnb` es un JSON (`schemaVersion` 2) con `id`, `title`,
`content` (HTML de Tiptap), `pageSize`, `margins` y `headerFooter` por documento. Las
páginas físicas las genera la paginación de vista y no se guardan; el salto
de página manual es un nodo del contenido.

## Decisión

1. **Dos clases de página**:
   - **Física**: resultado de paginar (dónde cae cada hoja). Nunca se
     guarda; se recalcula con el formato vigente. Es lo que hay hoy.
   - **Conceptual**: un objeto del modelo con identidad propia, que
     **puede** fijar su propio formato (tamaño, orientación, márgenes,
     fondo, retícula, columnas) y empieza siempre una hoja física nueva.
     Una página conceptual puede ocupar varias hojas físicas; un documento
     sin páginas conceptuales es una sola página conceptual implícita
     (compatibilidad total con los archivos actuales).
   - El salto de página manual sigue siendo solo un corte físico, sin
     identidad ni formato propio.
2. **Herencia de formato**: aplicación → cuaderno → sección → página →
   región → objeto; cada nivel guarda solo sus overrides explícitos.
3. **Cuaderno**: secuencia ordenada de capítulos y páginas conceptuales; un
   documento actual es un cuaderno de un capítulo implícito.
4. **Formato**: `.engnb` sigue siendo el archivo de un documento o
   cuaderno, con migración versionada (`schemaVersion` 3 al introducir
   páginas conceptuales; el 2 ya lo usan los encabezados y pies). El **proyecto** es una carpeta con manifiesto
   (`manifest.json`), lockfile de bibliotecas y subcarpetas (`notebooks/`,
   `models/`, `datasets/`, `simulations/`, `publications/`, `assets/`,
   `references/`) que contiene `.engnb`; el **paquete** es esa carpeta
   comprimida. Nombre de extensión del proyecto (`.siproj`) pendiente.
5. Guardado atómico, recuperación y migraciones siguen las reglas de M06.

## Primera porción implementada (2026-11-17)

- **Representación de la página conceptual**: una marca de bloque en el
  contenido (`div[data-page-start]`, como el salto de sección de Word), no
  un contenedor que envuelva el contenido: no cambia cómo se escribe ni la
  estructura del contenido existente, y la paginación ya entendía marcas.
  El contenido entre marcas es la página; tiene `id` estable y overrides
  de tamaño, márgenes y orientación.
- **Esquema 3**: `orientation` del documento + marcas en `content`.
- Fuera de esta porción: capítulos, cuaderno, carpeta de proyecto, fondo,
  retícula, columnas y encabezado/pie por página. Ver
  DOCUMENT_DESIGN.md §Páginas con formato propio.

## Capítulos implementados (2026-11-20)

- **Representación**: igual decisión que la página — una marca de bloque
  (`ChapterStartExtension.ts`), no un contenedor; el contenido entre
  marcas es el capítulo. Tiene `id` estable y un título editable en su
  propio campo (nunca contenido normal de párrafo). Empieza siempre hoja
  nueva, con el formato del documento (una página sin overrides para la
  paginación; una marca de página posterior dentro del capítulo sí puede
  cambiarlo).
- **Esquema 5**: `data-chapter-start`/`data-chapter-id`/`data-chapter-title`
  + `data-global` en un cálculo (ADR-0007 §3).
- **Navegación**: sección «Capítulos» propia en el panel, con la lista en
  orden y clic para ir a cada uno.
- Fuera de esta porción: cuaderno como secuencia navegable con jerarquía
  propia (hoy la secuencia de capítulos ES el documento, sin un nivel de
  "cuaderno" separado ni "sección" entre cuaderno y capítulo); carpeta de
  proyecto / paquete; herencia de encabezado y pie por capítulo.

## Carpeta de proyecto implementada (2026-11-20)

Primera porción, deliberadamente mínima: de las subcarpetas que pide el
documento maestro (`notebooks/`, `models/`, `datasets/`, `simulations/`,
`publications/`, `assets/`, `references/`) esta porción solo crea y usa
`notebooks/` — las demás no tienen todavía nada que guardar en ellas.

- **Formato**: una carpeta con `manifest.json` (`{schemaVersion: 1, name}`,
  versión propia, independiente de `schemaVersion` de cada `.engnb`) y una
  subcarpeta `notebooks/` con los cuadernos (`projectFiles.ts`). Sin
  paquete comprimido (`.siproj`) todavía: el proyecto es la carpeta de
  trabajo tal cual.
- **Nombre del proyecto**: el de su carpeta (sin diálogo propio para
  escribirlo) — igual que el título de un documento se toma del nombre de
  su archivo.
- **Interfaz**: sección «Proyecto» propia en la vista Archivo/Inicio.
  "Nuevo proyecto…"/"Abrir proyecto…" piden la carpeta con el diálogo
  nativo del sistema operativo (el mismo que ya usan Guardar como/Abrir
  documento); una vez abierto, lista sus cuadernos y permite crear uno
  nuevo (se guarda directo en `notebooks/`, sin pasar por el diálogo de
  guardar) o reabrir uno de la lista. Sin "último proyecto" recordado entre
  arranques todavía (sí existe para documentos sueltos, ver
  `recentFiles.ts`): reabrir es "Abrir proyecto…" otra vez.
- **Límite de prueba conocido, no del producto**: el selector de carpeta es
  un diálogo nativo del sistema operativo (fuera de la página web) y esta
  versión de Tauri protege `window.__TAURI_INTERNALS__.invoke` contra
  reasignación (se intentó y se confirmó: tanto la propiedad `invoke` como
  `window.__TAURI_INTERNALS__` mismo son de solo lectura) — así que un
  script de automatización no puede simularlo sobre la app real, igual que
  ya pasaba con Guardar como/Abrir documento. Por eso el flujo de interfaz
  completo se prueba con Tauri enteramente simulado en Playwright
  (`tests/e2e/project.spec.ts`), y en la app nativa se prueba la otra
  mitad: que el plugin de filesystem real crea/lee manifest.json y
  notebooks/ para una carpeta cualquiera del usuario, no solo la carpeta de
  datos de la app (`scripts/native-project-check.mjs`).
- Fuera de esta porción: subcarpetas además de `notebooks/`; paquete
  `.siproj`; recordar el último proyecto abierto; renombrar el proyecto
  (solo toma el nombre de la carpeta); mover un cuaderno entre proyectos.

## Consecuencias

- La paginación de vista actual no cambia: solo aprende a empezar hoja en
  cada página conceptual y a usar su formato.
- Encabezados, pies y numeración (implementados en M05, esquema 2) se
  guardan hoy en el documento como un objeto `headerFooter` autocontenido,
  pensado para colgar luego de cuaderno, sección o página sin cambiar su
  forma: la herencia solo decidirá qué objeto aplica a cada hoja.
- El formato cambia (`schemaVersion` 3) en la primera porción que
  introduzca páginas conceptuales, con migración desde el 2 y el 1.
