/*
 * Registro central de iconos de INTERFAZ (sistema A — ver
 * docs/DESIGN_SYSTEM.md §Iconografía). Único lugar de la app que importa
 * una librería de iconos: el resto usa nombres semánticos (`IconName`) y
 * el componente `Icon.svelte`. Cambiar de familia de iconos = cambiar este
 * archivo.
 *
 * Familia: Phosphor (`phosphor-svelte` 3.x, MIT). Import por archivo
 * (`phosphor-svelte/lib/XIcon`), la forma recomendada por el paquete —
 * solo los iconos listados aquí entran al bundle.
 *
 * Estos iconos representan ACCIONES de la aplicación. Nunca se usan como
 * símbolos científicos dentro de diagramas (eso es el sistema B, con su
 * propia geometría, puertos y convenciones IEC/ANSI).
 */
import EyeIcon from "phosphor-svelte/lib/EyeIcon";
import GitDiffIcon from "phosphor-svelte/lib/GitDiffIcon";
import LightbulbIcon from "phosphor-svelte/lib/LightbulbIcon";
import BookOpenUserIcon from "phosphor-svelte/lib/BookOpenUserIcon";
import NotepadIcon from "phosphor-svelte/lib/NotepadIcon";
import FileHtmlIcon from "phosphor-svelte/lib/FileHtmlIcon";
import EyeSlashIcon from "phosphor-svelte/lib/EyeSlashIcon";
import SwatchesIcon from "phosphor-svelte/lib/SwatchesIcon";
import PaintBrushIcon from "phosphor-svelte/lib/PaintBrushIcon";
import StampIcon from "phosphor-svelte/lib/StampIcon";
import PaintBrushBroadIcon from "phosphor-svelte/lib/PaintBrushBroadIcon";
import BookmarksSimpleIcon from "phosphor-svelte/lib/BookmarksSimpleIcon";
import PaletteIcon from "phosphor-svelte/lib/PaletteIcon";
import LockSimpleIcon from "phosphor-svelte/lib/LockSimpleIcon";
import StackSimpleIcon from "phosphor-svelte/lib/StackSimpleIcon";
import PlusSquareIcon from "phosphor-svelte/lib/PlusSquareIcon";
import ArrowFatLinesRightIcon from "phosphor-svelte/lib/ArrowFatLinesRightIcon";
import PencilSimpleLineIcon from "phosphor-svelte/lib/PencilSimpleLineIcon";
import CheckCircleIcon from "phosphor-svelte/lib/CheckCircleIcon";
import XCircleIcon from "phosphor-svelte/lib/XCircleIcon";
import XSquareIcon from "phosphor-svelte/lib/XSquareIcon";
import type { Component } from "svelte";
import type { IconComponentProps } from "phosphor-svelte";

import ArrowClockwiseIcon from "phosphor-svelte/lib/ArrowClockwiseIcon";
import BookmarkSimpleIcon from "phosphor-svelte/lib/BookmarkSimpleIcon";
import ChalkboardTeacherIcon from "phosphor-svelte/lib/ChalkboardTeacherIcon";
import ExamIcon from "phosphor-svelte/lib/ExamIcon";
import ListDashesIcon from "phosphor-svelte/lib/ListDashesIcon";
import AsteriskIcon from "phosphor-svelte/lib/AsteriskIcon";
import ArticleNyTimesIcon from "phosphor-svelte/lib/ArticleNyTimesIcon";
import ArticleIcon from "phosphor-svelte/lib/ArticleIcon";
import TagIcon from "phosphor-svelte/lib/TagIcon";
import BookIcon from "phosphor-svelte/lib/BookIcon";
import BookBookmarkIcon from "phosphor-svelte/lib/BookBookmarkIcon";
import CheckSquareIcon from "phosphor-svelte/lib/CheckSquareIcon";
import TextAUnderlineIcon from "phosphor-svelte/lib/TextAUnderlineIcon";
import SealCheckIcon from "phosphor-svelte/lib/SealCheckIcon";
import TextAaIcon from "phosphor-svelte/lib/TextAaIcon";
import ChatCircleTextIcon from "phosphor-svelte/lib/ChatCircleTextIcon";
import FileDocIcon from "phosphor-svelte/lib/FileDocIcon";
import FileCodeIcon from "phosphor-svelte/lib/FileCodeIcon";
import CodeBlockIcon from "phosphor-svelte/lib/CodeBlockIcon";
import FileArrowUpIcon from "phosphor-svelte/lib/FileArrowUpIcon";
import ChatCircleSlashIcon from "phosphor-svelte/lib/ChatCircleSlashIcon";
import ChatsCircleIcon from "phosphor-svelte/lib/ChatsCircleIcon";
import SwapIcon from "phosphor-svelte/lib/SwapIcon";
import ArrowUpIcon from "phosphor-svelte/lib/ArrowUpIcon";
import ArrowDownIcon from "phosphor-svelte/lib/ArrowDownIcon";
import StackIcon from "phosphor-svelte/lib/StackIcon";
import ArrowLineRightIcon from "phosphor-svelte/lib/ArrowLineRightIcon";
import ListChecksIcon from "phosphor-svelte/lib/ListChecksIcon";
import BookOpenTextIcon from "phosphor-svelte/lib/BookOpenTextIcon";
import BooksIcon from "phosphor-svelte/lib/BooksIcon";
import TextColumnsIcon from "phosphor-svelte/lib/TextColumnsIcon";
import ShapesIcon from "phosphor-svelte/lib/ShapesIcon";
import StackPlusIcon from "phosphor-svelte/lib/StackPlusIcon";
import FolderStarIcon from "phosphor-svelte/lib/FolderStarIcon";
import PaintBucketIcon from "phosphor-svelte/lib/PaintBucketIcon";
import ArrowsLeftRightIcon from "phosphor-svelte/lib/ArrowsLeftRightIcon";
import FlipHorizontalIcon from "phosphor-svelte/lib/FlipHorizontalIcon";
import TextAlignJustifyIcon from "phosphor-svelte/lib/TextAlignJustifyIcon";
import ArrowCounterClockwiseIcon from "phosphor-svelte/lib/ArrowCounterClockwiseIcon";
import CalculatorIcon from "phosphor-svelte/lib/CalculatorIcon";
import CaretDownIcon from "phosphor-svelte/lib/CaretDownIcon";
import CaretRightIcon from "phosphor-svelte/lib/CaretRightIcon";
import CaretUpIcon from "phosphor-svelte/lib/CaretUpIcon";
import CheckIcon from "phosphor-svelte/lib/CheckIcon";
import CircleHalfIcon from "phosphor-svelte/lib/CircleHalfIcon";
import CircuitryIcon from "phosphor-svelte/lib/CircuitryIcon";
import ScalesIcon from "phosphor-svelte/lib/ScalesIcon";
import MagnifyingGlassPlusIcon from "phosphor-svelte/lib/MagnifyingGlassPlusIcon";
import MagnifyingGlassMinusIcon from "phosphor-svelte/lib/MagnifyingGlassMinusIcon";
import ArrowsOutLineHorizontalIcon from "phosphor-svelte/lib/ArrowsOutLineHorizontalIcon";
import FileIcon from "phosphor-svelte/lib/FileIcon";
import ImageIcon from "phosphor-svelte/lib/ImageIcon";
import LinkIcon from "phosphor-svelte/lib/LinkIcon";
import HexagonIcon from "phosphor-svelte/lib/HexagonIcon";
import FilesIcon from "phosphor-svelte/lib/FilesIcon";
import DeviceRotateIcon from "phosphor-svelte/lib/DeviceRotateIcon";
import ArrowLineDownIcon from "phosphor-svelte/lib/ArrowLineDownIcon";
import RowsPlusTopIcon from "phosphor-svelte/lib/RowsPlusTopIcon";
import RowsPlusBottomIcon from "phosphor-svelte/lib/RowsPlusBottomIcon";
import ColumnsPlusLeftIcon from "phosphor-svelte/lib/ColumnsPlusLeftIcon";
import ColumnsPlusRightIcon from "phosphor-svelte/lib/ColumnsPlusRightIcon";
import ClipboardIcon from "phosphor-svelte/lib/ClipboardIcon";
import CopyIcon from "phosphor-svelte/lib/CopyIcon";
import CornersInIcon from "phosphor-svelte/lib/CornersInIcon";
import LinkBreakIcon from "phosphor-svelte/lib/LinkBreakIcon";
import FilePngIcon from "phosphor-svelte/lib/FilePngIcon";
import FileSvgIcon from "phosphor-svelte/lib/FileSvgIcon";
import ExportIcon from "phosphor-svelte/lib/ExportIcon";
import SelectionForegroundIcon from "phosphor-svelte/lib/SelectionForegroundIcon";
import ArrowLineUpIcon from "phosphor-svelte/lib/ArrowLineUpIcon";
import SelectionBackgroundIcon from "phosphor-svelte/lib/SelectionBackgroundIcon";
import BoundingBoxIcon from "phosphor-svelte/lib/BoundingBoxIcon";
import SelectionSlashIcon from "phosphor-svelte/lib/SelectionSlashIcon";
import AlignLeftIcon from "phosphor-svelte/lib/AlignLeftIcon";
import AlignRightIcon from "phosphor-svelte/lib/AlignRightIcon";
import AlignTopIcon from "phosphor-svelte/lib/AlignTopIcon";
import AlignBottomIcon from "phosphor-svelte/lib/AlignBottomIcon";
import AlignCenterHorizontalIcon from "phosphor-svelte/lib/AlignCenterHorizontalIcon";
import AlignCenterVerticalIcon from "phosphor-svelte/lib/AlignCenterVerticalIcon";
import ArrowsOutLineVerticalIcon from "phosphor-svelte/lib/ArrowsOutLineVerticalIcon";
import CopySimpleIcon from "phosphor-svelte/lib/CopySimpleIcon";
import FilePlusIcon from "phosphor-svelte/lib/FilePlusIcon";
import FloppyDiskBackIcon from "phosphor-svelte/lib/FloppyDiskBackIcon";
import FloppyDiskIcon from "phosphor-svelte/lib/FloppyDiskIcon";
import FolderOpenIcon from "phosphor-svelte/lib/FolderOpenIcon";
import FoldersIcon from "phosphor-svelte/lib/FoldersIcon";
import FunctionIcon from "phosphor-svelte/lib/FunctionIcon";
import ListBulletsIcon from "phosphor-svelte/lib/ListBulletsIcon";
import ListNumbersIcon from "phosphor-svelte/lib/ListNumbersIcon";
import ArrowElbowDownRightIcon from "phosphor-svelte/lib/ArrowElbowDownRightIcon";
import TextAlignRightIcon from "phosphor-svelte/lib/TextAlignRightIcon";
import SortAscendingIcon from "phosphor-svelte/lib/SortAscendingIcon";
import TextboxIcon from "phosphor-svelte/lib/TextboxIcon";
import PiIcon from "phosphor-svelte/lib/PiIcon";
import MagicWandIcon from "phosphor-svelte/lib/MagicWandIcon";
import SortDescendingIcon from "phosphor-svelte/lib/SortDescendingIcon";
import TreeViewIcon from "phosphor-svelte/lib/TreeViewIcon";
import RowsIcon from "phosphor-svelte/lib/RowsIcon";
import EqualsIcon from "phosphor-svelte/lib/EqualsIcon";
import LinkSimpleIcon from "phosphor-svelte/lib/LinkSimpleIcon";
import MagnifyingGlassIcon from "phosphor-svelte/lib/MagnifyingGlassIcon";
import ParagraphIcon from "phosphor-svelte/lib/ParagraphIcon";
import ScissorsIcon from "phosphor-svelte/lib/ScissorsIcon";
import PolygonIcon from "phosphor-svelte/lib/PolygonIcon";
import QuotesIcon from "phosphor-svelte/lib/QuotesIcon";
import SidebarSimpleIcon from "phosphor-svelte/lib/SidebarSimpleIcon";
import SigmaIcon from "phosphor-svelte/lib/SigmaIcon";
import SquareSplitHorizontalIcon from "phosphor-svelte/lib/SquareSplitHorizontalIcon";
import SquaresFourIcon from "phosphor-svelte/lib/SquaresFourIcon";
import TableIcon from "phosphor-svelte/lib/TableIcon";
import TextBIcon from "phosphor-svelte/lib/TextBIcon";
import TextHOneIcon from "phosphor-svelte/lib/TextHOneIcon";
import TextHThreeIcon from "phosphor-svelte/lib/TextHThreeIcon";
import TextHTwoIcon from "phosphor-svelte/lib/TextHTwoIcon";
import TextItalicIcon from "phosphor-svelte/lib/TextItalicIcon";
import TextUnderlineIcon from "phosphor-svelte/lib/TextUnderlineIcon";
import TrashIcon from "phosphor-svelte/lib/TrashIcon";
import WarningCircleIcon from "phosphor-svelte/lib/WarningCircleIcon";
import XIcon from "phosphor-svelte/lib/XIcon";
import ArrowLeftIcon from "phosphor-svelte/lib/ArrowLeftIcon";
import ClockCounterClockwiseIcon from "phosphor-svelte/lib/ClockCounterClockwiseIcon";
import LifebuoyIcon from "phosphor-svelte/lib/LifebuoyIcon";
import GearSixIcon from "phosphor-svelte/lib/GearSixIcon";
import InfoIcon from "phosphor-svelte/lib/InfoIcon";
import WarningIcon from "phosphor-svelte/lib/WarningIcon";
import TargetIcon from "phosphor-svelte/lib/TargetIcon";
import HouseIcon from "phosphor-svelte/lib/HouseIcon";
import PushPinIcon from "phosphor-svelte/lib/PushPinIcon";
import PushPinSlashIcon from "phosphor-svelte/lib/PushPinSlashIcon";
import FileTextIcon from "phosphor-svelte/lib/FileTextIcon";
import ListIcon from "phosphor-svelte/lib/ListIcon";
import NotebookIcon from "phosphor-svelte/lib/NotebookIcon";
import BookOpenIcon from "phosphor-svelte/lib/BookOpenIcon";
import FlaskIcon from "phosphor-svelte/lib/FlaskIcon";
import ClipboardTextIcon from "phosphor-svelte/lib/ClipboardTextIcon";
import TextStrikethroughIcon from "phosphor-svelte/lib/TextStrikethroughIcon";
import TextTSlashIcon from "phosphor-svelte/lib/TextTSlashIcon";
import SelectionAllIcon from "phosphor-svelte/lib/SelectionAllIcon";
import MinusIcon from "phosphor-svelte/lib/MinusIcon";
import FrameCornersIcon from "phosphor-svelte/lib/FrameCornersIcon";
import CropIcon from "phosphor-svelte/lib/CropIcon";
import CornersOutIcon from "phosphor-svelte/lib/CornersOutIcon";
import RulerIcon from "phosphor-svelte/lib/RulerIcon";
import LayoutIcon from "phosphor-svelte/lib/LayoutIcon";
import HashIcon from "phosphor-svelte/lib/HashIcon";
import PrinterIcon from "phosphor-svelte/lib/PrinterIcon";
import FilePdfIcon from "phosphor-svelte/lib/FilePdfIcon";
import ChartLineIcon from "phosphor-svelte/lib/ChartLineIcon";
import PlusCircleIcon from "phosphor-svelte/lib/PlusCircleIcon";
import SquareIcon from "phosphor-svelte/lib/SquareIcon";

export type IconComponent = Component<IconComponentProps>;

export const iconRegistry = {
  // Documento / archivo
  newDocument: FilePlusIcon,
  openDocument: FolderOpenIcon,
  save: FloppyDiskIcon,
  saveAs: FloppyDiskBackIcon,
  print: PrinterIcon,
  exportPdf: FilePdfIcon,
  exportDocx: FileDocIcon,
  exportLatex: FileCodeIcon,
  exportHtml: FileHtmlIcon,
  exportEpub: BookOpenTextIcon,
  compare: GitDiffIcon,
  publishCheck: ListChecksIcon,
  problemSolution: LightbulbIcon,
  teacherEdition: BookOpenUserIcon,
  solutionsManual: NotepadIcon,
  codeBlock: CodeBlockIcon,
  quantity: RulerIcon,
  importDocx: FileArrowUpIcon,
  close: XIcon,
  delete: TrashIcon,
  // Edición
  undo: ArrowCounterClockwiseIcon,
  redo: ArrowClockwiseIcon,
  copy: CopyIcon,
  fitCanvas: CornersInIcon,
  unglue: LinkBreakIcon,
  shadeCycle: PaintBucketIcon,
  template: ShapesIcon,
  // Mis figuras (ADR-0034).
  saveFigure: StackPlusIcon,
  manageFigures: FolderStarIcon,
  // Estilos de figura (ADR-0037).
  figureStyles: SwatchesIcon,
  copyStyle: PaintBrushIcon,
  formatPainter: PaintBrushIcon,
  watermark: StampIcon,
  dropCap: TextAaIcon,
  lineNumbers: ListNumbersIcon,
  sectionNumbers: TreeViewIcon,
  tableStyle: RowsIcon,
  equationAligned: EqualsIcon,
  keepNext: LinkSimpleIcon,
  equationNumber: ListNumbersIcon,
  figureGroup: SquaresFourIcon,
  listStyle: ListNumbersIcon,
  decimalAlign: TextAlignRightIcon,
  columnBreak: ArrowElbowDownRightIcon,
  sortAsc: SortAscendingIcon,
  textBox: TextboxIcon,
  symbol: PiIcon,
  autocorrect: MagicWandIcon,
  sortDesc: SortDescendingIcon,
  cellShading: PaintBucketIcon,
  pasteStyle: PaintBrushBroadIcon,
  saveStyle: BookmarksSimpleIcon,
  manageStyles: PaletteIcon,
  // Capas del lienzo (ADR-0035).
  layers: StackSimpleIcon,
  newLayer: PlusSquareIcon,
  toLayer: ArrowFatLinesRightIcon,
  layerHidden: EyeSlashIcon,
  layerLocked: LockSimpleIcon,
  layerUp: ArrowUpIcon,
  moveUp: ArrowUpIcon,
  moveDown: ArrowDownIcon,
  twoPages: BookOpenTextIcon,
  layerDown: ArrowDownIcon,
  crossRef: BookmarkSimpleIcon,
  exampleBox: ChalkboardTeacherIcon,
  problemsBox: ExamIcon,
  definitionBox: TextAaIcon,
  theoremBox: SealCheckIcon,
  // ADR-0042.
  noteBox: InfoIcon,
  warningBox: WarningIcon,
  objectivesBox: TargetIcon,
  summaryBox: ListChecksIcon,
  boxMenu: StackIcon,
  commentAdd: ChatCircleTextIcon,
  commentRemove: ChatCircleSlashIcon,
  commentReply: ChatsCircleIcon,
  synonyms: SwapIcon,
  tableFormula: FunctionIcon,
  commentPrevious: ArrowUpIcon,
  commentNext: ArrowDownIcon,
  trackChanges: PencilSimpleLineIcon,
  changesView: EyeIcon,
  changeAccept: CheckCircleIcon,
  changeReject: XCircleIcon,
  changeAcceptAll: ListChecksIcon,
  changeRejectAll: XSquareIcon,
  changePrevious: ArrowUpIcon,
  changeNext: ArrowDownIcon,
  documentIndex: ListDashesIcon,
  footnote: AsteriskIcon,
  marginNote: ArticleNyTimesIcon,
  chapterNotes: ArticleIcon,
  indexTerm: TagIcon,
  nomenclature: SigmaIcon,
  glossary: BookOpenTextIcon,
  titlePage: BookIcon,
  newAppendix: BookBookmarkIcon,
  problemAnswer: CheckSquareIcon,
  answerList: ListChecksIcon,
  spelling: TextAUnderlineIcon,
  nextSpellingError: ArrowLineRightIcon,
  bibliography: BooksIcon,
  citation: QuotesIcon,
  columns: TextColumnsIcon,
  exportImage: ExportIcon,
  exportSvg: FileSvgIcon,
  exportPng: FilePngIcon,
  bringToFront: SelectionForegroundIcon,
  bringForward: ArrowLineUpIcon,
  sendBackward: ArrowLineDownIcon,
  sendToBack: SelectionBackgroundIcon,
  group: BoundingBoxIcon,
  ungroup: SelectionSlashIcon,
  duplicate: CopySimpleIcon,
  alignLeft: AlignLeftIcon,
  alignCenter: AlignCenterVerticalIcon,
  alignRight: AlignRightIcon,
  alignTop: AlignTopIcon,
  alignMiddle: AlignCenterHorizontalIcon,
  alignBottom: AlignBottomIcon,
  distributeHorizontal: ArrowsOutLineHorizontalIcon,
  distributeVertical: ArrowsOutLineVerticalIcon,
  cut: ScissorsIcon,
  paste: ClipboardIcon,
  // Fuente / párrafo
  bold: TextBIcon,
  italic: TextItalicIcon,
  underline: TextUnderlineIcon,
  strike: TextStrikethroughIcon,
  clearFormatting: TextTSlashIcon,
  selectAll: SelectionAllIcon,
  paragraph: ParagraphIcon,
  heading1: TextHOneIcon,
  heading2: TextHTwoIcon,
  heading3: TextHThreeIcon,
  bulletList: ListBulletsIcon,
  orderedList: ListNumbersIcon,
  blockquote: QuotesIcon,
  // Insertar
  equationInline: SigmaIcon,
  equationBlock: FunctionIcon,
  table: TableIcon,
  image: ImageIcon,
  link: LinkIcon,
  calculation: CalculatorIcon,
  plot: ChartLineIcon,
  diagram: PolygonIcon,
  circuit: CircuitryIcon,
  // Equilibrio: glifo genérico (balanza), no un símbolo de apoyo propio.
  freeBody: ScalesIcon,
  pageBreak: ArrowLineDownIcon,
  newPage: FilesIcon,
  newChapter: BookOpenIcon,
  orientation: DeviceRotateIcon,
  horizontalRule: MinusIcon,
  pageHeader: AlignTopIcon,
  pageFooter: AlignBottomIcon,
  pageNumber: HashIcon,
  pageSize: FrameCornersIcon,
  margins: RulerIcon,
  twoSided: FlipHorizontalIcon,
  hyphenation: TextAlignJustifyIcon,
  // Texto alrededor (ADR-0040): la figura a un lado y el texto al otro.
  wrapLeft: SidebarSimpleIcon,
  wrapRight: SidebarSimpleIcon,
  // Recorte de imagen (ADR-0041).
  crop: CropIcon,
  cropReset: CornersOutIcon,
  rowAbove: RowsPlusTopIcon,
  rowBelow: RowsPlusBottomIcon,
  columnLeft: ColumnsPlusLeftIcon,
  columnRight: ColumnsPlusRightIcon,
  mergeCells: SquaresFourIcon,
  splitCell: SquareSplitHorizontalIcon,
  // Circuito / diagrama (pestañas contextuales): sin glifo propio para un
  // componente de ingeniería específico (prohibido — ver cabecera de este
  // archivo), así que estos cinco botones de "Agregar X" comparten un
  // icono genérico de "agregar"; el texto siempre visible del botón es lo
  // que distingue cada uno, igual criterio que una galería sin icono
  // propio por fila en Fluent 2.
  addComponent: PlusCircleIcon,
  addRect: SquareIcon,
  addLine: MinusIcon,
  connect: LinkIcon,
  drawBonds: HexagonIcon,
  rotate: DeviceRotateIcon,
  flip: FlipHorizontalIcon,
  // Vista / shell
  toggleNavigationPane: SidebarSimpleIcon,
  toggleInspector: SidebarSimpleIcon,
  toggleTheme: CircleHalfIcon,
  zoomIn: MagnifyingGlassPlusIcon,
  zoomOut: MagnifyingGlassMinusIcon,
  zoomReset: FileIcon,
  fitWidth: ArrowsOutLineHorizontalIcon,
  search: MagnifyingGlassIcon,
  findReplace: ArrowsLeftRightIcon,
  ribbonDisplay: LayoutIcon,
  // Controles
  chevronDown: CaretDownIcon,
  chevronUp: CaretUpIcon,
  chevronRight: CaretRightIcon,
  check: CheckIcon,
  alert: WarningCircleIcon,
  // Vista Archivo / inicio (D04)
  arrowLeft: ArrowLeftIcon,
  recent: ClockCounterClockwiseIcon,
  recovery: LifebuoyIcon,
  project: FoldersIcon,
  settings: GearSixIcon,
  about: InfoIcon,
  home: HouseIcon,
  pin: PushPinIcon,
  unpin: PushPinSlashIcon,
  documentInfo: FileTextIcon,
  fileView: ListIcon,
  templateNotebook: NotebookIcon,
  templateLab: FlaskIcon,
  templateReport: ClipboardTextIcon,
} satisfies Record<string, IconComponent>;

export type IconName = keyof typeof iconRegistry;

/** Iconos que representan un panel del lado derecho: se reflejan
    horizontalmente para que el dibujo apunte al lado correcto. */
export const mirroredIcons: ReadonlySet<IconName> = new Set<IconName>([
  "toggleInspector",
  "wrapRight",
]);
