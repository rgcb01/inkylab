<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import { Editor } from "@tiptap/core";
  import { StarterKit } from "@tiptap/starter-kit";
  import { safeLinkAddress } from "./linkAddress";
  import { TableKit } from "@tiptap/extension-table";
  import { TableStyleExtension } from "./tableStyle";
  import { DatasetTableStorage } from "./datasetTableStorage";
  import { prepareDatasetPaste } from "./datasetPaste";
  import { MathInline } from "./MathInlineExtension";
  import { MathBlock } from "./MathBlockExtension";
  import { Calculation } from "./CalculationExtension";
  import { Plot } from "./PlotExtension";
  import { Diagram, DiagramKeys } from "./DiagramExtension";
  import { Circuit } from "./CircuitExtension";
  import { FreeBody } from "./FreeBodyExtension";
  import { FindReplace } from "./FindReplaceExtension";
  import { normalizeClipboardHtml } from "./clipboardFormatting";
  import { pasteTableRange, serializeTableClipboardText } from "./tableClipboard";
  import { ParagraphFormat } from "./ParagraphFormatExtension";
  import { PortableImage } from "./PortableImageExtension";
  import {
    TextFamily,
    TextSize,
    TextColor,
    TextHighlight,
    Superscript,
    Subscript,
  } from "./TextFormatExtension";
  import {
    workspace,
    consumeFocusRequest,
    registerContentReader,
    type OpenDocument,
  } from "./workspaceState.svelte";
  let stopReading: (() => void) | undefined;
  /** Hubo cambios desde que se abrió: sin ellos se guarda el HTML tal
      como llegó, sin pasar por el esquema (como antes de ADR-0087). */
  let edited = false;
  import { activeEditorState } from "./activeEditorState.svelte";
  import { PageBreak, PageBreakKeymap } from "./PageBreakExtension";
  import { PageStart } from "./PageStartExtension";
  import { ChapterStart } from "./ChapterStartExtension";
  import { CrossRef, Numbering, numberingKey } from "./numbering";
  import { TextbookBox } from "./textbookBox";
  import { DocumentIndex } from "./documentIndex";
  import { Footnote } from "./footnote";
  import { MarginNote } from "./marginNote";
  import { CodeBlock } from "./codeBlock";
  import { Quantity } from "./quantity";
  import { TableFormula } from "./tableFormula";
  import { FormatPainterExtension } from "./formatPainter.svelte";
  import { DropCap } from "./dropCap";
  import { ProblemDifficulty } from "./problems";
  import { ChapterNotes } from "./chapterNotes";
  import { TermEntry, TermList } from "./termList";
  import { IndexTerm } from "./indexTerm";
  import { TitlePage } from "./titlePage";
  import { AnswerList, ProblemAnswer } from "./problemAnswer";
  import { ProblemSolution } from "./problemSolution";
  import { edition } from "./edition.svelte";
  import { BibEntry, Bibliography, Citation } from "./references";
  import { Columns } from "./columns";
  import { FigureGroup } from "./figureGroup";
  import { ListStyleExtension } from "./listStyle";
  import { DecimalAlignExtension } from "./decimalAlign";
  import { PageRefExtension } from "./pageRef";
  import { ColumnBreak } from "./columnBreak";
  import { TextBox } from "./textBox";
  import { Autocorrect } from "./autocorrect.svelte";
  import { InternalLinks } from "./internalLinks";
  import { FloatMove } from "./floatMove";
  import { SectionMove } from "./sectionMove";
  import { SpellCheck } from "./spellcheck/SpellCheckExtension";
  import { Comment } from "./comments";
  import { Deletion, FormatChange, Insertion, TrackChanges } from "./trackChanges";
  import { BlockChanges } from "./blockChanges";
  import { getCommentAuthor } from "./commentAuthor";
  import { Pagination, requestRelayout } from "./pagination";
  import { PAGE_GAP_PX, PX_PER_MM } from "./pageFormat";
  import { gutterMm } from "./headerFooter";
  import { m } from "$lib/i18n/index.svelte";

  /**
   * Una instancia de Tiptap por documento, que vive mientras el documento
   * esté abierto (no mientras esté visible) — ver DocumentEditor.svelte.
   * Esto resuelve la limitación documentada en docs/DOCUMENT_MODEL.md: el
   * historial de deshacer de cada documento ya no se reinicia al cambiar
   * de pestaña y volver, porque el `Editor` nunca se destruye hasta que el
   * documento se cierra de verdad.
   */
  let { doc }: { doc: OpenDocument } = $props();

  let element: HTMLDivElement | undefined = $state();
  let editor: Editor | undefined;

  $effect(() => {
    if (!element || editor) return;
    // `untrack`: Tiptap dispara su transacción inicial de forma síncrona
    // dentro del propio constructor, y esa transacción escribe
    // `doc.content` vía `onTransaction` más abajo — sin `untrack`, esta
    // lectura de `doc.content` quedaría rastreada como dependencia del
    // efecto y esa escritura síncrona lo re-dispararía innecesariamente.
    const initialContent = untrack(() => doc.content);
    editor = new Editor({
      element,
      extensions: [
        StarterKit.configure({
          // El de codeBlock.ts, con colores (ADR-0047).
          codeBlock: false,
          link: {
            openOnClick: false,
            autolink: false,
            linkOnPaste: false,
            isAllowedUri: (url) => !!safeLinkAddress(url),
          },
        }),
        CodeBlock,
        ParagraphFormat,
        PortableImage,
        TextFamily,
        TextSize,
        TextColor,
        TextHighlight,
        Superscript,
        Subscript,
        TableKit.configure({ table: { resizable: true } }),
        TableStyleExtension,
        DatasetTableStorage,
        MathInline,
        MathBlock,
        Calculation,
        Plot,
        Diagram,
        DiagramKeys,
        Circuit,
        FreeBody,
        FindReplace,
        PageBreak,
        PageBreakKeymap,
        PageStart,
        ChapterStart,
        Numbering.configure({ sectionNumbers: () => doc.sectionNumbers }),
        CrossRef,
        TextbookBox,
        DocumentIndex,
        Footnote,
        MarginNote,
        Quantity,
        TableFormula,
        FormatPainterExtension,
        DropCap,
        ProblemDifficulty,
        ChapterNotes,
        TermList,
        TermEntry,
        IndexTerm,
        TitlePage,
        ProblemAnswer,
        AnswerList,
        ProblemSolution,
        Bibliography,
        BibEntry,
        Citation,
        Columns,
        FigureGroup,
        ListStyleExtension,
        DecimalAlignExtension,
        PageRefExtension,
        ColumnBreak,
        TextBox,
        Autocorrect,
        InternalLinks,
        FloatMove,
        SectionMove,
        SpellCheck,
        Comment,
        Insertion,
        Deletion,
        FormatChange,
        BlockChanges,
        TrackChanges.configure({
          author: () => getCommentAuthor() || m.comments.defaultAuthor,
        }),
        Pagination.configure({
          format: () => ({
            pageSize: doc.pageSize,
            margins: doc.margins,
            orientation: doc.orientation,
          }),
          gapPx: PAGE_GAP_PX,
          lineNumbers: () => doc.lineNumbers,
          book: () => ({
            chaptersOnRight: doc.headerFooter.chaptersOnRight,
            gutterPx: gutterMm(doc.headerFooter) * PX_PER_MM,
          }),
          onLayout: ({ pageCount, currentPage, sheets, widthPx }) => {
            doc.pageCount = pageCount;
            doc.currentPage = currentPage;
            doc.sheets = sheets;
            doc.layoutWidthPx = widthPx;
          },
        }),
      ],
      content: initialContent,
      editorProps: {
        transformPastedHTML: normalizeClipboardHtml,
        transformPasted: (slice) => prepareDatasetPaste(slice),
        handlePaste: (view, event) => pasteTableRange(view, event),
        clipboardTextSerializer: serializeTableClipboardText,
        handleDOMEvents: {
          click: (_view, event) => {
            if (event.target instanceof Element && event.target.closest("a[href]"))
              event.preventDefault();
            return false;
          },
          auxclick: (_view, event) => {
            if (event.target instanceof Element && event.target.closest("a[href]"))
              event.preventDefault();
            return false;
          },
        },
        // Función: ProseMirror la reevalúa en cada actualización de la vista,
        // así que nunca vuelve a un nombre viejo.
        // Sin la revisión del navegador: la de la app (ADR-0025) es la
        // única, igual en Windows, en la web y al imprimir.
        attributes: () => ({ "aria-label": m.document.label(doc.title), spellcheck: "false" }),
      },
      onTransaction: ({ transaction }) => {
        // El HTML se pide al guardar (`currentContent`, ADR-0087), no con
        // cada tecla.
        if (transaction.docChanged) {
          edited = true;
          workspace.markChanged(doc);
        }
        if (workspace.activeId === doc.id) activeEditorState.bumpVersion();
      },
    });
    if (workspace.activeId === doc.id) activeEditorState.setEditor(editor);
    const created = editor;
    stopReading?.();
    stopReading = registerContentReader(doc.id, () => (edited ? created.getHTML() : doc.content));
    // Nuevo/abierto por el usuario: cursor en la página, sincrónico (si
    // esperara una tarea, las primeras teclas tras Ctrl+N se perderían).
    // `view.focus()` directo: el comando `focus` de Tiptap espera a
    // `requestAnimationFrame`. La vista Archivo no le roba este foco (ver
    // AppShell: solo devuelve el foco si nadie más lo tomó).
    if (consumeFocusRequest(doc.id) && workspace.activeId === doc.id) editor.view.focus();
  });

  // Título o idioma cambiados sin editar: renombrar el editor ya creado.
  $effect(() => {
    const name = m.document.label(doc.title);
    if (element) editor?.view.dom.setAttribute("aria-label", name);
  });

  // Formato de página cambiado en el inspector: recalcular los cortes.
  $effect(() => {
    void doc.pageSize;
    void doc.margins;
    void doc.orientation;
    void doc.styleProfile;
    void doc.styleOverrides;
    void doc.hyphenation;
    void doc.lineNumbers;
    void doc.headerFooter.chaptersOnRight;
    void doc.headerFooter.twoSided;
    void doc.headerFooter.gutter;
    // Edición del alumno o del profesor (ADR-0088): las soluciones entran
    // o salen de la hoja.
    void edition.value;
    if (editor) requestRelayout(editor.view);
  });

  // Títulos numerados (ADR-0054): rehacer la numeración.
  // Solo depende del campo: despachar dentro de `untrack` (la transacción
  // vuelve a tocar el estado del editor y si no, el efecto se repetiría).
  let lastSectionNumbers: boolean | null = null;
  $effect(() => {
    const on = doc.sectionNumbers;
    untrack(() => {
      const view = editor?.view;
      if (!view || view.isDestroyed || on === lastSectionNumbers) return;
      lastSectionNumbers = on;
      view.dispatch(view.state.tr.setMeta(numberingKey, "refresh"));
    });
  });

  $effect(() => {
    if (!editor) return;
    if (workspace.activeId === doc.id) {
      activeEditorState.setEditor(editor);
    }
  });

  onDestroy(() => {
    // Lo último escrito queda en `content` (por si se vuelve a montar).
    if (edited && editor && !editor.isDestroyed) doc.content = editor.getHTML();
    stopReading?.();
    if (activeEditorState.editor === editor) activeEditorState.setEditor(null);
    editor?.destroy();
  });
</script>

<div class="editor-instance" bind:this={element}></div>

<style>
  .editor-instance {
    width: 100%;
    height: 100%;
  }
</style>
