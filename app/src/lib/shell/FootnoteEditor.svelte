<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import { Editor, Extension, Node, type JSONContent } from "@tiptap/core";
  import { StarterKit } from "@tiptap/starter-kit";
  import { m } from "$lib/i18n/index.svelte";
  import Button from "$lib/ui/Button.svelte";
  import { MathInline } from "./MathInlineExtension";
  import { Subscript, Superscript } from "./TextFormatExtension";

  /**
   * Editor del texto de una nota al pie (ADR-0021), en el Inspector: un
   * renglón con negrita, cursiva, subíndice, superíndice y ecuaciones en
   * línea. Cada cambio se manda con `onchange` (el contenido del párrafo,
   * en JSON) y lo escribe en el documento `setFootnoteContent`, así que
   * deshacer en el documento también lo deshace. Si el documento cambia la
   * nota por otro lado (deshacer), el editor se pone al día.
   */
  let {
    id,
    content,
    onchange,
    label = m.footnotes.text,
  }: {
    id: string;
    /** Nombre del campo (también edita la respuesta de un problema). */
    label?: string;
    content: JSONContent[];
    onchange: (content: JSONContent[]) => void;
  } = $props();

  let element: HTMLDivElement;
  let editor = $state.raw<Editor | null>(null);
  let version = $state(0);

  // Un solo párrafo: la nota no tiene párrafos ni listas.
  const OneParagraph = Node.create({ name: "doc", topNode: true, content: "paragraph" });
  const Shortcuts = Extension.create({
    name: "footnoteShortcuts",
    addKeyboardShortcuts() {
      return {
        "Mod-,": () => this.editor.commands.toggleMark("subscript"),
        "Mod-.": () => this.editor.commands.toggleMark("superscript"),
        // Enter no parte la nota en dos párrafos.
        Enter: () => true,
      };
    },
  });

  const docOf = (inline: JSONContent[]): JSONContent => ({
    type: "doc",
    content: [{ type: "paragraph", content: inline.length ? inline : undefined }],
  });
  const inlineOf = (ed: Editor): JSONContent[] => ed.getJSON().content?.[0]?.content ?? [];

  $effect(() => {
    const ed = new Editor({
      element,
      extensions: [
        StarterKit.configure({
          document: false,
          heading: false,
          blockquote: false,
          bulletList: false,
          orderedList: false,
          listItem: false,
          listKeymap: false,
          codeBlock: false,
          code: false,
          horizontalRule: false,
          hardBreak: false,
          dropcursor: false,
          gapcursor: false,
          strike: false,
          underline: false,
          link: false,
          trailingNode: false,
          undoRedo: false,
        }),
        OneParagraph,
        Superscript,
        Subscript,
        MathInline,
        Shortcuts,
      ],
      // Solo el contenido inicial: los cambios llegan por el efecto de abajo.
      content: untrack(() => docOf(content)),
      editorProps: {
        attributes: {
          id,
          role: "textbox",
          "aria-label": untrack(() => label),
          class: "footnote-editor-input",
        },
      },
      onUpdate: ({ editor: e }) => onchange(inlineOf(e)),
      onTransaction: () => (version += 1),
    });
    editor = ed;
    return () => {
      ed.destroy();
      editor = null;
    };
  });

  // El documento cambió la nota por otro lado: ponerse al día.
  $effect(() => {
    const next = content;
    const ed = editor;
    if (!ed || ed.isDestroyed) return;
    if (JSON.stringify(inlineOf(ed)) === JSON.stringify(next)) return;
    ed.commands.setContent(docOf(next), { emitUpdate: false });
  });

  onDestroy(() => editor?.destroy());

  const active = (mark: string) => {
    void version;
    return editor?.isActive(mark) ?? false;
  };
  // Los botones no le quitan el foco al texto: lo siguiente que se
  // escribe va a la nota (como los botones de formato de la cinta).
  const keepFocus = (event: MouseEvent) => event.preventDefault();
  const toggle = (mark: string) => editor?.chain().focus().toggleMark(mark).run();
  const insertEquation = () => {
    if (!editor?.chain().focus().insertMathInline().run()) return;
    // La ecuación nueva queda seleccionada: su campo recibe el foco.
    requestAnimationFrame(() =>
      element.querySelector<HTMLElement>("math-field:last-of-type")?.focus(),
    );
  };
</script>

<div class="footnote-editor">
  <!-- Los atajos de formato son de este editor: que no lleguen al atajo
       global de la app, que los aplicaría al documento (y la nota dejaría
       de estar seleccionada). Ctrl+Z sí pasa: deshace en el documento. -->
  <div
    bind:this={element}
    class="footnote-editor-box"
    role="presentation"
    onkeydown={(e) => {
      if ((e.ctrlKey || e.metaKey) && ["b", "i", "u", ",", "."].includes(e.key.toLowerCase()))
        e.stopPropagation();
    }}
  ></div>
  <div class="footnote-editor-tools" role="group" aria-label={m.footnotes.format}>
    <Button
      size="sm"
      onmousedown={keepFocus}
      aria-pressed={active("bold")}
      onclick={() => toggle("bold")}>{m.footnotes.bold}</Button
    >
    <Button
      size="sm"
      onmousedown={keepFocus}
      aria-pressed={active("italic")}
      onclick={() => toggle("italic")}>{m.footnotes.italic}</Button
    >
    <Button
      size="sm"
      onmousedown={keepFocus}
      aria-pressed={active("subscript")}
      onclick={() => toggle("subscript")}>{m.footnotes.subscript}</Button
    >
    <Button
      size="sm"
      onmousedown={keepFocus}
      aria-pressed={active("superscript")}
      onclick={() => toggle("superscript")}>{m.footnotes.superscript}</Button
    >
    <Button size="sm" onmousedown={keepFocus} onclick={insertEquation}
      >{m.footnotes.equation}</Button
    >
  </div>
</div>

<style>
  .footnote-editor {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .footnote-editor-box :global(.footnote-editor-input) {
    min-height: 4.2em;
    padding: var(--space-1) var(--space-2);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-md);
    background: var(--surface-panel-raised);
    font-family: var(--font-family-document);
    font-size: var(--font-size-md);
    line-height: 1.4;
    outline: none;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .footnote-editor-box :global(.footnote-editor-input:focus-visible),
  .footnote-editor-box :global(.footnote-editor-input:focus) {
    border-color: var(--accent-default);
    box-shadow: 0 0 0 1px var(--accent-default);
  }
  .footnote-editor-box :global(.footnote-editor-input p) {
    margin: 0;
  }
  /* Ecuaciones como en la hoja: en línea, sin cromo en reposo. */
  .footnote-editor-box :global(.math-inline-field) {
    display: inline-block;
    line-height: 1;
    vertical-align: baseline;
    padding: 0 1px;
    border: 1px solid transparent;
    border-radius: 2px;
  }
  .footnote-editor-box :global(.math-inline-field::part(content)),
  .footnote-editor-box :global(.math-inline-field::part(container)) {
    padding: 0;
    min-height: 0;
  }
  .footnote-editor-box :global(math-field:focus-within) {
    border-color: var(--accent-default);
  }
  .footnote-editor-box :global(math-field.empty) {
    min-width: 1.6em;
  }
  .footnote-editor-box :global(math-field.empty:not(:focus-within)) {
    border: 1px dashed var(--text-secondary);
  }
  .footnote-editor-box :global(math-field:not(:focus-within)::part(menu-toggle)),
  .footnote-editor-box :global(math-field::part(virtual-keyboard-toggle)) {
    display: none;
  }
  .footnote-editor-tools {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }
  .footnote-editor-tools :global(.btn[aria-pressed="true"]) {
    background: var(--accent-subtle-bg);
    border-color: var(--accent-default);
  }
</style>
