/** Estado de layout del shell: visibilidad y tamaño de paneles. Separado
 * de workspaceState.svelte.ts (estado de documentos) porque es puramente
 * de presentación, no de dominio.
 *
 * D05 — plegado automático por ancho de ventana (en px CSS, es decir, ya
 * dividido por el escalado de Windows: 1920×1080 al 200 % = 960 px). La
 * página nunca se encoge ni cambia de formato; lo que cede es el cromo:
 *
 * - ancho < INSPECTOR_BREAKPOINT: el inspector empieza oculto;
 * - ancho < NAV_BREAKPOINT: también la navegación.
 *
 * Si el usuario abre o cierra un panel a mano, se respeta su elección
 * mientras la ventana siga en el mismo tramo; al cruzar un umbral vuelve
 * el comportamiento automático (como la cinta de Office). */
export const INSPECTOR_BREAKPOINT = 1200;
export const NAV_BREAKPOINT = 960;

type Band = "wide" | "medium" | "narrow";

function bandFor(width: number): Band {
  if (width < NAV_BREAKPOINT) return "narrow";
  if (width < INSPECTOR_BREAKPOINT) return "medium";
  return "wide";
}

function createShellLayoutState() {
  let navPaneWidth = $state(220);
  let inspectorWidth = $state(260);
  let viewportWidth = $state(typeof window === "undefined" ? 1920 : window.innerWidth);
  // `undefined` = automático según el tramo de ancho.
  let navUserCollapsed = $state<boolean | undefined>(undefined);
  let inspectorUserCollapsed = $state<boolean | undefined>(undefined);

  const band = $derived(bandFor(viewportWidth));
  const navPaneCollapsed = $derived(navUserCollapsed ?? band === "narrow");
  const inspectorCollapsed = $derived(inspectorUserCollapsed ?? band !== "wide");

  return {
    get navPaneCollapsed() {
      return navPaneCollapsed;
    },
    set navPaneCollapsed(value: boolean) {
      navUserCollapsed = value;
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
      inspectorUserCollapsed = value;
    },
    get inspectorWidth() {
      return inspectorWidth;
    },
    set inspectorWidth(value: number) {
      inspectorWidth = value;
    },
    toggleNavPane() {
      navUserCollapsed = !navPaneCollapsed;
    },
    toggleInspector() {
      inspectorUserCollapsed = !inspectorCollapsed;
    },
    /** Llamado por el shell en cada `resize` de la ventana. */
    setViewportWidth(width: number) {
      if (bandFor(width) !== band) {
        navUserCollapsed = undefined;
        inspectorUserCollapsed = undefined;
      }
      viewportWidth = width;
    },
  };
}

export const shellLayout = createShellLayoutState();
