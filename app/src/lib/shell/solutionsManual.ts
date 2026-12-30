import { DOMSerializer, Fragment, type Node as PMNode, type Schema } from "@tiptap/pm/model";
import { m } from "$lib/i18n/index.svelte";
import { chapterCaption } from "./ChapterStartExtension";
import { escapeHtml } from "./html/htmlExport";
import { problemInfos } from "./problems";

/**
 * Solucionario (ADR-0088): un documento aparte con cada problema del
 * libro, su respuesta y su solución, por capítulo y con el número del
 * libro. Se rehace desde el libro cada vez; no queda unido a él.
 */

function html(schema: Schema, content: Fragment): string {
  const div = document.createElement("div");
  div.append(DOMSerializer.fromSchema(schema).serializeFragment(content));
  // La respuesta va en su renglón propio, abajo.
  for (const el of Array.from(div.querySelectorAll("[data-answer-id]"))) el.remove();
  return div.innerHTML;
}

export function solutionsManualHtml(
  doc: PMNode,
  title: string,
): { html: string; problems: number; solved: number } {
  const schema = doc.type.schema;
  const parts = [`<h1>${escapeHtml(m.problemSolution.manualTitle(title))}</h1>`];
  let chapterId: string | null | undefined;
  let solved = 0;
  const problems = problemInfos(doc);
  for (const p of problems) {
    const id = p.chapter?.id ?? null;
    if (id !== chapterId) {
      chapterId = id;
      if (p.chapter) {
        const name = chapterCaption(p.chapter);
        const t = p.chapter.title.trim();
        parts.push(`<h2>${escapeHtml(t ? `${name}. ${t}` : name)}</h2>`);
      }
    }
    parts.push(`<h3>${escapeHtml(m.problemSolution.problem(p.number))}</h3>`);
    const statement: PMNode[] = [];
    let solution: PMNode | null = null;
    let answer: PMNode | null = null;
    p.node.forEach((child) => {
      if (child.type.name === "problemSolution") solution = child;
      else statement.push(child);
    });
    p.node.descendants((n) => {
      if (n.type.name === "problemAnswer" && !answer) answer = n;
      return !answer;
    });
    parts.push(html(schema, Fragment.from(statement)));
    const a = answer as PMNode | null;
    if (a && a.content.size)
      parts.push(
        `<p><strong>${escapeHtml(m.problemSolution.answer)}</strong> ${html(schema, a.content)}</p>`,
      );
    const s = solution as PMNode | null;
    if (s) {
      solved += 1;
      parts.push(`<p><strong>${escapeHtml(m.problemSolution.label)}</strong></p>`);
      parts.push(html(schema, s.content));
    } else parts.push(`<p><em>${escapeHtml(m.problemSolution.missing)}</em></p>`);
  }
  return { html: parts.join(""), problems: problems.length, solved };
}
