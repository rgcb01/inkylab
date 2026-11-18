import { Extension, Node, mergeAttributes, type Command } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import { m } from "../i18n/index.svelte";

/**
 * Salto de página manual (M05). Nodo de bloque atómico que se guarda como
 * `<div data-page-break>` dentro del HTML del documento (mismo
 * `schemaVersion`, ver FILE_FORMAT.md). La paginación (pagination.ts)
 * lleva la unidad siguiente al inicio de la página siguiente.
 *
 * En pantalla se ve como una línea discontinua con la etiqueta "Salto de
 * página" (como las marcas de formato de Word); se selecciona y se borra
 * como cualquier bloque.
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    pageBreak: {
      setPageBreak: () => ReturnType;
    };
  }
}

/**
 * Inserta el salto en la posición del cursor, solo entre bloques de primer
 * nivel (no dentro de listas, tablas ni citas: allí no hay dónde cortar la
 * página en esta versión). En medio de un párrafo lo divide, como Word; el
 * cursor queda al principio de lo que pasa a la página siguiente.
 */
export const insertBlockMarker =
  (typeName: string, attrs?: () => Record<string, unknown>): Command =>
  ({ state, tr, dispatch }) => {
    const type = state.schema.nodes[typeName];
    const create = () => type.create(attrs?.());
    const paragraph = state.schema.nodes.paragraph;
    const sel = state.selection;
    const { $from } = sel;
    if (!type || !paragraph) return false;

    // Bloque atómico seleccionado (ecuación, cálculo, tabla entera): después.
    if ($from.depth === 0) {
      if (!dispatch) return true;
      const after = sel.to;
      tr.insert(after, create());
      if (!tr.doc.nodeAt(after + 1)) tr.insert(after + 1, paragraph.create());
      tr.setSelection(TextSelection.near(tr.doc.resolve(after + 2)));
      dispatch(tr.scrollIntoView());
      return true;
    }
    if ($from.depth !== 1 || !$from.parent.isTextblock || !sel.empty) return false;
    if (!dispatch) return true;

    if ($from.parentOffset === 0) {
      const before = $from.before();
      tr.insert(before, create());
      tr.setSelection(TextSelection.create(tr.doc, before + 2));
    } else {
      const pos = $from.pos;
      const atEnd = $from.parentOffset === $from.parent.content.size;
      tr.split(pos, 1, atEnd ? [{ type: paragraph }] : undefined);
      tr.insert(pos + 1, create());
      tr.setSelection(TextSelection.create(tr.doc, pos + 3));
    }
    dispatch(tr.scrollIntoView());
    return true;
  };

const insertPageBreak = insertBlockMarker("pageBreak");

/**
 * Las flechas e Inicio/Fin mueven el cursor de forma nativa y ProseMirror
 * lo lee en el evento `selectionchange`, que llega una tarea después. Un
 * comando que se ejecuta desde el despachador global justo tras una
 * flecha (Ctrl+Enter inmediatamente después) veía la posición anterior
 * (reproducido en pagination.spec.ts). Esto adopta la selección del DOM
 * antes de actuar. Solo con selección de texto: una NodeSelection no
 * tiene equivalente en el DOM.
 */
export function syncSelectionFromDOM(view: EditorView): void {
  if (!(view.state.selection instanceof TextSelection)) return;
  const s = view.dom.ownerDocument.getSelection();
  if (!s?.anchorNode || !s.focusNode) return;
  if (!view.dom.contains(s.anchorNode) || !view.dom.contains(s.focusNode)) return;
  try {
    const anchor = view.posAtDOM(s.anchorNode, s.anchorOffset);
    const head = view.posAtDOM(s.focusNode, s.focusOffset);
    const cur = view.state.selection;
    if (anchor === cur.anchor && head === cur.head) return;
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, anchor, head)));
  } catch {
    // Posición del DOM fuera del contenido editable: se deja la del estado.
  }
}

export const PageBreak = Node.create({
  name: "pageBreak",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,

  parseHTML() {
    return [{ tag: "div[data-page-break]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-page-break": "",
        class: "page-break",
        role: "separator",
        "aria-label": m.document.pageBreak,
      }),
      m.document.pageBreak,
    ];
  },

  addCommands() {
    return { setPageBreak: () => insertPageBreak };
  },
});

/**
 * Ctrl+Enter es del registro de comandos (`insert.pageBreak`, el mismo
 * atajo que muestran cinta y paleta). Esto solo impide que HardBreak de
 * StarterKit lo convierta además en un salto de línea. Extensión aparte
 * con prioridad alta: subir la prioridad del NODO lo pondría primero en
 * el grupo "block" y ProseMirror lo usaría para rellenar documentos vacíos.
 */
export const PageBreakKeymap = Extension.create({
  name: "pageBreakKeymap",
  priority: 1000,
  addKeyboardShortcuts() {
    return {
      "Mod-Enter": () => true,
      // Ctrl+Mayús+S es Guardar como (registro de comandos). El atajo
      // propio del tachado de Tiptap (Mod-Shift-s) hacía además tachar la
      // selección con el mismo evento (auditoría R01). El tachado queda
      // en la cinta, sin atajo, como en Word.
      "Mod-Shift-s": () => true,
    };
  },
});
