import type { Command } from "../commands/commandTypes";
import type { IconName } from "../icons";
import type { RibbonGroupDef, RibbonGalleryCommand } from "../ribbon/ribbonTypes";
import { toRibbonCommand, toRibbonGallery, toRibbonMenu } from "./commandAdapters";
import { GREEK_LETTERS, MATH_STRUCTURES, OPERATORS } from "./mathTemplates";
import { PAGE_NUMBER_PRESETS } from "./headerFooter";

/**
 * Configuración DECLARATIVA de la cinta de producción (R01, ver
 * docs/RIBBON_SPEC.md §Esquema): qué pestañas, grupos y comandos hay y
 * cómo se presentan. No contiene lógica: cada elemento nombra un comando
 * del registro (`appCommands.ts`), que es el único que sabe ejecutarlo. Las
 * pestañas futuras (Dibujar, Ingeniería, Datos…) están en la
 * especificación, no aquí: aquí solo va lo que funciona.
 */

type ItemSpec =
  | { command: string; size?: "large" | "small" }
  | {
      menu: string;
      label: string;
      icon: IconName;
      size?: "large" | "small";
      preview?: string;
      commands: string[];
    }
  | {
      gallery: string;
      label: string;
      icon: IconName;
      layout: RibbonGalleryCommand["layout"];
      description?: string;
      items: { command: string; preview: string }[];
    };

type GroupSpec = { id: string; label: string; priority: number; items: ItemSpec[] };

export type TabSpec = {
  id: string;
  label: string;
  keytip: string;
  /** Pestaña contextual: su rótulo ("Herramientas de tabla"). Cuándo se
      muestra lo decide AppShell (`contextualTabs`). */
  contextLabel?: string;
  groups: GroupSpec[];
};

const mathGallery = (groupId: string): ItemSpec => {
  const g = MATH_STRUCTURES.find((x) => x.id === groupId)!;
  return {
    gallery: `math.gallery.${g.id}`,
    label: g.label,
    icon: "equationInline",
    layout: "tile",
    items: g.templates.map((t) => ({
      command: `math.insert.${t.id}`,
      preview: `math:${t.preview}`,
    })),
  };
};

const symbolMenus: ItemSpec[] = [
  {
    menu: "math.menu.greek",
    label: "Letras griegas",
    icon: "equationInline",
    preview: "math:greek",
    commands: GREEK_LETTERS.map((s) => `math.symbol.${s.id}`),
  },
  {
    menu: "math.menu.operators",
    label: "Operadores",
    icon: "equationInline",
    preview: "math:ops",
    commands: OPERATORS.map((s) => `math.symbol.${s.id}`),
  },
];

/** Galerías de notación compartidas por Matemáticas y la contextual. */
const notationGroups: GroupSpec[] = [
  { id: "structures", label: "Estructuras", priority: 9, items: [mathGallery("structures")] },
  { id: "calculus", label: "Cálculo infinitesimal", priority: 8, items: [mathGallery("calculus")] },
  { id: "algebra", label: "Álgebra lineal", priority: 7, items: [mathGallery("algebra")] },
  { id: "symbols", label: "Símbolos", priority: 6, items: symbolMenus },
];

export const RIBBON_TABS: TabSpec[] = [
  {
    id: "home",
    label: "Inicio",
    keytip: "I",
    groups: [
      {
        id: "undo",
        label: "Deshacer",
        priority: 9,
        items: [{ command: "edit.undo" }, { command: "edit.redo" }],
      },
      {
        id: "font",
        label: "Fuente",
        priority: 10,
        items: [
          { command: "format.bold" },
          { command: "format.italic" },
          { command: "format.underline" },
          { command: "format.strike" },
          { command: "format.clearFormatting" },
        ],
      },
      {
        id: "paragraph",
        label: "Párrafo",
        priority: 8,
        items: [{ command: "format.bulletList" }, { command: "format.orderedList" }],
      },
      {
        id: "styles",
        label: "Estilos",
        priority: 7,
        items: [
          {
            gallery: "home.styles",
            label: "Estilos",
            icon: "paragraph",
            layout: "slip",
            items: [
              { command: "format.paragraph", preview: "style:paragraph" },
              { command: "format.heading1", preview: "style:heading1" },
              { command: "format.heading2", preview: "style:heading2" },
              { command: "format.heading3", preview: "style:heading3" },
              { command: "format.blockquote", preview: "style:blockquote" },
            ],
          },
        ],
      },
      {
        id: "editing",
        label: "Edición",
        priority: 5,
        items: [{ command: "edit.selectAll", size: "large" }],
      },
    ],
  },
  {
    id: "insert",
    label: "Insertar",
    keytip: "N",
    groups: [
      {
        id: "pages",
        label: "Páginas",
        priority: 7,
        items: [{ command: "insert.pageBreak", size: "large" }],
      },
      {
        id: "tables",
        label: "Tablas",
        priority: 9,
        items: [{ command: "insert.table", size: "large" }],
      },
      {
        id: "text",
        label: "Texto",
        priority: 6,
        items: [{ command: "insert.horizontalRule", size: "large" }],
      },
      {
        id: "science",
        label: "Contenido científico",
        priority: 10,
        items: [
          { command: "insert.equation", size: "large" },
          { command: "insert.equationBlock", size: "large" },
          { command: "insert.calculation", size: "large" },
        ],
      },
      {
        id: "header-footer",
        label: "Encabezado y pie",
        priority: 5,
        items: [
          { command: "insert.header", size: "large" },
          { command: "insert.footer", size: "large" },
          {
            menu: "insert.pageNumber",
            label: "Número de página",
            icon: "pageNumber",
            size: "large",
            commands: [
              ...PAGE_NUMBER_PRESETS.map((p) => `insert.pageNumber.${p.id}`),
              "insert.pageNumber.remove",
            ],
          },
        ],
      },
    ],
  },
  {
    id: "layout",
    label: "Disposición",
    keytip: "D",
    groups: [
      {
        id: "page-setup",
        label: "Configurar página",
        priority: 10,
        items: [
          {
            menu: "layout.size",
            label: "Tamaño",
            icon: "pageSize",
            size: "large",
            commands: ["layout.pageSize.a4", "layout.pageSize.letter"],
          },
          {
            menu: "layout.margins",
            label: "Márgenes",
            icon: "margins",
            size: "large",
            commands: ["layout.margins.narrow", "layout.margins.normal", "layout.margins.wide"],
          },
        ],
      },
      {
        id: "breaks",
        label: "Saltos",
        priority: 8,
        items: [{ command: "insert.pageBreak", size: "large" }],
      },
    ],
  },
  {
    id: "math",
    label: "Matemáticas",
    keytip: "M",
    groups: [
      {
        id: "equation",
        label: "Ecuación",
        priority: 10,
        items: [
          { command: "insert.equation", size: "large" },
          { command: "insert.equationBlock", size: "large" },
        ],
      },
      ...notationGroups,
      {
        // Matemática de cómputo, separada de la de presentación.
        id: "compute",
        label: "Cómputo",
        priority: 5,
        items: [{ command: "insert.calculation", size: "large" }],
      },
    ],
  },
  {
    id: "view",
    label: "Vista",
    keytip: "V",
    groups: [
      {
        id: "panels",
        label: "Paneles",
        priority: 10,
        items: [{ command: "view.toggleNavPane" }, { command: "view.toggleInspector" }],
      },
      {
        id: "zoom",
        label: "Zoom",
        priority: 8,
        items: [
          { command: "view.zoomIn" },
          { command: "view.zoomOut" },
          { command: "view.zoomReset" },
          { command: "view.fitWidth", size: "large" },
        ],
      },
      {
        id: "appearance",
        label: "Apariencia",
        priority: 5,
        items: [{ command: "view.toggleTheme" }],
      },
    ],
  },
  {
    id: "table",
    label: "Tabla",
    keytip: "T",
    contextLabel: "Herramientas de tabla",
    groups: [
      {
        id: "table-rows-cols",
        label: "Filas y columnas",
        priority: 10,
        items: [
          { command: "table.addRowBefore" },
          { command: "table.addRowAfter" },
          { command: "table.addColumnBefore" },
          { command: "table.addColumnAfter" },
        ],
      },
      {
        id: "table-merge",
        label: "Combinar",
        priority: 9,
        items: [
          { command: "table.mergeCells", size: "large" },
          { command: "table.splitCell", size: "large" },
        ],
      },
      {
        id: "table-delete",
        label: "Eliminar",
        priority: 8,
        items: [
          {
            menu: "table.delete",
            label: "Eliminar",
            icon: "delete",
            size: "large",
            commands: ["table.deleteRow", "table.deleteColumn", "table.deleteTable"],
          },
        ],
      },
    ],
  },
  {
    id: "equation",
    label: "Ecuación",
    keytip: "E",
    contextLabel: "Herramientas de ecuación",
    groups: [
      {
        id: "display",
        label: "Presentación",
        priority: 10,
        items: [
          { command: "math.display.inline", size: "large" },
          { command: "math.display.block", size: "large" },
        ],
      },
      ...notationGroups,
    ],
  },
];

/** Construye los grupos de una pestaña a partir del registro. Un comando
    que no existe en el registro es un error de configuración: falla en
    desarrollo en vez de dejar un botón muerto. */
export function buildRibbonGroups(
  tab: TabSpec,
  get: (id: string) => Command | undefined,
): RibbonGroupDef[] {
  const need = (id: string): Command => {
    const c = get(id);
    if (!c) throw new Error(`Cinta: el comando "${id}" no está registrado`);
    return c;
  };
  return tab.groups.map((g) => ({
    id: g.id,
    label: g.label,
    priority: g.priority,
    commands: g.items.map((item) => {
      if ("command" in item) return toRibbonCommand(need(item.command), { size: item.size });
      if ("menu" in item)
        return toRibbonMenu(
          {
            id: item.menu,
            label: item.label,
            icon: item.icon,
            size: item.size,
            preview: item.preview,
          },
          item.commands.map(need),
        );
      return toRibbonGallery(
        {
          id: item.gallery,
          label: item.label,
          icon: item.icon,
          layout: item.layout,
          description: item.description,
        },
        item.items.map((i) => ({ command: need(i.command), preview: i.preview })),
      );
    }),
  }));
}
