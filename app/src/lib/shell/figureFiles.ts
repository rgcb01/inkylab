import { isTauri } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { readTextFile } from "@tauri-apps/plugin-fs";
import { saveBytes } from "./diagramExport";
import { diagramLibrary } from "./diagramLibrary.svelte";
import { notices, describeError } from "./notices.svelte";
import { m } from "../i18n/index.svelte";

/**
 * Archivo de Mis figuras (ADR-0036): JSON con `format`
 * "scientific-ink/figures". Se guarda y se abre con el diálogo del sistema
 * en escritorio, y con descarga y el selector de archivos en la web. Nada
 * va a la red.
 */

/** Guarda el archivo; `false` si se cancela. */
export function saveFiguresFile(text: string, baseName: string): Promise<boolean> {
  return saveBytes(text, {
    fileName: `${baseName}.json`,
    filterName: "JSON",
    extension: "json",
    mime: "application/json",
  });
}

/** Elige un archivo de figuras y devuelve su texto; `null` si se cancela. */
export async function pickFiguresFile(): Promise<string | null> {
  if (isTauri()) {
    const path = await open({
      multiple: false,
      filters: [{ name: "JSON", extensions: ["json"] }],
    });
    if (!path || Array.isArray(path)) return null;
    return readTextFile(path);
  }
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.style.display = "none";
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      input.remove();
      resolve(file ? await file.text() : null);
    });
    input.addEventListener("cancel", () => {
      input.remove();
      resolve(null);
    });
    document.body.appendChild(input);
    input.click();
  });
}

/** Exportar todas las figuras, con aviso del resultado. */
export async function exportFigures(): Promise<void> {
  const count = diagramLibrary.figures.length;
  if (!count) return;
  try {
    if (await saveFiguresFile(diagramLibrary.exportFile(), m.diagram.library.fileName)) {
      notices.reportInfo(m.diagram.library.exported(count));
    }
  } catch (e) {
    notices.reportError(m.diagram.library.exportFailed(describeError(e)));
  }
}

/** Importar un archivo de figuras, con aviso del resultado. */
export async function importFigures(): Promise<void> {
  let text: string | null;
  try {
    text = await pickFiguresFile();
  } catch (e) {
    notices.reportError(m.diagram.library.importFailed(describeError(e)));
    return;
  }
  if (text === null) return;
  const result = diagramLibrary.importFile(text);
  if (result === "invalid") notices.reportError(m.diagram.library.notFiguresFile);
  else if (result === "space") notices.reportError(m.diagram.library.noSpace);
  else notices.reportInfo(m.diagram.library.imported(result));
}
