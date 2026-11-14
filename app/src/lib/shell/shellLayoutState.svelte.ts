/** Estado de layout del shell: visibilidad y tamaño de paneles. Separado
 * de workspaceState.svelte.ts (estado de documentos) porque es puramente
 * de presentación, no de dominio. */
function createShellLayoutState() {
  let navPaneCollapsed = $state(false);
  let navPaneWidth = $state(220);
  let inspectorCollapsed = $state(false);
  let inspectorWidth = $state(260);

  return {
    get navPaneCollapsed() {
      return navPaneCollapsed;
    },
    set navPaneCollapsed(value: boolean) {
      navPaneCollapsed = value;
    },
    get navPaneWidth() {
      return navPaneWidth;
    },
    set navPaneWidth(value: number) {
      navPaneWidth = value;
    },
    get inspectorCollapsed() {
      return inspectorCollapsed;
    },
    set inspectorCollapsed(value: boolean) {
      inspectorCollapsed = value;
    },
    get inspectorWidth() {
      return inspectorWidth;
    },
    set inspectorWidth(value: number) {
      inspectorWidth = value;
    },
    toggleNavPane() {
      navPaneCollapsed = !navPaneCollapsed;
    },
    toggleInspector() {
      inspectorCollapsed = !inspectorCollapsed;
    },
  };
}

export const shellLayout = createShellLayoutState();
