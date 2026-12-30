# ADR-0070: Símbolos en el texto y autocorrección

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Un libro de ingeniería escribe «25 °C», «±0.5», «Ω», «α» y «→» en el
texto, fuera de una ecuación. Escribirlos pedía abrir una ecuación o
copiarlos de otro lado. Word tiene Insertar › Símbolo y la
autocorrección.

## Decisión

1. **Insertar › Símbolos › Símbolo**: un panel de fichas (el modo
   `panel` de ADR-0034) con 48 símbolos (`textSymbols.ts`): °, ±, ×, ÷,
   ·, µ, Ω, relaciones, ∞, √, ∂, ∇, ∫, ∑, ∝, flechas, ‰, letras griegas,
   ′ y Å. Cada ficha muestra el carácter grande y su nombre.
   - Se inserta como texto, con el formato del cursor (negrita,
     tamaño), no como ecuación.
2. **Autocorrección** (`autocorrect.svelte.ts`), al escribir:
   `->` →, `<-` ←, `<->` ↔, `=>` ⇒, `<=>` ⇔, `<=` ≤, `>=` ≥, `!=` ≠,
   `+-` ±, `~=` ≈, `(c)` ©, `(r)` ®, `...` ….
   - Son reglas de entrada de Tiptap. `<->` y `<=>` se arman sobre ←
     y ≤, que ya se cambiaron.
   - Ctrl+Z (o Retroceso) justo después regresa lo escrito
     (`undoInputRule`, con prioridad sobre el historial).
   - No actúa en código.
   - Revisar › Revisión › «Autocorrección» la apaga. Es preferencia del
     equipo (`localStorage`, `ink.autocorrect`), como la ortografía.
3. **Fuente**: STIX Two Text no trae flechas, relaciones ni griegas. La
   fuente del documento cae en STIX Two Math, que ya viene con la app y
   las tiene todas. Antes se veía una flecha chica de otra fuente.
4. **Word**: los caracteres tal cual. **LaTeX**: cada uno con su
   comando (`\ensuremath{\Rightarrow}`, `\textperthousand{}`, `\AA{}`…);
   pdfLaTeX no conoce esos caracteres.
5. No cambia el archivo.

## Consecuencias

- Verificado: `text-symbols.spec.ts` (insertar con el formato del
  cursor; las correcciones; Ctrl+Z; nada en código; apagar y recordar;
  LaTeX sin caracteres sueltos) y el `.tex` compilado.
