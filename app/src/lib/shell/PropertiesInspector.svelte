<script lang="ts">
  import { m } from "$lib/i18n/index.svelte";
  import { NodeSelection } from "@tiptap/pm/state";
  import { IMAGE_WIDTHS, parseCrop, validImageWidth } from "./portableImage";
  import { setImageCrop } from "./imageCrop.svelte";
  import { STYLE_PROFILES, isStyleProfile } from "./documentStyles";
  import DocumentStyleEditor from "./DocumentStyleEditor.svelte";
  import DatasetPreview from "./DatasetPreview.svelte";
  import DatasetRepair from "./DatasetRepair.svelte";
  import { selectedTableSnapshot, type TableSnapshot } from "./datasetPreview";
  import { parseDatasetMetadata, type DatasetMetadata } from "./datasetMetadata";
  import {
    applyDatasetRepair,
    attachDataset,
    readStoredDataset,
    updateDatasetConfiguration,
    type DatasetRepairPlan,
    type StoredDataset,
  } from "./datasetTableStorage";
  import PropertyField from "$lib/ui/PropertyField.svelte";
  import TextInput from "$lib/ui/TextInput.svelte";
  import Select from "$lib/ui/Select.svelte";
  import { LINE_TRACES, type LineTrace } from "./diagramCurves";
  import NumericInput from "$lib/ui/NumericInput.svelte";
  import InspectorSection from "$lib/ui/InspectorSection.svelte";
  import DiagramLayersPanel from "./DiagramLayersPanel.svelte";
  import { MAX_WATERMARK_LENGTH, validLineNumbering, workspace } from "./workspaceState.svelte";
  import { LINE_NUMBERING } from "./watermark";
  import { activeEditorState } from "./activeEditorState.svelte";
  import { describeSelection, wordCount, type SelectionContext } from "./documentInsights";
  import {
    PAGE_SIZES,
    MARGIN_PRESETS,
    ORIENTATIONS,
    isPageSize,
    isMarginsPreset,
    isOrientation,
    resolveFormat,
    sheetSizeMm,
    type PageFormatOverrides,
  } from "./pageFormat";
  import { pageStartAt } from "./PageStartExtension";
  import { chapterCaption, documentChapters, setChapterAppendix } from "./ChapterStartExtension";
  import { removeTitlePage, titlePageAt } from "./titlePage";
  import { removeAnswer, selectedAnswer, setAnswerContent } from "./problemAnswer";
  import { calculationResults, fullResult } from "./calculationResults.svelte";
  import type { Visibility } from "./CalculationExtension";
  import Checkbox from "$lib/ui/Checkbox.svelte";
  import Button from "$lib/ui/Button.svelte";
  import { tick } from "svelte";
  import {
    GUTTERS,
    MAX_CELL_LENGTH,
    MAX_PAGE_START,
    gutterMm,
    type Gutter,
    type HeaderFooterBand,
    type HeaderFooterSlot,
  } from "./headerFooter";
  import { commandRegistry } from "../commands/commandRegistry.svelte";
  import { FIGURE_WRAPS } from "./figureWrap";
  import { inspectorRequest } from "./inspectorRequest.svelte";
  import type { OpenDocument } from "./workspaceState.svelte";
  import { circuitContext } from "./circuitContext.svelte";
  import { numberTargetOf, numberingOf, referenceLabel, setNumberAttrs } from "./numbering";
  import { boxAt, setBoxTitle, unwrapBox, type BoxKind } from "./textbookBox";
  import { documentHasChapters, setFrontMatterRoman, setPageStart } from "./appCommands";
  import {
    bibliographyAt,
    citationLabels,
    citationStyleOf,
    selectedCitation,
    setCitationNarrative,
    setCitationStyle,
    sortBibliography,
    type CitationStyle,
  } from "./references";
  import { sortTermList, termListAt, type TermListKind } from "./termList";
  import { indexTermAt, removeIndexTerm, setIndexTerm } from "./indexTerm";
  import { replaceInlineAtomContent, selectedFootnote, setFootnoteContent } from "./footnote";
  import { selectedMarginNote } from "./marginNote";
  import { CODE_LANGUAGES, codeBlockAt } from "./codeBlock";
  import { selectedQuantity, setQuantityAttr } from "./quantity";
  import { selectedFormula, setFormulaAttr, MAX_DECIMALS } from "./tableFormula";
  import { isTauri } from "@tauri-apps/api/core";
  import { problemAt, validDifficulty } from "./problems";
  import FootnoteEditor from "./FootnoteEditor.svelte";
  import {
    addReply,
    commentAt,
    listComments,
    removeComment,
    updateComment,
    updateReply,
  } from "./comments";
  import { getCommentAuthor } from "./commentAuthor";
  import type { JSONContent } from "@tiptap/core";
  import { columnsAt, unwrapColumns } from "./columns";
  import { freeBodyContext, type FreeBodyField } from "./freeBodyContext.svelte";
  import {
    diagramContext,
    TEXT_SIZES,
    STROKE_WEIGHTS,
    FILL_COLORS,
    type DiagramField,
    type TextStyleValue,
  } from "./diagramContext.svelte";

  const styleProfileOptions = $derived(
    STYLE_PROFILES.map((value) => ({ value, label: m.documentStyles[value] })),
  );

  const pageSizeOptions = $derived.by(() =>
    Object.entries(PAGE_SIZES).map(([value, def]) => ({
      value,
      label: def.label,
    })),
  );
  const marginsOptions = $derived.by(() =>
    Object.entries(MARGIN_PRESETS).map(([value, def]) => ({
      value,
      label: def.label,
    })),
  );
  const orientationOptions = $derived.by(() =>
    Object.entries(ORIENTATIONS).map(([value, def]) => ({
      value,
      label: def.label,
    })),
  );
  /** Opciones de una página: «como el documento (valor)» y luego las propias. */
  const withInherit = (options: { value: string; label: string }[], inherited: string) => [
    { value: "", label: m.page.inherit(inherited) },
    ...options,
  ];

  // Página conceptual que contiene el cursor (ADR-0008): marca y su formato.
  const currentPage = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    if (!editor) return null;
    const found = pageStartAt(editor.state.doc, editor.state.selection.from);
    return found ? { pos: found.pos, attrs: found.node.attrs as PageFormatOverrides } : null;
  });
  function setPageOverride(key: keyof PageFormatOverrides, value: string) {
    const editor = activeEditorState.editor;
    const page = currentPage;
    if (!editor || !page) return;
    const ok =
      key === "pageSize" ? isPageSize : key === "margins" ? isMarginsPreset : isOrientation;
    const next = value && ok(value) ? value : null;
    if (page.attrs[key] === next) return;
    editor.commands.updatePageStart(page.pos, { [key]: next });
  }

  // Capítulo que contiene el cursor (ADR-0008): el último antes de él, si
  // el documento tiene alguno. Delimita el alcance de sus cálculos
  // (ADR-0007 §3) — de solo lectura aquí; el título se edita en el propio
  // marcador del documento.
  const currentChapter = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    if (!editor) return null;
    const chapters = documentChapters(editor.state.doc);
    const from = editor.state.selection.from;
    let current: (typeof chapters)[number] | null = null;
    for (const c of chapters) if (c.pos < from) current = c;
    return current;
  });

  // Visibilidad del cálculo seleccionado (ADR-0007 §3): se lee del propio
  // nodo (no viaja en el resultado de `evaluate_sheet`, que no la necesita).
  const calcVisibility = $derived.by((): Visibility => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    if (!editor || selection?.kind !== "calculation") return "public";
    return (editor.state.doc.nodeAt(selection.pos)?.attrs.visibility as Visibility) ?? "public";
  });
  function setCalcVisibility(value: string) {
    const editor = activeEditorState.editor;
    if (!editor || selection?.kind !== "calculation") return;
    if (value !== "private" && value !== "public" && value !== "global") return;
    editor.commands.setCalculationVisibility(selection.pos, value);
  }
  const visibilityOptions = $derived.by(() => [
    { value: "private", label: m.inspector.private },
    { value: "public", label: m.inspector.public },
    { value: "global", label: m.inspector.global },
  ]);

  // Fórmula de tabla seleccionada (ADR-0096).
  const tableFormula = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    const found = editor ? selectedFormula(editor.state) : null;
    if (!found) return null;
    const a = found.node.attrs;
    return {
      formula: String(a.formula ?? ""),
      decimals: a.decimals === null || a.decimals === undefined ? "" : String(a.decimals),
      result: String(a.result ?? ""),
      error: String(a.error ?? ""),
    };
  });
  const decimalOptions = $derived([
    { value: "", label: m.tableFormula.auto },
    ...Array.from({ length: MAX_DECIMALS + 1 }, (_, d) => ({ value: String(d), label: String(d) })),
  ]);
  function setFormula(key: "formula" | "decimals", value: string) {
    const editor = activeEditorState.editor;
    if (!editor) return;
    setFormulaAttr(
      editor.view,
      key,
      key === "decimals" ? (value === "" ? null : Number(value)) : value,
    );
  }

  // Cantidad con unidad seleccionada (ADR-0046).
  const quantity = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    const found = editor ? selectedQuantity(editor.state) : null;
    return found
      ? { value: String(found.node.attrs.value), unit: String(found.node.attrs.unit) }
      : null;
  });
  function setQuantity(key: "value" | "unit", value: string) {
    const editor = activeEditorState.editor;
    if (editor) setQuantityAttr(editor.view, key, value);
  }

  // Bloque de código con el cursor (ADR-0047) y su lenguaje.
  const codeBlock = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    const found = editor ? codeBlockAt(editor.state) : null;
    return found ? { pos: found.pos, language: String(found.node.attrs.language ?? "") } : null;
  });
  const codeLanguageOptions = $derived.by(() => {
    const known: { value: string; label: string }[] = [
      { value: "", label: m.codeBlock.plain },
      ...CODE_LANGUAGES.map((l) => ({ value: l.id, label: l.label })),
    ];
    // Un lenguaje que no está en la lista (de otro archivo) se conserva.
    const current = codeBlock?.language;
    return current && !known.some((o) => o.value === current)
      ? [...known, { value: current, label: current }]
      : known;
  });
  // Problema de fin de capítulo con el cursor (ADR-0045).
  const problem = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    const found = editor ? problemAt(editor.state) : null;
    return found ? { pos: found.pos, number: found.number, difficulty: found.difficulty } : null;
  });
  const difficultyOptions = $derived([
    { value: "0", label: m.problems.difficultyNone },
    { value: "1", label: `★ ${m.problems.difficulty1}` },
    { value: "2", label: `★★ ${m.problems.difficulty2}` },
    { value: "3", label: `★★★ ${m.problems.difficulty3}` },
  ]);
  function setDifficulty(value: string) {
    const editor = activeEditorState.editor;
    const found = editor ? problemAt(editor.state) : null;
    if (!editor || !found) return;
    const next = validDifficulty(value);
    if (next === found.difficulty) return;
    editor.view.dispatch(editor.state.tr.setNodeAttribute(found.pos, "difficulty", next));
  }

  function setCodeLanguage(language: string) {
    const editor = activeEditorState.editor;
    const found = editor ? codeBlockAt(editor.state) : null;
    if (!editor || !found) return;
    editor.view.dispatch(editor.state.tr.setNodeAttribute(found.pos, "language", language || null));
  }

  // Contexto real de la selección del editor activo (D03). `version` sube
  // en cada transacción, incluidos cambios de selección.
  const selection = $derived.by((): SelectionContext | undefined => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    return editor ? describeSelection(editor) : undefined;
  });
  // Numeración (ADR-0017): pie de figura o de tabla, o número de ecuación,
  // del bloque seleccionado.
  const numberTarget = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    return editor ? numberTargetOf(editor.state) : null;
  });
  function setNumbering(attrs: { caption?: string; numbered?: boolean; numberRows?: boolean }) {
    const editor = activeEditorState.editor;
    if (!editor || !numberTarget) return;
    setNumberAttrs(editor.view, numberTarget.pos, attrs);
  }
  // Nota al pie seleccionada y tramo a dos columnas (ADR-0020).
  const footnote = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    if (!editor) return null;
    const found = selectedFootnote(editor.state);
    return found
      ? {
          id: String(found.node.attrs.id ?? ""),
          number: found.number,
          end: found.end,
          content: (found.node.content.toJSON() ?? []) as JSONContent[],
        }
      : null;
  });
  // Nota al margen seleccionada (ADR-0044).
  const marginNote = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    const found = editor ? selectedMarginNote(editor.state) : null;
    return found
      ? {
          id: String(found.node.attrs.id ?? ""),
          content: (found.node.content.toJSON() ?? []) as JSONContent[],
        }
      : null;
  });
  // Respuesta de un problema seleccionada y portada con el cursor (ADR-0024).
  const answer = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    const found = editor ? selectedAnswer(editor.state) : null;
    return found
      ? {
          id: String(found.node.attrs.id ?? ""),
          number: found.number,
          content: (found.node.content.toJSON() ?? []) as JSONContent[],
        }
      : null;
  });
  // Comentario donde está el cursor (ADR-0027).
  const comment = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    return editor ? commentAt(editor.state) : null;
  });
  // El texto se pasa al documento tras una pausa al escribir o al salir
  // del campo, no en cada tecla: así es UN paso de deshacer (los cambios
  // de una marca no se agrupan solos en el historial).
  let commentTimer: ReturnType<typeof setTimeout> | null = null;
  function commitCommentText(id: string, text: string) {
    if (commentTimer) clearTimeout(commentTimer);
    commentTimer = null;
    const editor = activeEditorState.editor;
    if (!editor) return;
    // Por id: al salir del campo con un clic en el documento, el cursor
    // puede estar ya en otro lado.
    const current = listComments(editor.state.doc).find((x) => x.id === id);
    if (current && current.text !== text) updateComment(editor.view, id, { text });
  }
  function scheduleCommentText(id: string, text: string) {
    if (commentTimer) clearTimeout(commentTimer);
    commentTimer = setTimeout(() => commitCommentText(id, text), 500);
  }
  // Respuestas (ADR-0092): el texto de una respuesta se guarda al salir
  // del campo; la nueva, con «Responder» o Ctrl+Enter.
  let replyDraft = $state("");
  function commitReplyText(id: string, replyId: string, text: string) {
    const editor = activeEditorState.editor;
    if (!editor) return;
    const reply = listComments(editor.state.doc)
      .find((x) => x.id === id)
      ?.replies.find((r) => r.id === replyId);
    if (reply && reply.text !== text) updateReply(editor.view, id, replyId, text);
  }
  function sendReply(id: string) {
    const editor = activeEditorState.editor;
    const text = replyDraft.trim();
    if (!editor || !text) return;
    addReply(editor.view, id, getCommentAuthor() || m.comments.defaultAuthor, text);
    replyDraft = "";
  }
  const commentDate = (iso: string) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime())
      ? ""
      : new Intl.DateTimeFormat(m.meta.intl, { dateStyle: "medium", timeStyle: "short" }).format(d);
  };
  const inTitlePage = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    return !!editor && !!titlePageAt(editor.state);
  });
  const hasChapters = $derived(documentHasChapters());
  // Bibliografía donde está el cursor y cita seleccionada (ADR-0022).
  const bibliography = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    const found = editor ? bibliographyAt(editor.state) : null;
    return found ? { style: (found.node.attrs.citationStyle as CitationStyle) ?? "numeric" } : null;
  });
  const citation = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    const found = editor ? selectedCitation(editor.state) : null;
    if (!editor || !found) return null;
    const label = citationLabels(editor.state.doc).get(String(found.node.attrs.target ?? ""));
    return {
      narrative: !!found.node.attrs.narrative,
      authorYear: citationStyleOf(editor.state.doc) === "authorYear",
      label: label?.short ?? null,
    };
  });
  // Nomenclatura o glosario donde está el cursor, y entrada del índice
  // alfabético en el cursor (ADR-0023).
  const termListKind = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    const found = editor ? termListAt(editor.state) : null;
    return found ? (found.node.attrs.kind as TermListKind) : null;
  });
  const indexTerm = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    return editor ? indexTermAt(editor.state) : null;
  });
  const citationStyles = $derived([
    { value: "numeric", label: m.references.styleNumeric },
    { value: "authorYear", label: m.references.styleAuthorYear },
  ]);
  const inColumns = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    return !!editor && !!columnsAt(editor.state);
  });
  // Caja de Ejemplo o Problemas que contiene el cursor (ADR-0018).
  const box = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    if (!editor) return null;
    const found = boxAt(editor.state);
    if (!found) return null;
    const n = numberingOf(editor.state).get(String(found.node.attrs.id ?? ""));
    return {
      kind: found.node.attrs.kind as BoxKind,
      title: String(found.node.attrs.title ?? ""),
      label: n ? referenceLabel(n) : null,
    };
  });
  const tableSnapshot = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    return editor ? selectedTableSnapshot(editor) : null;
  });

  // Forma seleccionada DENTRO de un circuito (décima-primera porción,
  // ADR-0014 §Pendiente "integración con el inspector"): un `circuit` es
  // un solo nodo átomo de ProseMirror, así que `selection` arriba nunca
  // ve sus componentes/cables — viven en el estado propio del NodeView,
  // expuesto vía `circuitContext` (mismo puente que ya usa la pestaña
  // contextual "Circuito" del ribbon). `render()` en CircuitExtension.ts
  // bumpea `activeEditorState.version` en cada selección, no solo en
  // cada edición de datos.
  const circuitSelection = $derived.by(() => {
    void activeEditorState.version;
    return circuitContext.active?.selected ?? null;
  });
  function setCircuitField(
    patch: Partial<{ x: number; y: number; name: string; valueExpr: string; freqExpr: string }>,
  ) {
    circuitContext.active?.setSelectedField(patch);
  }
  // Cuerpo libre (M14, ADR-0015): mismo puente que el circuito. Sin nada
  // seleccionado dentro del bloque, el Inspector edita el cuerpo (largo).
  const freeBodySelection = $derived.by(() => {
    void activeEditorState.version;
    return freeBodyContext.active?.selected ?? null;
  });
  function setFreeBodyField(patch: FreeBodyField) {
    freeBodyContext.active?.setSelectedField(patch);
  }
  // Diagrama (M12): mismo puente. `diagramActive` sin selección muestra
  // solo una pista de cómo empezar.
  const diagramActive = $derived.by(() => {
    void activeEditorState.version;
    return !!diagramContext.active;
  });
  const diagramSelection = $derived.by(() => {
    void activeEditorState.version;
    return diagramContext.active?.selected ?? null;
  });
  function setDiagramField(patch: DiagramField) {
    diagramContext.active?.setSelectedField(patch);
  }
  /** Tamaño del lienzo del diagrama activo (ADR-0016 §Tamaño del lienzo). */
  const diagramCanvas = $derived.by(() => {
    void activeEditorState.version;
    const c = diagramContext.active?.canvas;
    return c ? { width: c.width, height: c.height } : null;
  });
  function setCanvasSize(width: number, height: number) {
    diagramContext.active?.setCanvasSize(width, height);
    activeEditorState.bumpVersion();
  }
  const storedDataset = $derived.by((): StoredDataset => {
    const table = tableSnapshot;
    const editor = activeEditorState.editor;
    if (!table || !editor) return { status: "none" };
    const stored = readStoredDataset(table.node);
    if (stored.status !== "ready") return stored;
    let matches = 0;
    editor.state.doc.descendants((node) => {
      const raw: unknown = node.attrs.datasetMetadata;
      if (typeof raw === "string" && parseDatasetMetadata(raw)?.id === stored.metadata.id) {
        matches++;
      }
    });
    return matches === 1 ? stored : { status: "invalid" };
  });

  function storeDataset(snapshot: TableSnapshot, metadata: DatasetMetadata): boolean {
    const editor = activeEditorState.editor;
    if (!editor || tableSnapshot?.node !== snapshot.node) return false;
    const tr =
      storedDataset.status === "ready"
        ? updateDatasetConfiguration(editor.state, snapshot.pos, snapshot.node, metadata)
        : attachDataset(editor.state, snapshot.pos, snapshot.node, metadata);
    if (!tr) return false;
    editor.view.dispatch(tr);
    return true;
  }

  function repairDataset(snapshot: TableSnapshot, plan: DatasetRepairPlan): boolean {
    const editor = activeEditorState.editor;
    if (!editor || tableSnapshot?.node !== snapshot.node) return false;
    const tr = applyDatasetRepair(editor.state, snapshot.pos, snapshot.node, plan);
    if (!tr) return false;
    editor.view.dispatch(tr);
    return true;
  }

  const imageWidths = $derived.by(() => {
    const current = selection?.kind === "portableImage" ? selection.width : "75";
    return [...new Set([...IMAGE_WIDTHS, current])]
      .sort((a, b) => Number(a) - Number(b))
      .map((value) => ({ value, label: `${value}%` }));
  });
  // Recorte (ADR-0041): un lado a la vez, con el ancho ajustado.
  const CROP_SIDES = ["top", "right", "bottom", "left"] as const;
  function setCropSide(side: (typeof CROP_SIDES)[number], value: number) {
    const editor = activeEditorState.editor;
    const current = selection;
    if (!editor || current?.kind !== "portableImage") return;
    const node = editor.state.doc.nodeAt(current.pos);
    if (node?.type.name !== "portableImage") return;
    setImageCrop(editor.view, current.pos, {
      ...parseCrop(node.attrs.crop),
      [side]: Number(value) || 0,
    });
  }
  function setImage(key: "alt" | "caption" | "width", value: string) {
    const editor = activeEditorState.editor;
    const current = selection;
    if (!editor || current?.kind !== "portableImage") return;
    const node = editor.state.doc.nodeAt(current.pos);
    if (node?.type.name !== "portableImage") return;
    const next =
      key === "width" ? validImageWidth(value) : value.slice(0, key === "alt" ? 300 : 500);
    if (node.attrs[key] === next) return;
    const tr = editor.state.tr.setNodeMarkup(current.pos, undefined, {
      ...node.attrs,
      [key]: next,
    });
    tr.setSelection(NodeSelection.create(tr.doc, current.pos));
    editor.view.dispatch(tr);
  }
  const words = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    return editor ? wordCount(editor) : 0;
  });

  // Cálculo vivo (ADR-0007): qué define, qué usa y quién lo usa.
  const calc = $derived.by(() => {
    void calculationResults.version;
    const editor = activeEditorState.editor;
    if (!editor || selection?.kind !== "calculation") return undefined;
    const r = calculationResults.get(editor, selection.id);
    if (!r) return undefined;
    const usedBy = r.defines
      ? calculationResults
          .usersOf(editor, r.defines)
          .map((u) => u.defines ?? m.inspector.expression)
      : [];
    return { ...r, usedBy };
  });

  const selectionTitle = $derived(m.inspector.kinds as Record<SelectionContext["kind"], string>);

  const fmt = (mm: number) => Math.round(mm * 10) / 10;
  let openDataset = $state(false);
  let openDoc = $state(true);
  let openPage = $state(true);
  let openChapter = $state(true);
  let openThisPage = $state(true);
  let openSel = $state(true);
  let openCircuit = $state(true);
  let openFreeBody = $state(true);
  let openDiagram = $state(true);
  let openLayers = $state(true);
  let openHeaderFooter = $state(false);

  // Encabezado y pie (M05): cada celda se guarda en el documento y lo
  // marca como cambiado; el dibujo en las hojas es inmediato.
  const BANDS = $derived<{ band: HeaderFooterBand; label: string }[]>([
    { band: "header", label: m.inspector.header },
    { band: "footer", label: m.inspector.footer },
  ]);
  const SLOTS = $derived<{ slot: HeaderFooterSlot; label: string }[]>([
    { slot: "left", label: m.inspector.left },
    { slot: "center", label: m.inspector.center },
    { slot: "right", label: m.inspector.right },
  ]);
  // Marca de agua (ADR-0050) y números de renglón (ADR-0051).
  function setWatermark(doc: OpenDocument, value: string) {
    // Al escribir solo se limita el largo: los espacios se quitan al
    // dibujar y al abrir el archivo.
    const v = value.slice(0, MAX_WATERMARK_LENGTH);
    if (doc.watermark === v) return;
    doc.watermark = v;
    workspace.markChanged(doc);
  }
  function setLineNumbers(doc: OpenDocument, value: string) {
    const v = validLineNumbering(value);
    if (doc.lineNumbers === v) return;
    doc.lineNumbers = v;
    workspace.markChanged(doc);
  }
  const lineNumberOptions = $derived(
    LINE_NUMBERING.map((value) => ({ value, label: m.lineNumbers[value] })),
  );

  function setCell(
    doc: OpenDocument,
    band: HeaderFooterBand,
    slot: HeaderFooterSlot,
    value: string,
  ) {
    const v = value.slice(0, MAX_CELL_LENGTH);
    if (doc.headerFooter[band][slot] === v) return;
    doc.headerFooter[band][slot] = v;
    workspace.markChanged(doc);
  }
  function setEvenCell(
    doc: OpenDocument,
    band: HeaderFooterBand,
    slot: HeaderFooterSlot,
    value: string,
  ) {
    const v = value.slice(0, MAX_CELL_LENGTH);
    if (doc.headerFooter.even[band][slot] === v) return;
    doc.headerFooter.even[band][slot] = v;
    workspace.markChanged(doc);
  }
  /** Interruptores de imprenta (ADR-0039): los mismos comandos que la
      cinta (Disposición › Imprenta). */
  function toggle(id: string, value: boolean, current: boolean) {
    if (value !== current) commandRegistry.get(id)?.execute();
  }
  // Texto alrededor (ADR-0040): lo mismo que la cinta (figure.wrap.*).
  const figureWrap = $derived.by(() => {
    void activeEditorState.version;
    return FIGURE_WRAPS.find((w) => commandRegistry.get(`figure.wrap.${w}`)?.checked?.()) ?? "none";
  });
  const wrapOptions = $derived(
    FIGURE_WRAPS.map((w) => ({ value: w, label: m.figureWrap.options[w] })),
  );
  const gutterOptions = $derived(
    (Object.keys(GUTTERS) as Gutter[]).map((g) => ({ value: g, label: m.page.gutters[g] })),
  );
  function setDifferentFirstPage(doc: OpenDocument, value: boolean) {
    if (doc.headerFooter.differentFirstPage === value) return;
    doc.headerFooter.differentFirstPage = value;
    workspace.markChanged(doc);
  }

  // Comandos de la cinta (Insertar › Encabezado / Pie de página) piden el
  // foco en un campo: abrir la sección y enfocarlo cuando ya esté pintado.
  $effect(() => {
    const r = inspectorRequest.current;
    if (!r) return;
    // Capas del diagrama (ADR-0035) o encabezado y pie.
    if (r.fieldId.startsWith("inspector-layers")) openLayers = true;
    else openHeaderFooter = true;
    void tick().then(() => document.getElementById(r.fieldId)?.focus());
  });
</script>

<aside class="inspector" aria-label={m.inspector.region}>
  <header class="inspector-header">{m.inspector.title}</header>
  {#if workspace.active}
    {@const doc = workspace.active}
    {@const size = sheetSizeMm(doc.pageSize, doc.orientation)}
    {@const margin = MARGIN_PRESETS[doc.margins].mm}

    {#if selection}
      <InspectorSection
        title={m.inspector.selection(selectionTitle[selection.kind])}
        bind:open={openSel}
      >
        {#if selection.kind === "table"}
          <PropertyField label={m.inspector.rows}>
            <NumericInput value={selection.rows} readonly compact ariaLabel={m.inspector.rows} />
          </PropertyField>
          <PropertyField label={m.inspector.columns}>
            <NumericInput
              value={selection.columns}
              readonly
              compact
              ariaLabel={m.inspector.columns}
            />
          </PropertyField>
          <PropertyField label={m.inspector.activeCell}>
            <span class="inspector-value"
              >{m.inspector.cellAt(selection.row, selection.column)}</span
            >
          </PropertyField>
        {:else if selection.kind === "mathInline" || selection.kind === "mathBlock"}
          <PropertyField label={m.inspector.notation}>
            <span class="inspector-value">LaTeX</span>
          </PropertyField>
          <PropertyField label={m.inspector.source}>
            <code class="inspector-code" title={selection.latex}>{selection.latex || "—"}</code>
          </PropertyField>
        {:else if selection.kind === "calculation"}
          <PropertyField label={m.inspector.expression}>
            <code class="inspector-code" title={selection.expression}
              >{selection.expression || "—"}</code
            >
          </PropertyField>
          {#if calc}
            <PropertyField label={m.inspector.value}>
              {#if calc.value !== null}
                <code class="inspector-code" title={fullResult(calc)}>{fullResult(calc)}</code>
              {:else}
                <span class="inspector-value calc-error">{calc.error}</span>
              {/if}
            </PropertyField>
            <PropertyField label={m.inspector.defines}>
              <code class="inspector-code">{calc.defines ?? "—"}</code>
            </PropertyField>
            <PropertyField label={m.inspector.uses}>
              <span class="inspector-value"
                >{calc.uses.length ? calc.uses.join(", ") : m.inspector.nothing}</span
              >
            </PropertyField>
            {#if calc.defines}
              <PropertyField label={m.inspector.usedBy}>
                <span class="inspector-value"
                  >{calc.usedBy.length ? calc.usedBy.join(", ") : m.inspector.nothing}</span
                >
              </PropertyField>
              <PropertyField label={m.inspector.visibility} for="inspector-calc-visibility">
                <Select
                  id="inspector-calc-visibility"
                  compact
                  options={visibilityOptions}
                  value={calcVisibility}
                  onchange={(e: Event) => setCalcVisibility((e.target as HTMLSelectElement).value)}
                />
              </PropertyField>
              <p class="inspector-hint">
                {calcVisibility === "global"
                  ? m.inspector.globalHint
                  : calcVisibility === "private"
                    ? m.inspector.privateHint
                    : m.inspector.publicHint}
              </p>
            {/if}
          {/if}
          <PropertyField label={m.inspector.units}>
            {#if calc?.unit}
              <code class="inspector-code">{calc.unit}</code>
            {:else}
              <span class="inspector-value muted">{m.inspector.noUnits}</span>
            {/if}
          </PropertyField>
          {#if calc?.dimension && calc.dimension !== "1"}
            <PropertyField label={m.inspector.dimension}>
              <code class="inspector-code">{calc.dimension}</code>
            </PropertyField>
          {/if}
          <p class="inspector-hint">{m.inspector.calcHint}</p>
        {:else if selection.kind === "portableImage"}
          <PropertyField label={m.image.alt} for="inspector-image-alt">
            <TextInput
              id="inspector-image-alt"
              compact
              bind:value={
                () => (selection?.kind === "portableImage" ? selection.alt : ""),
                (v) => setImage("alt", v)
              }
            />
          </PropertyField>
          <PropertyField label={m.image.caption} for="inspector-image-caption">
            <TextInput
              id="inspector-image-caption"
              compact
              bind:value={
                () => (selection?.kind === "portableImage" ? selection.caption : ""),
                (v) => setImage("caption", v)
              }
            />
          </PropertyField>
          <PropertyField label={m.image.width} for="inspector-image-width">
            <Select
              id="inspector-image-width"
              compact
              options={imageWidths}
              value={selection.width}
              onchange={(e: Event) => setImage("width", (e.target as HTMLSelectElement).value)}
            />
          </PropertyField>
          {@render wrapField("inspector-image-wrap")}
          <p class="inspector-subhead">{m.image.cropSection}</p>
          {@const crop = parseCrop(selection.crop)}
          {#each CROP_SIDES as side (side)}
            <PropertyField label={m.image.cropSides[side]} for={`inspector-image-crop-${side}`}>
              <NumericInput
                id={`inspector-image-crop-${side}`}
                compact
                min={0}
                max={90}
                unit="%"
                ariaLabel={`${m.image.cropSection}: ${m.image.cropSides[side]}`}
                bind:value={() => crop[side], (v) => setCropSide(side, v)}
              />
            </PropertyField>
          {/each}
          <p class="inspector-hint">{m.image.cropHint}</p>
        {:else if selection.kind === "heading"}
          <PropertyField label={m.inspector.level}>
            <NumericInput
              value={selection.level}
              readonly
              compact
              ariaLabel={m.inspector.headingLevel}
            />
          </PropertyField>
        {:else if selection.kind === "listItem"}
          <PropertyField label={m.inspector.listType}>
            <span class="inspector-value"
              >{selection.ordered ? m.inspector.numbered : m.inspector.bulleted}</span
            >
          </PropertyField>
        {:else}
          <PropertyField label={m.inspector.style}>
            <span class="inspector-value"
              >{selection.kind === "blockquote" ? m.inspector.quote : m.inspector.normalText}</span
            >
          </PropertyField>
        {/if}
      </InspectorSection>
    {/if}

    {#if circuitSelection}
      {@const comp = circuitSelection}
      <InspectorSection
        title={m.inspector.selection(m.circuit.kinds[comp.kind])}
        bind:open={openCircuit}
      >
        {#if comp.kind === "wire"}
          <p class="inspector-hint">{m.circuit.wireSelected}</p>
        {:else}
          <PropertyField label={m.circuit.x} for="inspector-circuit-x">
            <NumericInput
              id="inspector-circuit-x"
              compact
              ariaLabel={m.circuit.x}
              bind:value={() => comp.x, (v) => setCircuitField({ x: v })}
            />
          </PropertyField>
          <PropertyField label={m.circuit.y} for="inspector-circuit-y">
            <NumericInput
              id="inspector-circuit-y"
              compact
              ariaLabel={m.circuit.y}
              bind:value={() => comp.y, (v) => setCircuitField({ y: v })}
            />
          </PropertyField>
          {#if comp.kind !== "ground"}
            <PropertyField label={m.circuit.fieldName} for="inspector-circuit-name">
              <TextInput
                id="inspector-circuit-name"
                compact
                ariaLabel={m.circuit.fieldName}
                bind:value={() => comp.name, (v) => setCircuitField({ name: v })}
              />
            </PropertyField>
            <PropertyField label={m.circuit.fieldValue} for="inspector-circuit-value">
              <TextInput
                id="inspector-circuit-value"
                compact
                ariaLabel={m.circuit.fieldValue}
                bind:value={() => comp.valueExpr, (v) => setCircuitField({ valueExpr: v })}
              />
            </PropertyField>
            {#if comp.kind === "acSource"}
              <PropertyField label={m.circuit.fieldFrequency} for="inspector-circuit-freq">
                <TextInput
                  id="inspector-circuit-freq"
                  compact
                  ariaLabel={m.circuit.fieldFrequency}
                  bind:value={() => comp.freqExpr, (v) => setCircuitField({ freqExpr: v })}
                />
              </PropertyField>
            {/if}
          {/if}
        {/if}
      </InspectorSection>
    {/if}

    {#if diagramActive}
      {#snippet paint(style: TextStyleValue)}
        <PropertyField label={m.diagram.stroke} for="inspector-diagram-stroke">
          <Select
            id="inspector-diagram-stroke"
            compact
            options={STROKE_WEIGHTS.map((w) => ({ value: w, label: m.diagram.strokes[w] }))}
            value={style.stroke}
            onchange={(e: Event) =>
              setDiagramField({
                stroke: (e.target as HTMLSelectElement).value as TextStyleValue["stroke"],
              })}
          />
        </PropertyField>
        {#if style.fill !== null}
          <PropertyField label={m.diagram.fill} for="inspector-diagram-fill">
            <Select
              id="inspector-diagram-fill"
              compact
              options={FILL_COLORS.map((c) => ({ value: c, label: m.diagram.fills[c] }))}
              value={style.fill}
              onchange={(e: Event) =>
                setDiagramField({
                  fill: (e.target as HTMLSelectElement).value as NonNullable<
                    TextStyleValue["fill"]
                  >,
                })}
            />
          </PropertyField>
        {/if}
      {/snippet}
      {#snippet textStyle(style: TextStyleValue)}
        <PropertyField label={m.diagram.textSize} for="inspector-diagram-text-size">
          <Select
            id="inspector-diagram-text-size"
            compact
            options={TEXT_SIZES.map((size) => ({ value: size, label: m.diagram.textSizes[size] }))}
            value={style.size}
            onchange={(e: Event) =>
              setDiagramField({
                textSize: (e.target as HTMLSelectElement).value as TextStyleValue["size"],
              })}
          />
        </PropertyField>
        <div class="inspector-checks">
          <Checkbox
            label={m.diagram.bold}
            bind:checked={() => style.bold, (v) => setDiagramField({ bold: v })}
          />
          <Checkbox
            label={m.diagram.italic}
            bind:checked={() => style.italic, (v) => setDiagramField({ italic: v })}
          />
        </div>
      {/snippet}
      <InspectorSection
        title={diagramSelection
          ? m.inspector.selection(
              diagramSelection.kind === "rect"
                ? (m.diagram.figures[diagramSelection.figure] ??
                    m.diagram.symbols[diagramSelection.figure] ??
                    m.diagram.kinds.rect)
                : diagramSelection.kind === "multiple"
                  ? diagramSelection.grouped
                    ? m.diagram.groupTitle(diagramSelection.count)
                    : m.diagram.multipleTitle(diagramSelection.count)
                  : m.diagram.kinds[diagramSelection.kind],
            )
          : m.diagram.name}
        bind:open={openDiagram}
      >
        {#if !diagramSelection}
          <p class="inspector-hint">{m.diagram.noSelection}</p>
          {#if diagramCanvas}
            {@const size = diagramCanvas}
            <PropertyField label={m.diagram.canvasWidth} for="inspector-diagram-canvas-width">
              <NumericInput
                id="inspector-diagram-canvas-width"
                compact
                ariaLabel={m.diagram.canvasWidth}
                bind:value={() => size.width, (v) => setCanvasSize(v, size.height)}
              />
            </PropertyField>
            <PropertyField label={m.diagram.canvasHeight} for="inspector-diagram-canvas-height">
              <NumericInput
                id="inspector-diagram-canvas-height"
                compact
                ariaLabel={m.diagram.canvasHeight}
                bind:value={() => size.height, (v) => setCanvasSize(size.width, v)}
              />
            </PropertyField>
            <p class="inspector-hint">{m.diagram.canvasHint}</p>
            {@render wrapField("inspector-diagram-wrap")}
          {/if}
        {:else if diagramSelection.kind === "multiple"}
          <p class="inspector-hint">
            {diagramSelection.grouped ? m.diagram.groupHint : m.diagram.multipleHint}
          </p>
          {@render textStyle(diagramSelection.style)}
          {@render paint(diagramSelection.style)}
        {:else if diagramSelection.kind === "connector"}
          {@const c = diagramSelection}
          <p class="inspector-hint">{m.diagram.connectorSelected}</p>
          {#if c.orthogonal}
            <p class="inspector-hint">{m.diagram.connectorHint}</p>
          {/if}
          {@render textStyle(c.style)}
          {@render paint(c.style)}
          <PropertyField label={m.diagram.label} for="inspector-diagram-text">
            <TextInput
              id="inspector-diagram-text"
              compact
              ariaLabel={m.diagram.label}
              bind:value={() => c.text, (v) => setDiagramField({ text: v })}
            />
          </PropertyField>
          <p class="inspector-hint">{m.diagram.labelHint}</p>
          <div class="inspector-checks">
            <Checkbox
              label={m.diagram.orthogonal}
              bind:checked={() => c.orthogonal, (v) => setDiagramField({ orthogonal: v })}
            />
            <Checkbox
              label={m.diagram.arrowStart}
              bind:checked={() => c.arrowStart, (v) => setDiagramField({ arrowStart: v })}
            />
            <Checkbox
              label={m.diagram.arrowEnd}
              bind:checked={() => c.arrowEnd, (v) => setDiagramField({ arrowEnd: v })}
            />
            <Checkbox
              label={m.diagram.dashed}
              bind:checked={() => c.dashed, (v) => setDiagramField({ dashed: v })}
            />
          </div>
        {:else if diagramSelection.kind === "rect"}
          {@const r = diagramSelection}
          {@const textLabel = r.symbol ? m.diagram.label : m.diagram.text}
          <PropertyField label={textLabel} for="inspector-diagram-text">
            <TextInput
              id="inspector-diagram-text"
              compact
              rows={r.symbol ? undefined : 2}
              ariaLabel={textLabel}
              bind:value={() => r.text, (v) => setDiagramField({ text: v })}
            />
          </PropertyField>
          {#if r.symbol}
            <p class="inspector-hint">{m.diagram.labelHint}</p>
          {/if}
          {#if r.gluedTo.length}
            <p class="inspector-hint">{m.diagram.gluedTo(r.gluedTo.join(", "))}</p>
          {/if}
          {@render textStyle(r.style)}
          {@render paint(r.style)}
          {#each [["x", m.diagram.x, r.x], ["y", m.diagram.y, r.y], ["width", m.diagram.width, r.width], ["height", m.diagram.height, r.height]] as const as [key, label, value] (key)}
            <PropertyField {label} for={`inspector-diagram-${key}`}>
              <NumericInput
                id={`inspector-diagram-${key}`}
                compact
                ariaLabel={label}
                bind:value={() => value, (v) => setDiagramField({ [key]: v })}
              />
            </PropertyField>
          {/each}
          <PropertyField label={m.diagram.angle} for="inspector-diagram-angle">
            <NumericInput
              id="inspector-diagram-angle"
              compact
              ariaLabel={m.diagram.angle}
              bind:value={() => r.angle, (v) => setDiagramField({ angle: v })}
            />
          </PropertyField>
          <p class="inspector-hint">{m.diagram.angleHint}</p>
        {:else}
          {@const l = diagramSelection}
          {#if l.gluedTo.length}
            <p class="inspector-hint">{m.diagram.gluedTo(l.gluedTo.join(", "))}</p>
          {/if}
          <PropertyField label={m.diagram.label} for="inspector-diagram-text">
            <TextInput
              id="inspector-diagram-text"
              compact
              ariaLabel={m.diagram.label}
              bind:value={() => l.text, (v) => setDiagramField({ text: v })}
            />
          </PropertyField>
          <p class="inspector-hint">{m.diagram.labelHint}</p>
          {@render textStyle(l.style)}
          {@render paint(l.style)}
          <div class="inspector-checks">
            <Checkbox
              label={m.diagram.arrowStart}
              bind:checked={() => l.arrowStart, (v) => setDiagramField({ arrowStart: v })}
            />
            <Checkbox
              label={m.diagram.arrowEnd}
              bind:checked={() => l.arrowEnd, (v) => setDiagramField({ arrowEnd: v })}
            />
            <Checkbox
              label={m.diagram.dashed}
              bind:checked={() => l.dashed, (v) => setDiagramField({ dashed: v })}
            />
          </div>
          {#each [["x1", m.diagram.x1, l.x1], ["y1", m.diagram.y1, l.y1], ["x2", m.diagram.x2, l.x2], ["y2", m.diagram.y2, l.y2]] as const as [key, label, value] (key)}
            <PropertyField {label} for={`inspector-diagram-${key}`}>
              <NumericInput
                id={`inspector-diagram-${key}`}
                compact
                ariaLabel={label}
                bind:value={() => value, (v) => setDiagramField({ [key]: v })}
              />
            </PropertyField>
          {/each}
          <PropertyField label={m.diagram.trace} for="inspector-diagram-trace">
            <Select
              id="inspector-diagram-trace"
              compact
              options={LINE_TRACES.map((t) => ({ value: t, label: m.diagram.traces[t] }))}
              value={l.trace}
              onchange={(e: Event) =>
                setDiagramField({ trace: (e.target as HTMLSelectElement).value as LineTrace })}
            />
          </PropertyField>
          {#if l.points > 0}
            <p class="inspector-hint">{m.diagram.pointsHint(l.points)}</p>
          {:else}
            <PropertyField label={m.diagram.bend} for="inspector-diagram-bend">
              <NumericInput
                id="inspector-diagram-bend"
                compact
                ariaLabel={m.diagram.bend}
                bind:value={() => l.bend, (v) => setDiagramField({ bend: v })}
              />
            </PropertyField>
            <p class="inspector-hint">{m.diagram.bendHint}</p>
          {/if}
          <div class="inspector-checks">
            <Checkbox
              label={m.diagram.shade}
              bind:checked={() => l.shadeTo !== null, (v) => setDiagramField({ shade: v })}
            />
          </div>
          {#if l.shadeTo !== null}
            <PropertyField label={m.diagram.shadeTo} for="inspector-diagram-shadeTo">
              <NumericInput
                id="inspector-diagram-shadeTo"
                compact
                ariaLabel={m.diagram.shadeTo}
                bind:value={() => l.shadeTo ?? 0, (v) => setDiagramField({ shadeTo: v })}
              />
            </PropertyField>
          {/if}
          <p class="inspector-hint">{m.diagram.shadeHint}</p>
          {#if l.cycle}
            <div class="inspector-checks">
              <Checkbox
                label={m.diagram.cycleShaded}
                bind:checked={() => true, (v) => !v && setDiagramField({ cycle: false })}
              />
            </div>
          {/if}
        {/if}
      </InspectorSection>
      {#if diagramContext.active}
        <InspectorSection title={m.diagram.layers.section} bind:open={openLayers}>
          <DiagramLayersPanel handle={diagramContext.active} />
        </InspectorSection>
      {/if}
    {/if}

    {#if comment}
      {@const c = comment}
      <InspectorSection title={m.comments.section}>
        <p class="inspector-hint comment-byline">
          {m.comments.byline(c.author || m.comments.defaultAuthor, commentDate(c.date))}
        </p>
        <div class="inspector-stacked">
          <label class="inspector-stacked-label" for="inspector-comment-text"
            >{m.comments.text}</label
          >
          {#key c.id}
            <textarea
              id="inspector-comment-text"
              class="inspector-textarea"
              rows="4"
              value={c.text}
              oninput={(e) => scheduleCommentText(c.id, e.currentTarget.value)}
              onblur={(e) => commitCommentText(c.id, e.currentTarget.value)}></textarea>
          {/key}
        </div>
        {#if c.replies.length}
          <ol class="comment-replies" aria-label={m.comments.replies}>
            {#each c.replies as r, i (r.id)}
              <li class="comment-reply">
                <p class="inspector-hint comment-byline">
                  {m.comments.byline(r.author || m.comments.defaultAuthor, commentDate(r.date))}
                </p>
                <textarea
                  class="inspector-textarea"
                  rows="2"
                  aria-label={m.comments.replyN(i + 1, r.author || m.comments.defaultAuthor)}
                  value={r.text}
                  onblur={(e) => commitReplyText(c.id, r.id, e.currentTarget.value)}></textarea>
                <Button
                  size="sm"
                  onclick={() => {
                    const editor = activeEditorState.editor;
                    if (editor) updateReply(editor.view, c.id, r.id, null);
                  }}>{m.comments.removeReply}</Button
                >
              </li>
            {/each}
          </ol>
        {/if}
        <div class="inspector-stacked">
          <label class="inspector-stacked-label" for="inspector-comment-reply"
            >{m.comments.replyLabel}</label
          >
          {#key c.id}
            <textarea
              id="inspector-comment-reply"
              class="inspector-textarea"
              rows="2"
              bind:value={replyDraft}
              onkeydown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                  // Sin que llegue al atajo de la ventana (Ctrl+Enter es
                  // salto de página y partiría el texto comentado).
                  e.preventDefault();
                  e.stopPropagation();
                  sendReply(c.id);
                }
              }}></textarea>
          {/key}
          <div class="inspector-actions">
            <Button size="sm" disabled={!replyDraft.trim()} onclick={() => sendReply(c.id)}
              >{m.comments.reply}</Button
            >
          </div>
        </div>
        <Checkbox
          label={m.comments.resolved}
          bind:checked={
            () => c.resolved,
            (v) => {
              const editor = activeEditorState.editor;
              if (editor) updateComment(editor.view, c.id, { resolved: v });
            }
          }
        />
        <p class="inspector-hint">{m.comments.resolvedHint}</p>
        <p class="inspector-hint">{m.comments.hint}</p>
        <div class="inspector-actions">
          <Button
            size="sm"
            onclick={() => {
              const editor = activeEditorState.editor;
              if (editor) removeComment(editor.view, c.id);
            }}>{m.comments.remove}</Button
          >
        </div>
      </InspectorSection>
    {/if}

    {#if answer}
      {@const a = answer}
      <InspectorSection title={m.answers.section(a.number)}>
        <div class="inspector-stacked">
          <span class="inspector-stacked-label">{m.answers.text}</span>
          {#key a.id}
            <FootnoteEditor
              id="inspector-answer-text"
              label={m.answers.text}
              content={a.content}
              onchange={(content) => {
                const editor = activeEditorState.editor;
                if (editor) setAnswerContent(editor.view, content);
              }}
            />
          {/key}
        </div>
        <p class="inspector-hint">{m.footnotes.formatHint}</p>
        <p class="inspector-hint">{m.answers.hint}</p>
        <div class="inspector-actions">
          <Button
            size="sm"
            onclick={() => {
              const editor = activeEditorState.editor;
              if (editor) removeAnswer(editor.view);
            }}>{m.answers.remove}</Button
          >
        </div>
      </InspectorSection>
    {/if}

    {#if inTitlePage}
      <InspectorSection title={m.titlePage.section}>
        <p class="inspector-hint">{m.titlePage.hint}</p>
        <div class="inspector-actions">
          <Button
            size="sm"
            onclick={() => {
              const editor = activeEditorState.editor;
              if (editor) removeTitlePage(editor.view);
            }}>{m.titlePage.remove}</Button
          >
        </div>
      </InspectorSection>
    {/if}

    {#if footnote}
      {@const f = footnote}
      <InspectorSection
        title={f.end ? m.chapterNotes.section(f.number) : m.footnotes.section(f.number)}
      >
        <!-- A lo ancho del panel (no en la fila etiqueta–valor): es un texto. -->
        <div class="inspector-stacked">
          <span class="inspector-stacked-label">{m.footnotes.text}</span>
          {#key f.id}
            <FootnoteEditor
              id="inspector-footnote-text"
              content={f.content}
              onchange={(content) => {
                const editor = activeEditorState.editor;
                if (editor) setFootnoteContent(editor.view, content);
              }}
            />
          {/key}
        </div>
        <p class="inspector-hint">{m.footnotes.formatHint}</p>
        <p class="inspector-hint">{f.end ? m.chapterNotes.hint : m.footnotes.hint}</p>
      </InspectorSection>
    {/if}

    {#if tableFormula}
      <InspectorSection title={m.tableFormula.section}>
        <PropertyField label={m.tableFormula.formula} for="inspector-table-formula">
          <TextInput
            id="inspector-table-formula"
            compact
            bind:value={() => tableFormula?.formula ?? "", (v) => setFormula("formula", v)}
          />
        </PropertyField>
        <PropertyField label={m.tableFormula.decimals} for="inspector-table-formula-decimals">
          <Select
            id="inspector-table-formula-decimals"
            compact
            options={decimalOptions}
            value={tableFormula.decimals}
            onchange={(e: Event) => setFormula("decimals", (e.target as HTMLSelectElement).value)}
          />
        </PropertyField>
        <PropertyField label={m.tableFormula.result} for="inspector-table-formula-result">
          <output
            id="inspector-table-formula-result"
            class="formula-result"
            class:formula-error={!!tableFormula.error}
            aria-live="polite"
            >{tableFormula.error || tableFormula.result || m.tableFormula.noResult}</output
          >
        </PropertyField>
        {#if !isTauri()}<p class="inspector-hint">{m.tableFormula.desktopOnly}</p>{/if}
        <p class="inspector-hint">{m.tableFormula.hint}</p>
      </InspectorSection>
    {/if}

    {#if quantity}
      <InspectorSection title={m.quantity.section}>
        <PropertyField label={m.quantity.value} for="inspector-quantity-value">
          <TextInput
            id="inspector-quantity-value"
            compact
            bind:value={() => quantity?.value ?? "", (v) => setQuantity("value", v)}
          />
        </PropertyField>
        <PropertyField label={m.quantity.unit} for="inspector-quantity-unit">
          <TextInput
            id="inspector-quantity-unit"
            compact
            bind:value={() => quantity?.unit ?? "", (v) => setQuantity("unit", v)}
          />
        </PropertyField>
        <p class="inspector-hint">{m.quantity.hint}</p>
      </InspectorSection>
    {/if}

    {#if problem}
      <InspectorSection title={m.problems.section(problem.number)}>
        <PropertyField label={m.problems.difficulty} for="inspector-problem-difficulty">
          <Select
            id="inspector-problem-difficulty"
            compact
            options={difficultyOptions}
            value={String(problem.difficulty)}
            onchange={(e: Event) => setDifficulty((e.target as HTMLSelectElement).value)}
          />
        </PropertyField>
        <p class="inspector-hint">{m.problems.hint}</p>
      </InspectorSection>
    {/if}

    {#if codeBlock}
      <InspectorSection title={m.codeBlock.section}>
        <PropertyField label={m.codeBlock.language} for="inspector-code-language">
          <Select
            id="inspector-code-language"
            compact
            options={codeLanguageOptions}
            value={codeBlock.language}
            onchange={(e: Event) => setCodeLanguage((e.target as HTMLSelectElement).value)}
          />
        </PropertyField>
        <p class="inspector-hint">{m.codeBlock.hint}</p>
      </InspectorSection>
    {/if}

    {#if marginNote}
      {@const n = marginNote}
      <InspectorSection title={m.marginNotes.section}>
        <div class="inspector-stacked">
          <span class="inspector-stacked-label">{m.marginNotes.text}</span>
          {#key n.id}
            <FootnoteEditor
              id="inspector-margin-note-text"
              label={m.marginNotes.text}
              content={n.content}
              onchange={(content) => {
                const editor = activeEditorState.editor;
                const found = editor ? selectedMarginNote(editor.state) : null;
                if (editor && found)
                  replaceInlineAtomContent(editor.view, found.pos, found.node, content);
              }}
            />
          {/key}
        </div>
        <p class="inspector-hint">{m.footnotes.formatHint}</p>
        <p class="inspector-hint">{m.marginNotes.hint}</p>
      </InspectorSection>
    {/if}

    {#if bibliography}
      {@const b = bibliography}
      <InspectorSection title={m.references.bibliography}>
        <PropertyField label={m.references.style} for="inspector-citation-style">
          <Select
            id="inspector-citation-style"
            compact
            options={citationStyles}
            value={b.style}
            onchange={(e: Event) => {
              const editor = activeEditorState.editor;
              const v = (e.target as HTMLSelectElement).value;
              if (editor)
                setCitationStyle(editor.view, v === "authorYear" ? "authorYear" : "numeric");
            }}
          />
        </PropertyField>
        <p class="inspector-hint">
          {b.style === "authorYear" ? m.references.authorYearHint : m.references.numericHint}
        </p>
        <!-- ADR-0023: ordenar por apellidos y año, en un paso de deshacer. -->
        <div class="inspector-actions">
          <Button
            size="sm"
            onclick={() => {
              const editor = activeEditorState.editor;
              if (editor) sortBibliography(editor.view);
            }}>{m.references.sortBib}</Button
          >
        </div>
        <p class="inspector-hint">{m.references.sortBibHint}</p>
      </InspectorSection>
    {/if}

    {#if termListKind}
      {@const kind = termListKind}
      <InspectorSection title={m.termList.title[kind]}>
        <p class="inspector-hint">{m.termList.hint[kind]}</p>
        <div class="inspector-actions">
          <Button
            size="sm"
            onclick={() => {
              const editor = activeEditorState.editor;
              if (editor) sortTermList(editor.view);
            }}>{m.termList.sort}</Button
          >
        </div>
        <p class="inspector-hint">{m.termList.sortHint[kind]}</p>
      </InspectorSection>
    {/if}

    {#if indexTerm}
      {@const t = indexTerm}
      <InspectorSection title={m.indexTerm.section}>
        <PropertyField label={m.indexTerm.term} for="inspector-index-term">
          <TextInput
            id="inspector-index-term"
            compact
            ariaLabel={m.indexTerm.term}
            bind:value={
              () => t.term,
              (v) => {
                const editor = activeEditorState.editor;
                if (editor) setIndexTerm(editor.view, v);
              }
            }
          />
        </PropertyField>
        <p class="inspector-hint">{m.indexTerm.hint}</p>
        <div class="inspector-actions">
          <Button
            size="sm"
            onclick={() => {
              const editor = activeEditorState.editor;
              if (editor) removeIndexTerm(editor.view);
            }}>{m.indexTerm.remove}</Button
          >
        </div>
      </InspectorSection>
    {/if}

    {#if citation}
      {@const c = citation}
      <InspectorSection title={m.references.citationSection}>
        <PropertyField label={m.references.target}>
          <span>{c.label ?? m.references.brokenHint}</span>
        </PropertyField>
        <div class="inspector-check">
          <Checkbox
            label={m.references.narrative}
            disabled={!c.authorYear}
            bind:checked={
              () => c.narrative,
              (v) => {
                const editor = activeEditorState.editor;
                if (editor) setCitationNarrative(editor.view, v);
              }
            }
          />
        </div>
        {#if !c.authorYear}
          <p class="inspector-hint">{m.references.narrativeNeedsAuthorYear}</p>
        {/if}
      </InspectorSection>
    {/if}

    {#if inColumns}
      <InspectorSection title={m.columns.section}>
        <p class="inspector-hint">{m.columns.hint}</p>
        <div class="inspector-actions">
          <Button
            size="sm"
            onclick={() => {
              const editor = activeEditorState.editor;
              if (editor) unwrapColumns(editor.view);
            }}>{m.columns.remove}</Button
          >
        </div>
      </InspectorSection>
    {/if}

    {#if box}
      {@const b = box}
      <InspectorSection title={`${m.boxes.section}: ${b.label ?? m.boxes[b.kind]}`}>
        {#if b.kind !== "problems"}
          <PropertyField label={m.boxes.title} for="inspector-box-title">
            <TextInput
              id="inspector-box-title"
              compact
              ariaLabel={m.boxes.title}
              bind:value={
                () => b.title,
                (v) => {
                  const editor = activeEditorState.editor;
                  if (editor) setBoxTitle(editor.view, v);
                }
              }
            />
          </PropertyField>
          <p class="inspector-hint">
            {b.kind === "example"
              ? m.boxes.titleHint
              : b.kind === "definition" || b.kind === "theorem"
                ? m.boxes.namedTitleHint
                : m.boxes.plainTitleHint}
          </p>
        {:else}
          <p class="inspector-hint">{m.boxes.problemsHint}</p>
        {/if}
        <div class="inspector-actions">
          <Button
            size="sm"
            onclick={() => {
              const editor = activeEditorState.editor;
              if (editor) unwrapBox(editor.view);
            }}>{m.boxes.remove}</Button
          >
        </div>
        <p class="inspector-hint">{m.boxes.removeHint}</p>
      </InspectorSection>
    {/if}

    {#if numberTarget}
      {@const nt = numberTarget}
      <InspectorSection title={m.numbering.section}>
        {#if nt.kind === "equation"}
          <div class="inspector-checks">
            <Checkbox
              label={m.numbering.numberEquation}
              bind:checked={() => nt.numbered, (v) => setNumbering({ numbered: v })}
            />
            {#if nt.aligned}
              <!-- Ecuación alineada (ADR-0058). -->
              <Checkbox
                label={m.alignedMath.numberRows}
                disabled={!nt.numbered}
                bind:checked={() => nt.numberRows, (v) => setNumbering({ numberRows: v })}
              />
            {/if}
          </div>
          <p class="inspector-hint">{m.numbering.equationHint}</p>
        {:else if nt.type === "portableImage"}
          <p class="inspector-hint">
            {nt.group ? m.figureGroup.subCaptionHint : m.numbering.imageHint}
          </p>
        {:else}
          {@const label = nt.kind === "table" ? m.numbering.tableCaption : m.numbering.caption}
          <PropertyField {label} for="inspector-number-caption">
            <TextInput
              id="inspector-number-caption"
              compact
              ariaLabel={label}
              bind:value={() => nt.caption, (v) => setNumbering({ caption: v })}
            />
          </PropertyField>
          <p class="inspector-hint">
            {nt.kind === "table"
              ? m.numbering.tableCaptionHint
              : nt.group
                ? m.figureGroup.subCaptionHint
                : m.numbering.captionHint}
          </p>
        {/if}
        {#if nt.label}
          <p class="inspector-hint">{m.numbering.numberedAs(nt.label)}</p>
        {/if}
        {#if nt.group}
          {@const group = nt.group}
          <!-- Subfiguras (ADR-0060): el pie del conjunto. -->
          <PropertyField label={m.figureGroup.groupCaption} for="inspector-group-caption">
            <TextInput
              id="inspector-group-caption"
              compact
              ariaLabel={m.figureGroup.groupCaption}
              bind:value={
                () => group.caption,
                (v) => {
                  const editor = activeEditorState.editor;
                  if (editor) setNumberAttrs(editor.view, group.pos, { caption: v });
                }
              }
            />
          </PropertyField>
          {#if group.label}
            <p class="inspector-hint">{m.numbering.numberedAs(group.label)}</p>
          {/if}
        {/if}
      </InspectorSection>
    {/if}

    {#if freeBodySelection}
      {@const fb = freeBodySelection}
      <InspectorSection
        title={m.inspector.selection(
          fb.kind === "body" ? m.freeBody.body : m.freeBody.kinds[fb.kind],
        )}
        bind:open={openFreeBody}
      >
        {#if fb.kind === "body"}
          <PropertyField label={m.freeBody.fieldLength} for="inspector-freebody-length">
            <TextInput
              id="inspector-freebody-length"
              compact
              ariaLabel={m.freeBody.fieldLength}
              bind:value={() => fb.lengthExpr, (v) => setFreeBodyField({ lengthExpr: v })}
            />
          </PropertyField>
        {:else}
          <PropertyField label={m.freeBody.fieldName} for="inspector-freebody-name">
            <TextInput
              id="inspector-freebody-name"
              compact
              ariaLabel={m.freeBody.fieldName}
              bind:value={() => fb.name, (v) => setFreeBodyField({ name: v })}
            />
          </PropertyField>
          {#if fb.kind === "force" || fb.kind === "couple"}
            {@const valueLabel =
              fb.kind === "force" ? m.freeBody.fieldForce : m.freeBody.fieldMoment}
            <PropertyField label={valueLabel} for="inspector-freebody-value">
              <TextInput
                id="inspector-freebody-value"
                compact
                ariaLabel={valueLabel}
                bind:value={() => fb.valueExpr, (v) => setFreeBodyField({ valueExpr: v })}
              />
            </PropertyField>
          {/if}
          {#if fb.kind === "distributed"}
            <PropertyField label={m.freeBody.fieldStartIntensity} for="inspector-freebody-value">
              <TextInput
                id="inspector-freebody-value"
                compact
                ariaLabel={m.freeBody.fieldStartIntensity}
                bind:value={() => fb.valueExpr, (v) => setFreeBodyField({ valueExpr: v })}
              />
            </PropertyField>
            <PropertyField label={m.freeBody.fieldEndIntensity} for="inspector-freebody-end-value">
              <TextInput
                id="inspector-freebody-end-value"
                compact
                placeholder={m.freeBody.endIntensityPlaceholder}
                ariaLabel={m.freeBody.fieldEndIntensity}
                bind:value={() => fb.endValueExpr, (v) => setFreeBodyField({ endValueExpr: v })}
              />
            </PropertyField>
          {/if}
          {@const positionLabel =
            fb.kind === "distributed" ? m.freeBody.fieldStart : m.freeBody.fieldPosition}
          <PropertyField label={positionLabel} for="inspector-freebody-position">
            <TextInput
              id="inspector-freebody-position"
              compact
              ariaLabel={positionLabel}
              bind:value={() => fb.positionExpr, (v) => setFreeBodyField({ positionExpr: v })}
            />
          </PropertyField>
          {#if fb.kind === "distributed"}
            <PropertyField label={m.freeBody.fieldEnd} for="inspector-freebody-end">
              <TextInput
                id="inspector-freebody-end"
                compact
                ariaLabel={m.freeBody.fieldEnd}
                bind:value={
                  () => fb.endPositionExpr, (v) => setFreeBodyField({ endPositionExpr: v })
                }
              />
            </PropertyField>
          {/if}
          {#if fb.kind === "force" || fb.kind === "roller" || fb.kind === "distributed"}
            <PropertyField label={m.freeBody.fieldAngle} for="inspector-freebody-angle">
              <NumericInput
                id="inspector-freebody-angle"
                compact
                step={15}
                ariaLabel={m.freeBody.fieldAngle}
                bind:value={() => fb.angle, (v) => setFreeBodyField({ angle: v })}
              />
            </PropertyField>
          {/if}
        {/if}
      </InspectorSection>
    {/if}

    {#if tableSnapshot}
      <InspectorSection title={m.dataset.title} bind:open={openDataset}>
        {#key tableSnapshot.node}
          {@const captured = tableSnapshot}
          <DatasetPreview
            snapshot={captured.result}
            stored={storedDataset}
            onAttach={(metadata) => storeDataset(captured, metadata)}
          />
          {#if storedDataset.status === "invalid"}
            <DatasetRepair
              table={captured.node}
              onApply={(plan) => repairDataset(captured, plan)}
            />
          {/if}
        {/key}
      </InspectorSection>
    {/if}

    <InspectorSection title={m.inspector.document} bind:open={openDoc}>
      <PropertyField label={m.inspector.docTitle} for="inspector-title">
        <TextInput id="inspector-title" bind:value={doc.title} compact />
      </PropertyField>
      <PropertyField label={m.documentStyles.profile} for="inspector-style-profile">
        <Select
          id="inspector-style-profile"
          compact
          options={styleProfileOptions}
          value={doc.styleProfile}
          onchange={(e: Event) => {
            const value = (e.target as HTMLSelectElement).value;
            if (isStyleProfile(value) && value !== doc.styleProfile) {
              doc.styleProfile = value;
              workspace.markChanged(doc);
            }
          }}
        />
      </PropertyField>
      <PropertyField label={m.inspector.state}>
        <span class="inspector-value" class:dirty={doc.dirty}
          >{doc.dirty ? m.common.unsavedChanges : m.common.noChanges}</span
        >
      </PropertyField>
      <PropertyField label={m.inspector.words}>
        <NumericInput value={words} readonly compact ariaLabel={m.inspector.words} />
      </PropertyField>
      <PropertyField label={m.inspector.location}>
        <span class="inspector-value muted" title={doc.filePath ?? ""}
          >{doc.filePath ?? m.common.notOnDisk}</span
        >
      </PropertyField>
      <PropertyField label={m.inspector.identifier}>
        <code class="inspector-code">{doc.id.slice(0, 8)}</code>
      </PropertyField>
    </InspectorSection>

    <DocumentStyleEditor {doc} />

    {#if currentChapter}
      <InspectorSection title={m.inspector.thisChapter} bind:open={openChapter}>
        <PropertyField label={m.inspector.chapterTitle}>
          <span class="inspector-value" title={currentChapter.title || m.inspector.noChapterTitle}
            >{currentChapter.title || m.inspector.noChapterTitle}</span
          >
        </PropertyField>
        <PropertyField label={m.inspector.identifier}>
          <code class="inspector-code">{currentChapter.id.slice(0, 8)}</code>
        </PropertyField>
        <!-- Apéndice (ADR-0024): el capítulo se nombra con letra. -->
        <div class="inspector-checks">
          <Checkbox
            label={m.chapter.appendix}
            bind:checked={
              () => currentChapter?.appendix ?? false,
              (v) => {
                const editor = activeEditorState.editor;
                if (editor && currentChapter)
                  setChapterAppendix(editor.view, currentChapter.pos, v);
              }
            }
          />
        </div>
        <p class="inspector-hint">
          {chapterCaption(currentChapter)}. {m.chapter.appendixHint}
        </p>
      </InspectorSection>
    {/if}

    {#if currentPage}
      {@const page = currentPage}
      {@const fmtPage = resolveFormat(doc, page.attrs)}
      {@const pageSheet = sheetSizeMm(fmtPage.pageSize, fmtPage.orientation)}
      <InspectorSection title={m.inspector.thisPage} bind:open={openThisPage}>
        <PropertyField label={m.inspector.pageSize} for="inspector-this-page-size">
          <Select
            id="inspector-this-page-size"
            compact
            options={withInherit(pageSizeOptions, PAGE_SIZES[doc.pageSize].label)}
            value={page.attrs.pageSize ?? ""}
            onchange={(e: Event) =>
              setPageOverride("pageSize", (e.target as HTMLSelectElement).value)}
          />
        </PropertyField>
        <PropertyField label={m.inspector.margins} for="inspector-this-page-margins">
          <Select
            id="inspector-this-page-margins"
            compact
            options={withInherit(marginsOptions, MARGIN_PRESETS[doc.margins].label)}
            value={page.attrs.margins ?? ""}
            onchange={(e: Event) =>
              setPageOverride("margins", (e.target as HTMLSelectElement).value)}
          />
        </PropertyField>
        <PropertyField label={m.inspector.orientation} for="inspector-this-page-orientation">
          <Select
            id="inspector-this-page-orientation"
            compact
            options={withInherit(orientationOptions, ORIENTATIONS[doc.orientation].label)}
            value={page.attrs.orientation ?? ""}
            onchange={(e: Event) =>
              setPageOverride("orientation", (e.target as HTMLSelectElement).value)}
          />
        </PropertyField>
        <PropertyField label={m.inspector.width}>
          <NumericInput
            value={fmt(pageSheet.widthMm)}
            unit="mm"
            readonly
            compact
            ariaLabel={m.inspector.width}
          />
        </PropertyField>
        <PropertyField label={m.inspector.height}>
          <NumericInput
            value={fmt(pageSheet.heightMm)}
            unit="mm"
            readonly
            compact
            ariaLabel={m.inspector.height}
          />
        </PropertyField>
        <p class="inspector-hint">{m.inspector.thisPageNote}</p>
      </InspectorSection>
    {/if}

    <InspectorSection title={m.inspector.page} bind:open={openPage}>
      <PropertyField label={m.inspector.pageSize} for="inspector-page-size">
        <Select
          id="inspector-page-size"
          compact
          options={pageSizeOptions}
          value={doc.pageSize}
          onchange={(e: Event) => {
            const v = (e.target as HTMLSelectElement).value;
            if (isPageSize(v) && v !== doc.pageSize) {
              doc.pageSize = v;
              workspace.markChanged(doc);
            }
          }}
        />
      </PropertyField>
      <PropertyField label={m.inspector.margins} for="inspector-margins">
        <Select
          id="inspector-margins"
          compact
          options={marginsOptions}
          value={doc.margins}
          onchange={(e: Event) => {
            const v = (e.target as HTMLSelectElement).value;
            if (isMarginsPreset(v) && v !== doc.margins) {
              doc.margins = v;
              workspace.markChanged(doc);
            }
          }}
        />
      </PropertyField>
      <PropertyField label={m.inspector.orientation} for="inspector-orientation">
        <Select
          id="inspector-orientation"
          compact
          options={orientationOptions}
          value={doc.orientation}
          onchange={(e: Event) => {
            const v = (e.target as HTMLSelectElement).value;
            if (isOrientation(v) && v !== doc.orientation) {
              doc.orientation = v;
              workspace.markChanged(doc);
            }
          }}
        />
      </PropertyField>
      <!-- Derivados del formato: solo lectura, sin caja de edición. -->
      <PropertyField label={m.inspector.width}>
        <NumericInput
          value={fmt(size.widthMm)}
          unit="mm"
          readonly
          compact
          ariaLabel={m.inspector.width}
        />
      </PropertyField>
      <PropertyField label={m.inspector.height}>
        <NumericInput
          value={fmt(size.heightMm)}
          unit="mm"
          readonly
          compact
          ariaLabel={m.inspector.height}
        />
      </PropertyField>
      <PropertyField label={m.inspector.textWidth}>
        <NumericInput
          value={fmt(size.widthMm - 2 * margin - gutterMm(doc.headerFooter))}
          unit="mm"
          readonly
          compact
          ariaLabel={m.inspector.textWidth}
        />
      </PropertyField>
      <PropertyField label={m.watermark.field} for="inspector-watermark">
        <TextInput
          id="inspector-watermark"
          compact
          bind:value={() => doc.watermark, (v) => setWatermark(doc, v)}
        />
      </PropertyField>
      <p class="inspector-hint">{m.watermark.fieldHint}</p>
      <PropertyField label={m.ribbon.menus.lineNumbers} for="inspector-line-numbers">
        <Select
          id="inspector-line-numbers"
          compact
          options={lineNumberOptions}
          value={doc.lineNumbers}
          onchange={(e: Event) => setLineNumbers(doc, (e.target as HTMLSelectElement).value)}
        />
      </PropertyField>
    </InspectorSection>

    <InspectorSection title={m.inspector.headerFooter} bind:open={openHeaderFooter}>
      {#each BANDS as b (b.band)}
        <p class="inspector-subhead">{b.label}</p>
        {#each SLOTS as s (s.slot)}
          {@const id = `inspector-${b.band}-${s.slot}`}
          <PropertyField label={s.label} for={id}>
            <TextInput
              {id}
              compact
              ariaLabel={m.inspector.cellName(b.label, s.label)}
              bind:value={
                () => doc.headerFooter[b.band][s.slot], (v) => setCell(doc, b.band, s.slot, v)
              }
            />
          </PropertyField>
        {/each}
      {/each}
      <div class="inspector-check">
        <Checkbox
          label={m.inspector.differentFirstPage}
          bind:checked={
            () => doc.headerFooter.differentFirstPage, (v) => setDifferentFirstPage(doc, v)
          }
        />
      </div>
      <!-- ADR-0022: solo con capítulos (sin ellos no hay principio). -->
      <div class="inspector-check">
        <Checkbox
          label={m.page.frontMatterRoman}
          disabled={!hasChapters}
          bind:checked={() => doc.headerFooter.frontMatterRoman, (v) => setFrontMatterRoman(doc, v)}
        />
      </div>
      {#if !hasChapters}
        <p class="inspector-hint">{m.page.frontMatterNeedsChapters}</p>
      {/if}
      <!-- Primer número (ADR-0043). -->
      <PropertyField label={m.page.pageStart} for="inspector-page-start">
        <NumericInput
          id="inspector-page-start"
          compact
          min={1}
          max={MAX_PAGE_START}
          ariaLabel={m.page.pageStart}
          bind:value={() => doc.headerFooter.pageStart, (v) => setPageStart(doc, v)}
        />
      </PropertyField>
      <p class="inspector-hint">{m.page.pageStartHint}</p>
      <!-- Libro impreso a doble cara (ADR-0039). -->
      <p class="inspector-subhead">{m.inspector.printing}</p>
      {@const hf = doc.headerFooter}
      <div class="inspector-check">
        <Checkbox
          label={m.page.twoSided}
          bind:checked={() => hf.twoSided, (v) => toggle("layout.twoSided", v, hf.twoSided)}
        />
      </div>
      <PropertyField label={m.page.gutter} for="inspector-gutter">
        <Select
          id="inspector-gutter"
          compact
          disabled={!hf.twoSided}
          options={gutterOptions}
          value={hf.gutter}
          onchange={(e: Event) =>
            commandRegistry
              .get(`layout.gutter.${(e.target as HTMLSelectElement).value}`)
              ?.execute()}
        />
      </PropertyField>
      <div class="inspector-check">
        <Checkbox
          label={m.page.chaptersOnRight}
          bind:checked={
            () => hf.chaptersOnRight, (v) => toggle("layout.chaptersOnRight", v, hf.chaptersOnRight)
          }
        />
      </div>
      <div class="inspector-check">
        <Checkbox
          label={m.page.differentOddEven}
          bind:checked={
            () => hf.differentOddEven,
            (v) => toggle("insert.header.differentOddEven", v, hf.differentOddEven)
          }
        />
      </div>
      {#if hf.differentOddEven}
        {#each BANDS as b (b.band)}
          <p class="inspector-subhead">{m.inspector.evenBand(b.label)}</p>
          {#each SLOTS as s (s.slot)}
            {@const id = `inspector-even-${b.band}-${s.slot}`}
            <PropertyField label={s.label} for={id}>
              <TextInput
                {id}
                compact
                ariaLabel={m.inspector.cellName(m.inspector.evenBand(b.label), s.label)}
                bind:value={
                  () => hf.even[b.band][s.slot], (v) => setEvenCell(doc, b.band, s.slot, v)
                }
              />
            </PropertyField>
          {/each}
        {/each}
      {/if}
      <p class="inspector-hint">
        {m.inspector.fieldsHintBefore} <code>{m.inspector.fieldNames.page}</code>,
        <code>{m.inspector.fieldNames.pages}</code>,
        <code>{m.inspector.fieldNames.title}</code>
        {m.inspector.and}
        <code>{m.inspector.fieldNames.chapter}</code>
        {m.inspector.fieldsHintAfter}
      </p>
    </InspectorSection>
  {:else}
    <p class="inspector-empty">{m.inspector.noActive}</p>
  {/if}
</aside>

{#snippet wrapField(id: string)}
  <PropertyField label={m.figureWrap.label} for={id}>
    <Select
      {id}
      compact
      options={wrapOptions}
      value={figureWrap}
      onchange={(e: Event) =>
        commandRegistry.get(`figure.wrap.${(e.target as HTMLSelectElement).value}`)?.execute()}
    />
  </PropertyField>
{/snippet}

<style>
  .inspector {
    height: 100%;
    background: var(--surface-panel);
    border-left: 1px solid var(--border-default);
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
  }
  .inspector-header {
    display: flex;
    align-items: center;
    height: 30px;
    padding: 0 var(--space-3);
    font-size: var(--font-size-lg);
    font-weight: var(--font-weight-semibold);
    border-bottom: 1px solid var(--border-subtle);
    flex-shrink: 0;
  }
  .inspector-subhead {
    margin: var(--space-2) 0 var(--space-1);
    font-size: var(--font-size-sm);
    font-weight: var(--font-weight-semibold);
    color: var(--text-primary);
  }
  .inspector-check {
    margin: var(--space-3) 0 var(--space-2);
    font-size: var(--font-size-sm);
  }
  .calc-error {
    color: var(--sci-invalid-text);
  }
  .inspector-checks {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    padding: var(--space-1) 0 var(--space-2);
  }
  .comment-replies {
    list-style: none;
    margin: 0;
    padding: 0 0 0 var(--space-3);
    border-left: 2px solid var(--comment-mark-border);
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  .comment-reply {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }
  .comment-reply .inspector-textarea {
    width: 100%;
  }
  .inspector-textarea {
    width: 100%;
    box-sizing: border-box;
    resize: vertical;
    min-height: 5em;
    padding: var(--space-1) var(--space-2);
    font: inherit;
    font-size: var(--font-size-sm);
    color: var(--text-primary);
    background: var(--surface-panel-raised);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-sm);
  }
  .inspector-textarea:hover {
    border-color: var(--border-strong);
  }
  .inspector-stacked {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    padding: var(--space-1) 0;
  }
  .inspector-stacked-label {
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
  }
  .inspector-actions {
    display: flex;
    padding: var(--space-1) 0;
  }
  .formula-result {
    font-variant-numeric: tabular-nums;
  }
  .formula-result.formula-error {
    color: var(--error-text);
  }
  .inspector-hint {
    margin: var(--space-2) 0 0;
    font-size: var(--font-size-xs);
    line-height: var(--line-height-normal);
    color: var(--text-secondary);
  }
  .inspector-hint code {
    font-family: var(--font-family-mono);
  }
  .inspector-value {
    font-size: var(--font-size-sm);
    color: var(--text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .inspector-value.muted {
    color: var(--text-secondary);
  }
  .inspector-value.dirty {
    color: var(--warning-text);
  }
  .inspector-code {
    font-family: var(--font-family-mono);
    font-size: var(--font-size-xs);
    color: var(--text-secondary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .inspector-empty {
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
    margin: 0;
    padding: var(--space-3);
  }
</style>
