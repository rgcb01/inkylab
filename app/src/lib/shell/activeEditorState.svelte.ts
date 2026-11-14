import type { Editor } from "@tiptap/core";

/**
 * Referencia reactiva al editor Tiptap del documento activo (ver
 * ADR-0003). Los comandos de formato (`format.bold`, etc. en
 * appCommands.ts) lo leen para ejecutar y para saber si una marca está
 * activa en la selección actual.
 *
 * `version` se incrementa en cada transacción del editor (incluidos
 * cambios de selección) para que el `$derived` de `groupsByTab` en
 * AppShell vuelva a evaluar `checked()`/`isEnabled()` — un getter dentro
 * de un objeto no dispara por sí solo una re-renderización si nada marcó
 * esa lectura como dependiente de un valor reactivo que cambió.
 */
function createActiveEditorState() {
  let editor = $state<Editor | null>(null);
  let version = $state(0);

  return {
    get editor() {
      return editor;
    },
    get version() {
      return version;
    },
    setEditor(next: Editor | null) {
      editor = next;
      version++;
    },
    bumpVersion() {
      version++;
    },
  };
}

export const activeEditorState = createActiveEditorState();
