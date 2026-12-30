import type { NodeViewRendererProps } from "@tiptap/core";
import { MathfieldElement, convertLatexToSpeakableText } from "./mathliveSetup";
import { m, i18n } from "../i18n/index.svelte";
import { liveMathId } from "./documentSheet";
import { calculationResults, formatResult, fullResult } from "./calculationResults.svelte";

/**
 * Nombre accesible de una ecuación: "Ecuación: <lo que dice>". MathLive
 * 0.111.4 pone en el campo que recibe el foco un nombre con marcas SSML
 * (`<mark name="…"/>`) aunque no se pida marcado, y no lo actualiza al
 * escribir: un lector de pantalla oía la marca, no la ecuación
 * (encontrado en el árbol de UI Automation de la app nativa). Se calcula
 * aquí desde el LaTeX y se vuelve a poner si MathLive lo sobrescribe.
 * Limitación: las reglas habladas de MathLive están en inglés.
 */
function spokenName(base: string, latex: string): string {
  const spoken = latex.trim()
    ? convertLatexToSpeakableText(latex)
        .replace(/<[^>]*>/g, "")
        .replace(/\s+/g, " ")
        .trim()
    : "";
  return spoken ? `${base}: ${spoken}` : `${base} ${m.math.emptySuffix}`;
}

function keepAccessibleName(mf: HTMLElement, base: () => string) {
  const apply = () => {
    const sink = mf.shadowRoot?.querySelector('[part="keyboard-sink"]');
    if (!sink) return;
    const name = spokenName(base(), (mf as unknown as { value: string }).value);
    if (sink.getAttribute("aria-label") !== name) sink.setAttribute("aria-label", name);
  };
  let observer: MutationObserver | undefined;
  const watch = () => {
    if (observer || !mf.shadowRoot) return;
    observer = new MutationObserver(apply);
    observer.observe(mf.shadowRoot, {
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-label"],
    });
    apply();
  };
  mf.addEventListener("mount", watch);
  mf.addEventListener("input", apply);
  queueMicrotask(watch);
  // Cambio de idioma: renombrar también las ecuaciones ya creadas.
  const offLocale = i18n.onChange(() => {
    mf.setAttribute("aria-label", base());
    apply();
  });
  return {
    apply,
    disconnect: () => {
      observer?.disconnect();
      mf.removeEventListener("mount", watch);
      mf.removeEventListener("input", apply);
      offLocale();
    },
  };
}

/**
 * Fábrica compartida del `NodeView` de un campo de matemáticas real
 * (MathLive) — usada tanto por la ecuación en línea (`MathInlineExtension`)
 * como por la ecuación en bloque (`MathBlockExtension`, M07 continuación).
 * La única diferencia real entre ambas es el tipo de nodo (inline vs
 * block), la etiqueta accesible y la clase CSS para el tamaño/layout —
 * toda la lógica de sincronización LaTeX↔nodo es idéntica, así que vive
 * una sola vez aquí en vez de duplicarse.
 */
export function createMathNodeView(cssClass: string, ariaLabel: () => string, block = false) {
  return ({ node: initialNode, getPos, editor }: NodeViewRendererProps) => {
    let node = initialNode;
    // Contenedor propio: ProseMirror marca con contenteditable="false" el
    // `dom` de todo nodo sin contenido editable, y MathLive 0.111 se vuelve
    // de SOLO LECTURA si su elemento tiene ese atributo (no se podía
    // escribir en ninguna ecuación; probado en
    // tests/e2e/math-equation.spec.ts). Con el contenedor, el atributo cae
    // en el contenedor y el <math-field> queda editable.
    const wrapper = document.createElement(block ? "div" : "span");
    wrapper.className = block ? "math-node math-node-block" : "math-node";
    const mf = new MathfieldElement();
    wrapper.appendChild(mf);
    mf.classList.add(cssClass);
    mf.setAttribute("aria-label", ariaLabel());
    mf.value = node.attrs.latex;
    // D05: una ecuación vacía no tiene cromo en reposo (D03) y quedaba
    // invisible (4 px de ancho). La clase `empty` la dibuja como un hueco
    // punteado hasta que tenga contenido (ver DocumentEditor.svelte).
    const markEmpty = () => mf.classList.toggle("empty", mf.value.trim() === "");
    markEmpty();

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "math-live-toggle";
    const result = document.createElement("span");
    result.className = "math-live-result";
    result.setAttribute("role", "status");
    const render = () => {
      if (!block) return;
      const live = node.attrs.live === true;
      toggle.textContent = m.math.liveCalculation;
      toggle.title = m.math.liveCalculationHint;
      toggle.setAttribute("aria-pressed", String(live));
      result.hidden = !live;
      result.removeAttribute("title");
      result.classList.remove("calculation-result-ok", "calculation-result-error");
      if (!live) {
        result.textContent = "";
        return;
      }
      const id = liveMathId(node.attrs.id as string);
      const r = calculationResults.get(editor, id);
      if (!r || calculationResults.transientState(editor, id)) {
        result.textContent = m.math.livePending;
      } else if (r.value !== null) {
        result.textContent = formatResult(r);
        result.title = fullResult(r);
        result.classList.add("calculation-result-ok");
      } else {
        result.textContent = r.error ?? "";
        result.classList.add("calculation-result-error");
      }
    };
    const toggleLive = () => {
      const pos = getPos();
      if (typeof pos !== "number") return;
      calculationResults.markEdited(editor, liveMathId(node.attrs.id as string));
      editor.view.dispatch(
        editor.view.state.tr.setNodeMarkup(pos, undefined, {
          ...node.attrs,
          live: !node.attrs.live,
        }),
      );
    };
    if (block) {
      const footer = document.createElement("div");
      footer.className = "math-live-controls";
      footer.append(toggle, result);
      wrapper.append(footer);
      toggle.addEventListener("click", toggleLive);
    }
    // Un número por renglón (ADR-0058): la numeración deja la lista en
    // `data-row-numbers` (decoración) y aquí cada número se pone a la
    // altura de su renglón, medido en el dibujo de MathLive.
    const rowNumbers = document.createElement("span");
    rowNumbers.className = "math-row-numbers";
    let frame = 0;
    const placeRowNumbers = () => {
      frame = 0;
      const labels = wrapper.dataset.rowNumbers?.split("|").filter(Boolean) ?? [];
      if (!labels.length) {
        if (rowNumbers.isConnected) rowNumbers.replaceChildren();
        rowNumbers.remove();
        return;
      }
      if (!rowNumbers.isConnected) wrapper.append(rowNumbers);
      const columns = mf.shadowRoot?.querySelectorAll(".ML__mtable > [class^='col-align']");
      const last = columns?.[columns.length - 1];
      const cells = [...(last?.querySelector(".ML__vlist-r > .ML__vlist")?.children ?? [])];
      const box = wrapper.getBoundingClientRect();
      // Escala del zoom de la hoja: px de pantalla por px de CSS.
      const scale = wrapper.offsetHeight ? box.height / wrapper.offsetHeight : 1;
      rowNumbers.replaceChildren(
        ...labels.map((label, k) => {
          const span = document.createElement("span");
          span.textContent = label;
          const content = cells[k]?.lastElementChild?.getBoundingClientRect();
          if (content) span.style.top = `${(content.top + content.height / 2 - box.top) / scale}px`;
          else span.hidden = true;
          return span;
        }),
      );
    };
    const schedulePlace = () => {
      if (!block || frame) return;
      frame = requestAnimationFrame(placeRowNumbers);
    };
    const attributeWatch = new MutationObserver(schedulePlace);
    const sizeWatch = new ResizeObserver(schedulePlace);
    if (block) {
      attributeWatch.observe(wrapper, { attributes: true, attributeFilter: ["data-row-numbers"] });
      sizeWatch.observe(mf);
    }

    const unsubscribe = block ? calculationResults.subscribe(editor, render) : () => {};
    const offLocale = block ? i18n.onChange(render) : () => {};
    render();

    const syncFromField = () => {
      markEmpty();
      const pos = getPos();
      if (typeof pos !== "number") return;
      if (mf.value === node.attrs.latex) return;
      if (block && node.attrs.live) {
        calculationResults.markEdited(editor, liveMathId(node.attrs.id as string));
      }
      editor.view.dispatch(
        editor.view.state.tr.setNodeMarkup(pos, undefined, {
          ...node.attrs,
          latex: mf.value,
        }),
      );
    };
    mf.addEventListener("input", syncFromField);
    mf.addEventListener("input", schedulePlace);
    const accessibleName = keepAccessibleName(mf, ariaLabel);

    return {
      dom: wrapper,
      update(updatedNode: typeof node) {
        if (updatedNode.type.name !== node.type.name) return false;
        node = updatedNode;
        if (mf.value !== node.attrs.latex) mf.value = node.attrs.latex;
        markEmpty();
        accessibleName.apply();
        render();
        schedulePlace();
        return true;
      },
      destroy() {
        mf.removeEventListener("input", syncFromField);
        mf.removeEventListener("input", schedulePlace);
        attributeWatch.disconnect();
        sizeWatch.disconnect();
        if (frame) cancelAnimationFrame(frame);
        accessibleName.disconnect();
        toggle.removeEventListener("click", toggleLive);
        unsubscribe();
        offLocale();
      },
      // MathLive maneja su propio teclado/caret dentro del campo — dejar
      // que ProseMirror intercepte esos eventos rompería la edición de
      // la ecuación (flechas, backspace, etc. dejarían de funcionar
      // dentro del campo de matemáticas).
      stopEvent: () => true,
    };
  };
}
