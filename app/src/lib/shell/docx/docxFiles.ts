import { isTauri } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { readFile } from "@tauri-apps/plugin-fs";

/**
 * Elegir un `.docx` para importar (ADR-0028): el diálogo del sistema en
 * escritorio, el selector de archivos del navegador en la web. `null` si
 * se cancela.
 */
export async function pickDocx(): Promise<{ name: string; bytes: ArrayBuffer } | null> {
  if (isTauri()) {
    const path = await open({
      multiple: false,
      filters: [{ name: "Word", extensions: ["docx"] }],
    });
    if (!path || Array.isArray(path)) return null;
    const data = await readFile(path);
    const name = path.split(/[\\/]/).pop() ?? path;
    return {
      name,
      bytes: data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer,
    };
  }
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    input.style.display = "none";
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      input.remove();
      resolve(file ? { name: file.name, bytes: await file.arrayBuffer() } : null);
    });
    input.addEventListener("cancel", () => {
      input.remove();
      resolve(null);
    });
    document.body.appendChild(input);
    input.click();
  });
}

/** Nombre del documento a partir del archivo («Informe.docx» → «Informe»). */
export function titleFromFileName(name: string): string {
  return (
    name
      .replace(/\.docx$/i, "")
      .trim()
      .slice(0, 200) || "Word"
  );
}
