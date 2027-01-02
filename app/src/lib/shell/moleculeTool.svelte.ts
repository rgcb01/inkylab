/**
 * Herramienta de la pestaña Química (ADR-0113), como la paleta de
 * ChemDraw: la que está puesta decide qué hace un clic en el lienzo con
 * el modo Molécula prendido. Una para toda la app: se queda al pasar de
 * un diagrama a otro.
 */

export const ELEMENTS = ["C", "H", "N", "O", "S", "P", "F", "Cl", "Br", "I"] as const;
export type Element = (typeof ELEMENTS)[number];

export const BOND_TOOLS = ["bond1", "bond2", "bond3", "wedge", "hash"] as const;
export const RING_TOOLS = ["ring3", "ring4", "ring5", "ring6", "ring7", "benzene"] as const;
export const ATOM_TOOLS = ELEMENTS.map((e) => `atom${e}` as const);

export type MoleculeTool =
  (typeof BOND_TOOLS)[number] | (typeof RING_TOOLS)[number] | (typeof ATOM_TOOLS)[number];

export const moleculeTool = $state<{ tool: MoleculeTool }>({ tool: "bond1" });

/** Tecla de un elemento con el puntero sobre un átomo (ChemDraw): la
    inicial; «l» es Cl y «b» es Br. */
export const ELEMENT_KEYS: Record<string, Element> = {
  c: "C",
  h: "H",
  n: "N",
  o: "O",
  s: "S",
  p: "P",
  f: "F",
  i: "I",
  l: "Cl",
  b: "Br",
};
