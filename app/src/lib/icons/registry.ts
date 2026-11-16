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
import type { Component } from "svelte";
import type { IconComponentProps } from "phosphor-svelte";

import ArrowClockwiseIcon from "phosphor-svelte/lib/ArrowClockwiseIcon";
import ArrowCounterClockwiseIcon from "phosphor-svelte/lib/ArrowCounterClockwiseIcon";
import CalculatorIcon from "phosphor-svelte/lib/CalculatorIcon";
import CaretDownIcon from "phosphor-svelte/lib/CaretDownIcon";
import CaretRightIcon from "phosphor-svelte/lib/CaretRightIcon";
import CaretUpIcon from "phosphor-svelte/lib/CaretUpIcon";
import CheckIcon from "phosphor-svelte/lib/CheckIcon";
import CircleHalfIcon from "phosphor-svelte/lib/CircleHalfIcon";
import ClipboardIcon from "phosphor-svelte/lib/ClipboardIcon";
import CopyIcon from "phosphor-svelte/lib/CopyIcon";
import FilePlusIcon from "phosphor-svelte/lib/FilePlusIcon";
import FloppyDiskBackIcon from "phosphor-svelte/lib/FloppyDiskBackIcon";
import FloppyDiskIcon from "phosphor-svelte/lib/FloppyDiskIcon";
import FolderOpenIcon from "phosphor-svelte/lib/FolderOpenIcon";
import FunctionIcon from "phosphor-svelte/lib/FunctionIcon";
import ListBulletsIcon from "phosphor-svelte/lib/ListBulletsIcon";
import ListNumbersIcon from "phosphor-svelte/lib/ListNumbersIcon";
import MagnifyingGlassIcon from "phosphor-svelte/lib/MagnifyingGlassIcon";
import ParagraphIcon from "phosphor-svelte/lib/ParagraphIcon";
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

export type IconComponent = Component<IconComponentProps>;

export const iconRegistry = {
  // Documento / archivo
  newDocument: FilePlusIcon,
  openDocument: FolderOpenIcon,
  save: FloppyDiskIcon,
  saveAs: FloppyDiskBackIcon,
  close: XIcon,
  delete: TrashIcon,
  // Edición
  undo: ArrowCounterClockwiseIcon,
  redo: ArrowClockwiseIcon,
  copy: CopyIcon,
  paste: ClipboardIcon,
  // Fuente / párrafo
  bold: TextBIcon,
  italic: TextItalicIcon,
  underline: TextUnderlineIcon,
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
  calculation: CalculatorIcon,
  mergeCells: SquaresFourIcon,
  splitCell: SquareSplitHorizontalIcon,
  // Vista / shell
  toggleNavigationPane: SidebarSimpleIcon,
  toggleInspector: SidebarSimpleIcon,
  toggleTheme: CircleHalfIcon,
  search: MagnifyingGlassIcon,
  // Controles
  chevronDown: CaretDownIcon,
  chevronUp: CaretUpIcon,
  chevronRight: CaretRightIcon,
  check: CheckIcon,
  alert: WarningCircleIcon,
} satisfies Record<string, IconComponent>;

export type IconName = keyof typeof iconRegistry;

/** Iconos que representan un panel del lado derecho: se reflejan
    horizontalmente para que el dibujo apunte al lado correcto. */
export const mirroredIcons: ReadonlySet<IconName> = new Set<IconName>(["toggleInspector"]);
