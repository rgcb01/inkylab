<script lang="ts">
  import { m } from "$lib/i18n/index.svelte";
  import { TextSelection } from "@tiptap/pm/state";
  import { tick } from "svelte";
  import { activeEditorState } from "./activeEditorState.svelte";
  import { workspace } from "./workspaceState.svelte";
  import { spreadCount, spreadPages, spreadView } from "./spreadView.svelte";

  /**
   * Vista de dos páginas (ADR-0077). Cada página es una copia estática de
   * la hoja real (texto, hojas, encabezado y pie, notas) recortada a esa
   * página: se ve exactamente como en la hoja, sin otro motor de
   * paginación. Solo se copian las dos páginas a la vista, al pasar de
   * pliego. Las ecuaciones (MathLive) se dibujan en un shadow DOM que la
   * copia no trae: se copia su dibujo ya hecho.
   */

  const GAP = 0; // las dos páginas se tocan en el lomo, como el libro
  const PAD = 24;

  let stage = $state<HTMLDivElement>();
  let root = $state<HTMLDivElement>();
  let stageW = $state(0);
  let stageH = $state(0);

  const slot = () => document.querySelector<HTMLElement>(".editor-slot.active");
  const liveSheets = () => Array.from(slot()?.querySelectorAll<HTMLElement>(".page-sheet") ?? []);

  type Geo = { top: number; left: number; width: number; height: number; label: string };
  let sheets = $state<Geo[]>([]);
  /** Lee la geometría de las hojas reales (px de la hoja, sin zoom). */
  function readSheets() {
    sheets = liveSheets().map((el) => {
      const cs = getComputedStyle(el);
      return {
        top: parseFloat(cs.top) || 0,
        left: parseFloat(cs.left) || 0,
        width: parseFloat(cs.width) || 0,
        height: parseFloat(cs.height) || 0,
        label: el.dataset.pageLabel ?? "",
      };
    });
  }

  $effect(() => {
    if (!spreadView.open) return;
    void activeEditorState.version;
    readSheets();
    void tick().then(() => root?.focus());
  });
  // Otro documento: la vista se cierra.
  $effect(() => {
    void workspace.activeId;
    return () => spreadView.close();
  });

  const pair = $derived(spreadPages(spreadView.spread, sheets.length));
  const pageW = $derived(Math.max(...sheets.map((s) => s.width), 1));
  const pageH = $derived(Math.max(...sheets.map((s) => s.height), 1));
  const scale = $derived(
    Math.max(0.1, Math.min((stageW - 2 * PAD) / (2 * pageW + GAP), (stageH - 2 * PAD) / pageH)),
  );
  const label = $derived.by(() => {
    const names = pair
      .filter((p): p is number => p !== null)
      .map((p) => sheets[p]?.label || String(p + 1));
    return names.length === 2
      ? m.spread.pages(names[0], names[1], sheets.length)
      : m.spread.page(names[0] ?? "", sheets.length);
  });

  /** Copia estática de la hoja, corrida para que la página `index` quede
      en el origen del marco. */
  function pageCopy(index: number) {
    return (frame: HTMLElement) => {
      const source = slot();
      const geo = sheets[index];
      if (!source || !geo) return;
      const copy = source.cloneNode(true) as HTMLElement;
      copy.classList.remove("active");
      copy.classList.add("spread-copy");
      copy.style.zoom = "";
      copy.style.position = "absolute";
      copy.style.left = `${-geo.left}px`;
      copy.style.top = `${-geo.top}px`;
      copy.setAttribute("inert", "");
      copy.setAttribute("aria-hidden", "true");
      // Lo que tiene shadow DOM (las ecuaciones): su dibujo, tal cual.
      const originals = source.querySelectorAll("*");
      const copies = copy.querySelectorAll("*");
      originals.forEach((el, i) => {
        const shadow = el.shadowRoot;
        const twin = copies[i];
        if (!shadow || !twin) return;
        const still = document.createElement("span");
        still.className = `${el.className} spread-still`;
        // Su caja tal como está en la hoja (la copia no lleva las reglas
        // de `math-field`, que van por la etiqueta).
        const cs = getComputedStyle(el);
        for (const prop of [
          "display",
          "box-sizing",
          "width",
          "height",
          "margin-top",
          "margin-right",
          "margin-bottom",
          "margin-left",
          "padding-top",
          "padding-right",
          "padding-bottom",
          "padding-left",
          "font-family",
          "font-size",
          "line-height",
          "color",
          "text-align",
          "vertical-align",
          "background-color",
          "box-shadow",
          ...["top", "right", "bottom", "left"].flatMap((side) => [
            `border-${side}-style`,
            `border-${side}-width`,
            `border-${side}-color`,
          ]),
        ])
          still.style.setProperty(prop, cs.getPropertyValue(prop));
        const inner = still.attachShadow({ mode: "open" });
        inner.adoptedStyleSheets = [...shadow.adoptedStyleSheets];
        inner.innerHTML = shadow.innerHTML;
        // Los botones del campo (teclado virtual, menú) no son del libro.
        const hide = document.createElement("style");
        hide.textContent =
          "[part~='virtual-keyboard-toggle'],[part~='menu-toggle'],.ML__virtual-keyboard-toggle,.ML__menu-toggle{display:none!important}";
        inner.append(hide);
        twin.replaceWith(still);
      });
      copy.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
      copy
        .querySelectorAll("[contenteditable]")
        .forEach((el) => el.setAttribute("contenteditable", "false"));
      frame.replaceChildren(copy);
      return () => frame.replaceChildren();
    };
  }

  /** Vuelve a la hoja, en la página `index`, con el cursor al principio. */
  function openPage(index: number) {
    spreadView.close();
    void tick().then(() => {
      const sheet = liveSheets()[index];
      const editor = activeEditorState.editor;
      if (!sheet || !editor) return;
      sheet.scrollIntoView({ block: "start" });
      const r = sheet.getBoundingClientRect();
      const margin = parseFloat(getComputedStyle(sheet).getPropertyValue("--sheet-margin")) || 0;
      const z = r.height / (sheets[index]?.height || r.height);
      const at = editor.view.posAtCoords({
        left: r.left + (margin + 8) * z,
        top: r.top + (margin + 8) * z,
      });
      if (at) {
        editor.view.dispatch(
          editor.state.tr.setSelection(TextSelection.near(editor.state.doc.resolve(at.pos))),
        );
      }
      editor.view.focus();
      sheet.scrollIntoView({ block: "start" });
    });
  }

  function onKey(e: KeyboardEvent) {
    const n = sheets.length;
    const go = (s: number) => {
      e.preventDefault();
      spreadView.go(s, n);
    };
    if (e.key === "Escape") {
      e.preventDefault();
      const first = pair.find((p) => p !== null);
      openPage(first ?? 0);
    } else if (
      e.key === "ArrowRight" ||
      e.key === "PageDown" ||
      (e.key === " " && !(e.target instanceof HTMLButtonElement))
    )
      go(spreadView.spread + 1);
    else if (e.key === "ArrowLeft" || e.key === "PageUp") go(spreadView.spread - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(spreadCount(n) - 1);
  }
</script>

<!-- Teclas de la vista: desde ella o sin foco en ningún lado (al volver de
     imprimir, por ejemplo). -->
<svelte:window
  onkeydown={(e) => {
    const t = e.target as Node | null;
    if (spreadView.open && (t === document.body || (t && root?.contains(t)))) onKey(e);
  }}
/>

{#if spreadView.open}
  <div
    class="spread-view"
    role="region"
    aria-label={m.spread.region}
    aria-roledescription={m.spread.roledescription}
    tabindex="-1"
    bind:this={root}
  >
    <div class="spread-bar">
      <button
        type="button"
        class="spread-button"
        disabled={spreadView.spread <= 0}
        onclick={() => spreadView.go(spreadView.spread - 1, sheets.length)}
        >{m.spread.previous}</button
      >
      <span class="spread-label" aria-live="polite">{label}</span>
      <button
        type="button"
        class="spread-button"
        disabled={spreadView.spread >= spreadCount(sheets.length) - 1}
        onclick={() => spreadView.go(spreadView.spread + 1, sheets.length)}>{m.spread.next}</button
      >
      <button
        type="button"
        class="spread-button spread-close"
        onclick={() => openPage(pair.find((p) => p !== null) ?? 0)}>{m.spread.close}</button
      >
    </div>
    <div
      class="spread-stage"
      bind:this={stage}
      bind:clientWidth={stageW}
      bind:clientHeight={stageH}
    >
      <div
        class="spread-book"
        style="width: {2 * pageW + GAP}px; height: {pageH}px; transform: scale({scale});"
      >
        {#each pair as index, side (side)}
          {#if index !== null && sheets[index]}
            {#key `${index}:${activeEditorState.version}`}
              <button
                type="button"
                class="spread-page"
                class:left={side === 0}
                aria-label={m.spread.goTo(sheets[index].label || String(index + 1))}
                style="width: {sheets[index].width}px; height: {sheets[index].height}px;"
                onclick={() => openPage(index)}
              >
                <span class="spread-frame" {@attach pageCopy(index)}></span>
              </button>
            {/key}
          {:else}
            <span class="spread-empty" style="width: {pageW}px; height: {pageH}px;"></span>
          {/if}
        {/each}
      </div>
    </div>
    <p class="spread-hint">{m.spread.hint}</p>
  </div>
{/if}

<style>
  .spread-view {
    position: absolute;
    inset: 0;
    z-index: 5;
    display: flex;
    flex-direction: column;
    background: var(--surface-document-workspace);
    outline: none;
  }
  .spread-bar {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-3);
    padding: var(--space-2);
    border-bottom: 1px solid var(--border-subtle);
    background: var(--surface-panel);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-md);
  }
  .spread-label {
    min-width: 16ch;
    text-align: center;
  }
  .spread-button {
    padding: 2px var(--space-3);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-sm, 3px);
    background: var(--surface-panel);
    color: var(--text-primary);
    font: inherit;
    cursor: pointer;
  }
  .spread-button:hover:not(:disabled) {
    background: var(--state-hover-bg);
  }
  .spread-button:disabled {
    color: var(--text-disabled, var(--text-secondary));
    cursor: default;
  }
  .spread-button:focus-visible,
  .spread-page:focus-visible {
    outline: 2px solid var(--focus-ring, var(--accent-default));
    outline-offset: 2px;
  }
  .spread-close {
    margin-left: var(--space-4);
  }
  .spread-stage {
    flex: 1;
    min-height: 0;
    position: relative;
    overflow: hidden;
  }
  .spread-book {
    position: absolute;
    left: 50%;
    top: 50%;
    display: flex;
    align-items: flex-start;
    translate: -50% -50%;
    transform-origin: center;
  }
  .spread-page,
  .spread-empty {
    flex: none;
    position: relative;
  }
  .spread-page {
    padding: 0;
    border: none;
    background: var(--document-page-bg);
    box-shadow: var(--document-page-shadow);
    cursor: pointer;
    overflow: hidden;
  }
  /* Sombra del lomo: la página par se oscurece hacia el centro. */
  .spread-page.left::after {
    content: "";
    position: absolute;
    inset: 0 0 0 auto;
    width: 18px;
    background: linear-gradient(to left, rgb(0 0 0 / 0.08), transparent);
    pointer-events: none;
  }
  .spread-frame {
    position: absolute;
    inset: 0;
    overflow: hidden;
    text-align: left;
  }
  /* La copia de la hoja: visible aunque no sea el documento activo, sin
     sus marcos de hoja (el marco es el botón). */
  .spread-frame :global(.spread-copy) {
    display: block !important;
    pointer-events: none;
  }
  .spread-frame :global(.spread-copy .page-sheet) {
    border: none;
    box-shadow: none;
  }
  /* Lo que no es del libro: lo mismo que no se imprime (print.css). */
  .spread-frame :global(.spread-copy .page-rulers),
  .spread-frame :global(.spread-copy .math-live-toggle),
  .spread-frame :global(.spread-copy .column-resize-handle),
  .spread-frame :global(.spread-copy .ink-image-handle),
  .spread-frame :global(.spread-copy .ink-image-crop-handle),
  .spread-frame :global(.spread-copy .float-move-handle),
  .spread-frame :global(.spread-copy .float-move-guide),
  .spread-frame :global(.spread-copy .problem-answer-tag),
  .spread-frame :global(.spread-copy .title-page-empty) {
    display: none !important;
  }
  .spread-frame :global(.spread-copy .page-break),
  .spread-frame :global(.spread-copy .page-start-marker),
  .spread-frame :global(.spread-copy .margin-note-ref) {
    visibility: hidden !important;
  }
  .spread-frame :global(.spread-still) {
    display: inline-block;
    vertical-align: middle;
  }
  .spread-hint {
    margin: 0;
    padding: var(--space-1) var(--space-2);
    text-align: center;
    font-family: var(--font-family-ui);
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
  }
  @media print {
    .spread-view {
      display: none !important;
    }
  }
</style>
