/**
 * Estado de la vista Archivo / pantalla de inicio (D04). Puramente de
 * presentación: qué sección se ve y si la vista Archivo (que cubre la
 * ventana, como el "Backstage" de Office) está abierta.
 *
 * La pantalla de inicio NO es un modo aparte: es la misma vista, mostrada
 * dentro del área de trabajo cuando no hay documentos abiertos.
 */
export type BackstageSection =
  | "home"
  | "new"
  | "open"
  | "recent"
  | "info"
  | "recovery"
  | "project"
  | "settings"
  | "about";

function createBackstageState() {
  let open = $state(false);
  let section = $state<BackstageSection>("home");
  /** true cuando terminó la recuperación de borradores del arranque (ver
      AppShell): hasta entonces la pantalla de inicio no se declara lista. */
  let startupRecoveryDone = $state(false);

  return {
    get open() {
      return open;
    },
    get section() {
      return section;
    },
    set section(value: BackstageSection) {
      section = value;
    },
    get startupRecoveryDone() {
      return startupRecoveryDone;
    },
    markStartupRecoveryDone() {
      startupRecoveryDone = true;
    },
    show(target: BackstageSection = "info") {
      section = target;
      open = true;
    },
    close() {
      open = false;
    },
  };
}

export const backstage = createBackstageState();
