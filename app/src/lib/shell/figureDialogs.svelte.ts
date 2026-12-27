import type { DiagramHandle } from "./diagramContext.svelte";
import type { LibraryFigure } from "./diagramLibrary.svelte";

/**
 * Diálogos de Mis figuras y de Buscar figura (ADR-0034). Un diálogo
 * modal se lleva el foco del editor y con él el diagrama "actual", así
 * que lo que hace falta se toma al abrirlo: la figura ya capturada para
 * Guardar, el diagrama donde agregar para Buscar.
 */

type SaveDraft = { figure: Omit<LibraryFigure, "id" | "name">; name: string };

let saveDraft = $state.raw<SaveDraft | null>(null);
let manageOpen = $state(false);
let findTarget = $state.raw<DiagramHandle | null>(null);

export const figureDialogs = {
  get saveDraft() {
    return saveDraft;
  },
  openSave(figure: SaveDraft["figure"], name: string) {
    saveDraft = { figure, name };
  },
  closeSave() {
    saveDraft = null;
  },
  get manageOpen() {
    return manageOpen;
  },
  openManage() {
    manageOpen = true;
  },
  closeManage() {
    manageOpen = false;
  },
  get findTarget() {
    return findTarget;
  },
  openFind(target: DiagramHandle) {
    findTarget = target;
  },
  closeFind() {
    findTarget = null;
  },
  get anyOpen() {
    return !!saveDraft || manageOpen || !!findTarget;
  },
};
