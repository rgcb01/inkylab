import type { RibbonDisplayMode } from "$lib/ribbon/ribbonTypes";

/**
 * Presentación de la cinta elegida por el usuario (clásica, simplificada o
 * contraída), persistida como preferencia de la aplicación en
 * `localStorage` — igual que el tema (`$lib/theme.ts`); no es parte del
 * documento.
 */
const STORAGE_KEY = "scientific-ink.ribbon-display";
const MODES: RibbonDisplayMode[] = ["classic", "simplified", "collapsed"];

function load(): RibbonDisplayMode {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v && (MODES as string[]).includes(v)) return v as RibbonDisplayMode;
  } catch {
    // localStorage puede no estar disponible (modo privado); no es crítico.
  }
  return "classic";
}

const initial = load();
let mode = $state<RibbonDisplayMode>(initial);
/** Modo al que vuelve Ctrl+F1 tras contraer. */
let lastExpanded: Exclude<RibbonDisplayMode, "collapsed"> =
  initial === "collapsed" ? "classic" : initial;

export const ribbonPrefs = {
  get mode(): RibbonDisplayMode {
    return mode;
  },
  set mode(next: RibbonDisplayMode) {
    if (next !== "collapsed") lastExpanded = next;
    mode = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ver load()
    }
  },
  toggleCollapsed() {
    this.mode = mode === "collapsed" ? lastExpanded : "collapsed";
  },
};
