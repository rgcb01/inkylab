import { isTauri } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { readTextFile } from "@tauri-apps/plugin-fs";
import {
  DOMParser as PMDOMParser,
  Slice,
  type Node as PMNode,
  type Schema,
} from "@tiptap/pm/model";
import { migratePayloadFields, type DocumentFilePayload } from "./documentPayload";
import { stripChangeMarks } from "./trackChanges";

/**
 * Elegir la otra versión para comparar (ADR-0085): un `.engnb`, con el
 * diálogo del sistema en escritorio o el selector del navegador en la web.
 * `null` si se cancela.
 */
export async function pickEngnb(): Promise<{ name: string; text: string } | null> {
  if (isTauri()) {
    const path = await open({
      multiple: false,
      filters: [{ name: "Scientific Ink", extensions: ["engnb"] }],
    });
    if (!path || Array.isArray(path)) return null;
    return { name: path.split(/[\\/]/).pop() ?? path, text: await readTextFile(path) };
  }
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".engnb";
    input.style.display = "none";
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      input.remove();
      resolve(file ? { name: file.name, text: await file.text() } : null);
    });
    input.addEventListener("cancel", () => {
      input.remove();
      resolve(null);
    });
    document.body.appendChild(input);
    input.click();
  });
}

/** La otra versión como documento, con sus cambios marcados ya aceptados. */
export function parseVersion(text: string, schema: Schema): { title: string; doc: PMNode } {
  const fields = migratePayloadFields(JSON.parse(text) as DocumentFilePayload);
  const holder = document.createElement("div");
  holder.innerHTML = fields.content;
  const parsed = PMDOMParser.fromSchema(schema).parse(holder);
  const accepted = stripChangeMarks(new Slice(parsed.content, 0, 0)).content;
  return { title: fields.title, doc: parsed.copy(accepted) };
}
