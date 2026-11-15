# ADR-0004: Librería de entrada matemática visual

## Estado

Aceptado (M07, primera porción). Extendido en la continuación de M07 con
un segundo nodo (`mathBlock`, ecuación en bloque/display) que reutiliza la
misma integración — ver "Consecuencias".

## Contexto

`docs/PROJECT_STATUS.md` dejaba pendiente, desde M04, evaluar la viabilidad
real de MathLive para la entrada visual de matemáticas requerida por M07
(autoría matemática). Era la única biblioteca candidata mencionada hasta
ahora; no se evaluaron alternativas en profundidad porque MathLive es,
verificado vía Context7, la opción madura y ampliamente usada para este caso
de uso exacto (web component de edición de LaTeX con renderizado TeX-quality
en tiempo real, mantenimiento activo, tipos TS incluidos).

## Decisión

MathLive (`mathlive@^0.111.4`), integrado como un nodo (`mathInline`) de
Tiptap v3 vía un NodeView que envuelve el web component real `<math-field>`
(clase `MathfieldElement`).

## Por qué

- Es un web component real con edición visual de matemáticas (no un
  `<input>` de texto simulando LaTeX): el usuario ve y edita la notación
  matemática renderizada mientras escribe, con su propio manejo de
  teclado/caret para estructuras matemáticas (fracciones, raíces,
  superíndices, etc.) — exactamente el requisito de M07.
- API real simple y bien documentada (verificada vía Context7, no
  inventada): `mf.value` (getter/setter de LaTeX), evento `input` para
  cambios en vivo, `addEventListener`. Se integra de forma natural como
  `NodeView` de Tiptap (mismo patrón ya usado en ADR-0003: el nodo
  encapsula un elemento DOM externo con su propio ciclo de vida).
- Sin llamadas de red no solicitadas: por defecto, MathLive carga sus
  fuentes (KaTeX) desde una CDN si no se configura lo contrario — se
  vendorizaron las fuentes reales en `app/static/mathlive-fonts/` y se
  configuró `MathfieldElement.fontsDirectory` para servirlas localmente
  (ver `mathliveSetup.ts`). Verificado con la pestaña de red del navegador
  (y repetido contra el binario nativo empaquetado) que insertar una
  ecuación no dispara ninguna petición externa — cumple el principio
  local-first de `CLAUDE.md`.
- Accesible por diseño: verificado con axe-core (`accessibility.spec.ts`)
  que un documento con una ecuación insertada no introduce violaciones de
  accesibilidad WCAG 2 A/AA.

## Consecuencias

- El LaTeX se guarda como atributo del nodo (`latex`) y se serializa a
  `data-latex` en el HTML — sigue dentro de `OpenDocument.content` (HTML
  de Tiptap), sin cambio de esquema de archivo. Verificado con un
  round-trip real contra el binario nativo: guardar una ecuación real,
  cerrarla, y reabrirla restaura el LaTeX exacto.
- Todavía NO es el modelo de bloques científicos de
  `docs/DOCUMENT_MODEL.md` — una ecuación con identidad estable,
  referenciable desde fuera del documento, con evaluación numérica real
  (variables, unidades). Esta porción es solo autoría/edición visual de la
  notación en sí; el motor de expresiones científicas (M08) construirá
  sobre esto.
- El bundle de frontend creció de forma notable (MathLive + sus fuentes
  vendorizadas) — Vite ya advierte sobre chunks >500KB tras minificar. No
  se midió el impacto exacto en arranque/memoria todavía (pendiente, ver
  `docs/PERFORMANCE_BUDGET.md`).
- El NodeView usa `stopEvent: () => true` para que MathLive maneje su
  propio teclado/caret sin interferencia de ProseMirror — como
  consecuencia, los atajos globales de la app (y los comandos de
  formato de texto como negrita/cursiva) no aplican dentro de un campo de
  ecuación, que es el comportamiento esperado (una ecuación no es texto
  con marcas, es una estructura matemática aparte).
- **Continuación**: se agregó `mathBlock` (ecuación en bloque/display,
  nodo de tipo "block" en vez de "inline"), reutilizando toda la lógica de
  sincronización vía una fábrica compartida (`mathNodeView.ts`) en vez de
  duplicarla — la única diferencia real entre ambos nodos es el tipo de
  grupo ProseMirror, la etiqueta accesible y la clase CSS de tamaño/layout.
  Hallazgo real documentado en `docs/PROJECT_STATUS.md`: el `dom` de un
  `NodeView` reemplaza por completo lo que `renderHTML` generaría mientras
  se edita (el `<div data-math-block>` solo existe en el HTML serializado,
  nunca en el DOM en vivo) — relevante para cualquier CSS/selector futuro
  que apunte a este nodo.
