# ADR-0003: Librería de edición de texto enriquecido

## Estado

Aceptado (M04).

## Contexto

`docs/ARCHITECTURE.md` dejó pendiente, desde M00, decidir entre ProseMirror
puro y una integración de Tiptap para el editor de documentos. M02/M02B ya
lo registraban como "decisión pendiente de validar con evidencia".

## Decisión

Tiptap v3 (`@tiptap/core` + `@tiptap/starter-kit`, ambos `3.34.0`) sobre
ProseMirror puro.

## Por qué

- Tiptap es una capa delgada sobre ProseMirror (no lo reemplaza, lo
  envuelve): se mantiene el mismo motor de edición robusto que
  `docs/ARCHITECTURE.md` ya consideraba, sin tener que escribir a mano el
  schema, los comandos de teclado y el historial de undo/redo que
  ProseMirror exige construir desde cero.
- `StarterKit` incluye de fábrica exactamente lo que M04 necesita ahora
  (párrafos, encabezados, listas, negrita/cursiva/subrayado/tachado,
  undo/redo vía el plugin de historial de ProseMirror) — verificado con
  Context7 antes de instalar, no asumido.
- Integración con Svelte documentada y sencilla: un `Editor` de
  `@tiptap/core` se monta sobre un elemento del DOM en `onMount` y se
  destruye en `onDestroy`; el estado reactivo del editor (qué marcas están
  activas, etc.) se expone vía el callback `onTransaction`, que encaja bien
  con el patrón de estado reactivo ya usado en el resto del proyecto
  (`*.svelte.ts` con `$state`).
- La API de comandos encadenable (`editor.chain().focus().toggleBold().run()`)
  se integra naturalmente con el registro de comandos de M03
  (`app/src/lib/commands/`): cada comando de formato llama a un método del
  editor activo y expone su estado con `editor.isActive(...)`.

## Consecuencias

- El modelo de documento real (bloques científicos: ecuaciones, variables,
  diagramas) se construirá como **nodos/extensiones de Tiptap** más
  adelante (M07+), no como un modelo paralelo propio — evita mantener dos
  representaciones del documento sincronizadas.
- Por ahora (M04), cada documento abierto guarda su contenido como HTML
  serializado por Tiptap (`editor.getHTML()`) en `OpenDocument.content` —
  ver limitación en `docs/PROJECT_STATUS.md` sobre un editor por pestaña
  vs. reutilizar una sola instancia al cambiar de pestaña.
- El formato de archivo real (`docs/FILE_FORMAT.md`, M06) deberá decidir
  si persiste el JSON del documento de ProseMirror/Tiptap directamente o
  una proyección propia — todavía no se decide aquí.
