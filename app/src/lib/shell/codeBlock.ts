import { CodeBlockLowlight } from "@tiptap/extension-code-block-lowlight";
import type { Node as PMNode } from "@tiptap/pm/model";
import type { EditorState } from "@tiptap/pm/state";
import { createLowlight } from "lowlight";
import bash from "highlight.js/lib/languages/bash";
import c from "highlight.js/lib/languages/c";
import cpp from "highlight.js/lib/languages/cpp";
import fortran from "highlight.js/lib/languages/fortran";
import java from "highlight.js/lib/languages/java";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import julia from "highlight.js/lib/languages/julia";
import matlab from "highlight.js/lib/languages/matlab";
import python from "highlight.js/lib/languages/python";
import r from "highlight.js/lib/languages/r";

/**
 * Bloques de código con colores (ADR-0047). El nodo es `codeBlock` de
 * Tiptap con resaltado de lowlight (highlight.js): los colores son
 * decoraciones, no se guardan. El archivo guarda el lenguaje como siempre:
 * `<pre><code class="language-python">`. Solo se cargan los lenguajes de
 * la lista, los de un libro de ingeniería; uno desconocido se muestra sin
 * colores y se conserva.
 */

/** Lenguajes que se ofrecen, con su nombre visible (no se traduce). */
export const CODE_LANGUAGES = [
  { id: "python", label: "Python" },
  { id: "matlab", label: "MATLAB" },
  { id: "julia", label: "Julia" },
  { id: "c", label: "C" },
  { id: "cpp", label: "C++" },
  { id: "fortran", label: "Fortran" },
  { id: "java", label: "Java" },
  { id: "javascript", label: "JavaScript" },
  { id: "r", label: "R" },
  { id: "bash", label: "Bash" },
  { id: "json", label: "JSON" },
] as const;

export const lowlight = createLowlight({
  bash,
  c,
  cpp,
  fortran,
  java,
  javascript,
  json,
  julia,
  matlab,
  python,
  r,
});

/** Lenguaje por omisión de un bloque nuevo. */
export const DEFAULT_CODE_LANGUAGE = "python";

/** Para la extensión: sin lenguaje, la extensión llama a `highlightAuto`,
    que adivinaría; aquí devuelve el texto tal cual (sin colores). */
const noGuessLowlight = {
  ...lowlight,
  highlightAuto: (code: string) => ({
    type: "root" as const,
    children: [{ type: "text" as const, value: code }],
    data: { language: undefined, relevance: 0 },
  }),
};

export const CodeBlock = CodeBlockLowlight.configure({
  lowlight: noGuessLowlight,
  // Sin lenguaje (o uno desconocido): sin colores; nunca se adivina.
  defaultLanguage: null,
  enableTabIndentation: true,
});

/** Bloque de código donde está el cursor, si hay uno. */
export function codeBlockAt(state: EditorState): { pos: number; node: PMNode } | null {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d--) {
    const node = $from.node(d);
    if (node.type.name === "codeBlock") return { pos: $from.before(d), node };
  }
  return null;
}

/**
 * Tramos de color de un texto de código, en orden y sin huecos: cada uno
 * con su clase de highlight.js (la más interna) o `null`. Lo usan Word y
 * LaTeX para pintar igual que en pantalla.
 */
export function highlightSpans(
  code: string,
  language: string | null | undefined,
): { text: string; kind: string | null }[] {
  if (!language || !lowlight.registered(language)) return [{ text: code, kind: null }];
  const out: { text: string; kind: string | null }[] = [];
  type HastNode = {
    type: string;
    value?: string;
    children?: HastNode[];
    properties?: { className?: string[] };
  };
  const walk = (node: HastNode, kind: string | null) => {
    if (node.type === "text") {
      if (node.value) out.push({ text: node.value, kind });
      return;
    }
    const cls = node.properties?.className?.find((n) => n.startsWith("hljs-")) ?? null;
    for (const child of node.children ?? []) walk(child, cls ?? kind);
  };
  walk(lowlight.highlight(language, code) as unknown as HastNode, null);
  return out;
}

/**
 * Color de cada clase de highlight.js, el mismo en pantalla (CSS de
 * DocumentEditor.svelte), en Word y en LaTeX. Tinta sobria que se lee
 * impresa en blanco y negro: las palabras clave también van en negrita.
 */
export const CODE_COLORS: Record<string, { color: string; bold?: boolean; italic?: boolean }> = {
  "hljs-keyword": { color: "1F4E8C", bold: true },
  "hljs-built_in": { color: "1F4E8C" },
  "hljs-type": { color: "1F4E8C" },
  "hljs-literal": { color: "8A4510" },
  "hljs-number": { color: "8A4510" },
  "hljs-string": { color: "2E6B30" },
  "hljs-regexp": { color: "2E6B30" },
  "hljs-comment": { color: "6B6B6B", italic: true },
  "hljs-meta": { color: "6B6B6B" },
  "hljs-title": { color: "6A2C82" },
  "hljs-params": { color: "333333" },
  "hljs-attr": { color: "1F4E8C" },
  "hljs-variable": { color: "333333" },
  "hljs-symbol": { color: "8A4510" },
};

/** Estilo de un tramo, o nada si va en tinta normal. */
export function codeStyle(kind: string | null) {
  return kind ? CODE_COLORS[kind] : undefined;
}
