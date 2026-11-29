/**
 * Visibilidad de la barra de Buscar/Reemplazar (ADR-0013), compartida
 * entre `appCommands.ts` (Ctrl+F/Ctrl+H, botones de la cinta) y
 * `AppShell.svelte` (dónde se monta `FindReplaceBar.svelte`) — mismo
 * patrón que `activeEditorState.svelte.ts`. A diferencia de la paleta de
 * comandos (`paletteOpen`, un caso especial interceptado ANTES del
 * despachador genérico de atajos), Ctrl+F/Ctrl+H son comandos normales
 * del registro central: el despachador genérico
 * (`../commands/shortcutDispatcher`) ya los alcanza, incluso con el
 * editor de Tiptap enfocado (la única exclusión existente ahí es
 * Ctrl+B/I/U/Z, el propio keymap de ProseMirror).
 */
function createFindBarState() {
  let open = $state(false);
  let replaceVisible = $state(false);
  // Sube en cada `show()`, incluso con la barra ya abierta — el efecto de
  // foco de FindReplaceBar.svelte depende de esto, no solo de `open`: antes,
  // Ctrl+F con la barra ya abierta (foco en el documento) no hacía nada,
  // porque `open` ya era `true` y el efecto no se reevaluaba (encontrado en
  // revisión final).
  let focusRequest = $state(0);

  return {
    get open() {
      return open;
    },
    get replaceVisible() {
      return replaceVisible;
    },
    get focusRequest() {
      return focusRequest;
    },
    show(withReplace: boolean) {
      open = true;
      replaceVisible = withReplace;
      focusRequest++;
    },
    hide() {
      open = false;
    },
  };
}

export const findBarState = createFindBarState();
