<script lang="ts">
  import type { Snippet } from "svelte";
  import { Icon } from "../icons";
  import IconButton from "../ui/IconButton.svelte";
  import RibbonGroupRenderer from "./RibbonGroupRenderer.svelte";
  import RibbonSeparator from "./RibbonSeparator.svelte";
  import type { RibbonGroupDef, RibbonGroupMode } from "./ribbonTypes";
  import { assignKeytips, normalizeKeytipText } from "./keytips";

  /** `contextual`: pestaña que solo aparece en un contexto (p. ej. cursor
      en una tabla); `contextLabel` es su rótulo de grupo ("Herramientas de
      tabla"), como en Office. */
  type Tab = {
    id: string;
    label: string;
    contextual?: boolean;
    contextLabel?: string;
    /** Tecla de acceso de la pestaña (Alt + esta tecla). */
    keytip?: string;
  };

  /**
   * Ribbon responsivo con overflow real (ver docs/DESIGN_SYSTEM.md, M02B):
   * cada grupo se mide en sus 3 modos posibles (full/compact/collapsed) en
   * una capa oculta, y según el ancho disponible del contenedor se decide,
   * en orden de prioridad (los grupos con prioridad más baja ceden
   * primero), qué modo usa cada grupo. Nunca se pierde un comando: el que
   * no cabe queda dentro del menú del grupo colapsado, no desaparece.
   */
  let {
    tabs,
    groupsByTab,
    active = $bindable(tabs[0]?.id ?? ""),
    collapsed = $bindable(false),
    leading,
    trailing,
  }: {
    tabs: Tab[];
    groupsByTab: Record<string, RibbonGroupDef[]>;
    active?: string;
    collapsed?: boolean;
    /** Antes de las pestañas: la pestaña Archivo (D04), que abre una vista
        y no un panel de comandos, por eso no es un `role="tab"`. */
    leading?: Snippet;
    /** A la derecha de la fila de pestañas: barra de acceso rápido (D04). */
    trailing?: Snippet;
  } = $props();

  const SEPARATOR_WIDTH = 17;

  let containerWidth = $state(0);
  let fullWidths = $state<Record<string, number>>({});
  let compactWidths = $state<Record<string, number>>({});
  let collapsedWidths = $state<Record<string, number>>({});

  const groups = $derived(groupsByTab[active] ?? []);

  const modeByGroup = $derived.by(() => {
    const state: Record<string, RibbonGroupMode> = {};
    for (const g of groups) state[g.id] = "full";

    const widthOf = (g: RibbonGroupDef): number => {
      const mode = state[g.id];
      if (mode === "collapsed") return collapsedWidths[g.id] ?? 80;
      if (mode === "compact") return compactWidths[g.id] ?? fullWidths[g.id] ?? 0;
      return fullWidths[g.id] ?? 0;
    };
    const totalWidth = (): number =>
      groups.reduce(
        (sum, g, i) => sum + widthOf(g) + (i < groups.length - 1 ? SEPARATOR_WIDTH : 0),
        0,
      );

    const byPriorityAsc = [...groups].sort((a, b) => a.priority - b.priority);

    for (const g of byPriorityAsc) {
      if (totalWidth() <= containerWidth) break;
      if (state[g.id] === "full") state[g.id] = "compact";
    }
    for (const g of byPriorityAsc) {
      if (totalWidth() <= containerWidth) break;
      state[g.id] = "collapsed";
    }
    return state;
  });

  // Cinta contraída (como Office): pulsar una pestaña la muestra
  // TEMPORALMENTE, superpuesta sobre el documento (no lo desplaza). Se
  // cierra al ejecutar un comando, con Escape (el foco vuelve a la
  // pestaña), al pulsar fuera o cuando el foco sale de la cinta.
  let peek = $state(false);
  let ribbonEl: HTMLDivElement | undefined = $state();
  $effect(() => {
    if (!collapsed) peek = false;
  });
  $effect(() => {
    if (!peek) return;
    const onPointerDown = (e: PointerEvent) => {
      if (ribbonEl && !ribbonEl.contains(e.target as Node)) peek = false;
    };
    const el = ribbonEl;
    document.addEventListener("pointerdown", onPointerDown, true);
    el?.addEventListener("keydown", onPeekKeydown);
    el?.addEventListener("click", onPeekClick);
    el?.addEventListener("focusout", onRibbonFocusOut);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      el?.removeEventListener("keydown", onPeekKeydown);
      el?.removeEventListener("click", onPeekClick);
      el?.removeEventListener("focusout", onRibbonFocusOut);
    };
  });

  function onTabClick(id: string) {
    if (collapsed) peek = !(peek && active === id);
    active = id;
  }

  function closePeekAndRefocusTab() {
    peek = false;
    ribbonEl?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
  }

  function onPeekKeydown(e: KeyboardEvent) {
    if (e.key === "Escape" && !e.defaultPrevented) {
      e.preventDefault();
      closePeekAndRefocusTab();
    }
  }

  function onPeekClick(e: MouseEvent) {
    // Un comando ejecutado cierra la cinta temporal; abrir el menú de un
    // grupo plegado o un desplegable, no.
    const target = e.target as HTMLElement;
    if (!target.closest(".ribbon-content")) return;
    const button = target.closest("button, [role^='menuitem']");
    if (!button || button.getAttribute("aria-haspopup")) return;
    peek = false;
  }

  function onRibbonFocusOut(e: FocusEvent) {
    if (!peek) return;
    const next = e.relatedTarget as Node | null;
    if (next && ribbonEl?.contains(next)) return;
    // Sin destino (clic en zona no enfocable): lo resuelve pointerdown.
    if (next) peek = false;
  }

  // ── Teclas de acceso (keytips), como en Office ─────────────────────────
  // Pulsar y soltar Alt (sin otra tecla en medio) muestra una letra sobre
  // cada pestaña, la pestaña Archivo y la barra de acceso rápido; la letra
  // de una pestaña la activa (y la despliega si la cinta está contraída) y
  // muestra las letras de sus comandos; la de un comando lo ejecuta con el
  // mismo clic que el ratón (mismo registro de comandos). Alt+letra va
  // directo a la pestaña. Escape retrocede un nivel; Alt, un clic o
  // cambiar de ventana las ocultan. El foco no se mueve: se sigue
  // escribiendo donde se estaba. Ver docs/RIBBON_SPEC.md.
  type KeytipLevel = "off" | "tabs" | "commands";
  type Badge = { key: string; x: number; y: number; disabled: boolean };

  const keytips = $derived(assignKeytips(groups));
  let keytipLevel = $state<KeytipLevel>("off");
  let typed = $state("");
  let badges = $state<Badge[]>([]);
  /** La cinta temporal la abrió una tecla de acceso: Escape la cierra. */
  let peekByKeytip = false;
  /** Alt pulsado sin ninguna otra tecla ni clic desde entonces. */
  let altArmed = false;

  function keytipTargets(level: KeytipLevel): HTMLElement[] {
    const root = ribbonEl?.querySelector(level === "tabs" ? ".ribbon-tabstrip" : ".ribbon-content");
    if (!root) return [];
    return [...root.querySelectorAll<HTMLElement>("[data-keytip]")].filter(
      (el) => el.getClientRects().length > 0,
    );
  }

  function isDisabled(el: HTMLElement): boolean {
    return el.matches(":disabled") || el.getAttribute("aria-disabled") === "true";
  }

  function refreshBadges() {
    if (keytipLevel === "off") {
      badges = [];
      return;
    }
    badges = keytipTargets(keytipLevel)
      .filter((el) => el.dataset.keytip!.startsWith(typed))
      .map((el) => {
        const r = el.getBoundingClientRect();
        // Botón grande: en la esquina superior derecha del icono, para no
        // tapar su etiqueta ni el nombre del grupo. Resto (pestañas,
        // botones chicos): centrada sobre el borde inferior, como Office.
        const icon = el.querySelector(".ribbon-button-icon, .ribbon-toggle-icon");
        const large = r.height > 48 && icon;
        const ir = large ? icon.getBoundingClientRect() : null;
        return {
          key: el.dataset.keytip!,
          x: ir ? ir.right : r.left + r.width / 2,
          y: ir ? ir.top + 2 : r.bottom - 2,
          disabled: isDisabled(el),
        };
      });
  }

  // Las posiciones se miden después de pintar: al desplegar la cinta
  // temporal, el ancho (y con él el modo de cada grupo) se conoce un
  // cuadro más tarde.
  $effect(() => {
    void [keytipLevel, typed, active, peek, collapsed, modeByGroup, keytips];
    if (keytipLevel === "off") {
      badges = [];
      return;
    }
    const id = requestAnimationFrame(refreshBadges);
    return () => cancelAnimationFrame(id);
  });

  function showKeytips(level: Exclude<KeytipLevel, "off">) {
    keytipLevel = level;
    typed = "";
  }

  function hideKeytips(closePeek: boolean) {
    keytipLevel = "off";
    typed = "";
    if (closePeek && peekByKeytip) peek = false;
    peekByKeytip = false;
  }

  /** Con un diálogo modal abierto (paleta, vista Archivo) la cinta no
      atiende teclas de acceso: el resto de la ventana está `inert`. */
  function keytipsBlocked(): boolean {
    return (
      !ribbonEl || !!ribbonEl.closest("[inert]") || !!document.querySelector('[aria-modal="true"]')
    );
  }

  function keytipChar(e: KeyboardEvent): string | null {
    if (e.key.length !== 1) return null;
    const c = normalizeKeytipText(e.key)[0];
    return c && /[A-Z0-9]/.test(c) ? c : null;
  }

  /** Aplica una tecla en el nivel actual. Devuelve si la consumió. */
  function applyKeytip(c: string): boolean {
    const candidate = typed + c;
    const targets = keytipTargets(keytipLevel);
    const exact = targets.find((el) => el.dataset.keytip === candidate);
    if (exact) {
      activateKeytip(exact);
      return true;
    }
    if (targets.some((el) => el.dataset.keytip!.startsWith(candidate))) {
      typed = candidate;
      return true;
    }
    return false;
  }

  function activateKeytip(el: HTMLElement) {
    if (isDisabled(el)) return; // como en Office: no hace nada
    const tabId = el.dataset.tabId;
    if (tabId) {
      active = tabId;
      if (collapsed && !peek) {
        peek = true;
        peekByKeytip = true;
      }
      showKeytips("commands");
      return;
    }
    // Comando, desplegable, grupo plegado, Archivo o acceso rápido: el
    // mismo clic que con el ratón. La cinta temporal la cierra el propio
    // clic (salvo si abre un menú, que debe seguir visible).
    hideKeytips(false);
    el.click();
  }

  function onGlobalKeydown(e: KeyboardEvent) {
    if (e.key === "Alt") {
      if (!e.repeat) altArmed = !e.ctrlKey && !e.metaKey && !e.shiftKey;
      return;
    }
    altArmed = false;
    if (keytipLevel !== "off") {
      onKeytipKeydown(e);
      return;
    }
    // Alt+letra directa (Alt+I = pestaña Inicio). AltGr (Ctrl+Alt, p. ej.
    // la @ del teclado español) no cuenta, y dentro de una ecuación las
    // combinaciones con Alt son de MathLive.
    if (!e.altKey || e.ctrlKey || e.metaKey || keytipsBlocked()) return;
    if ((e.target as Element | null)?.closest?.("math-field")) return;
    const c = keytipChar(e);
    if (!c) return;
    keytipLevel = "tabs";
    if (applyKeytip(c)) {
      e.preventDefault();
      e.stopPropagation();
    } else {
      keytipLevel = "off";
    }
  }

  function onKeytipKeydown(e: KeyboardEvent) {
    if (["Shift", "Control", "Meta", "AltGraph"].includes(e.key)) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (keytipLevel === "commands") {
        if (peekByKeytip) {
          peek = false;
          peekByKeytip = false;
        }
        showKeytips("tabs");
      } else {
        hideKeytips(true);
      }
      return;
    }
    if (e.key === "Backspace") {
      e.preventDefault();
      e.stopPropagation();
      typed = typed.slice(0, -1);
      return;
    }
    const c = e.ctrlKey || e.metaKey ? null : keytipChar(e);
    if (c) {
      // Una letra sin destino se descarta: no debe escribirse en la página.
      e.preventDefault();
      e.stopPropagation();
      applyKeytip(c);
      return;
    }
    // Cualquier otra tecla (flechas, Tab, F6, atajos) sale del modo y
    // actúa con normalidad.
    hideKeytips(true);
  }

  function onGlobalKeyup(e: KeyboardEvent) {
    if (e.key !== "Alt") return;
    const toggle = altArmed && !e.ctrlKey && !e.metaKey && !keytipsBlocked();
    altArmed = false;
    if (!toggle) return;
    e.preventDefault();
    if (keytipLevel === "off") showKeytips("tabs");
    else hideKeytips(true);
  }

  $effect(() => {
    const onPointerDown = () => {
      altArmed = false;
      if (keytipLevel !== "off") hideKeytips(false);
    };
    const onBlur = () => {
      altArmed = false;
      if (keytipLevel !== "off") hideKeytips(true);
    };
    const onResize = () => {
      if (keytipLevel !== "off") requestAnimationFrame(refreshBadges);
    };
    window.addEventListener("keydown", onGlobalKeydown, true);
    window.addEventListener("keyup", onGlobalKeyup, true);
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("blur", onBlur);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onGlobalKeydown, true);
      window.removeEventListener("keyup", onGlobalKeyup, true);
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("resize", onResize);
    };
  });

  function onKeydown(e: KeyboardEvent, index: number) {
    let target: number;
    if (e.key === "ArrowRight") target = (index + 1) % tabs.length;
    else if (e.key === "ArrowLeft") target = (index - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") target = 0;
    else if (e.key === "End") target = tabs.length - 1;
    else return;
    e.preventDefault();
    active = tabs[target].id;
    // Patrón de pestañas WAI-ARIA: el foco acompaña a la selección (sin
    // esto, la flecha cambiaba la pestaña pero el foco quedaba en la
    // anterior, con tabindex=-1).
    const tablist = (e.currentTarget as HTMLElement).parentElement;
    tablist?.querySelectorAll<HTMLElement>('[role="tab"]')[target]?.focus();
  }
</script>

<div
  class="ribbon"
  class:peeking={peek}
  role="region"
  aria-label="Cinta de opciones"
  bind:this={ribbonEl}
>
  <div class="ribbon-tabstrip">
    {#if leading}{@render leading()}{/if}
    <div class="ribbon-tabstrip-tabs" role="tablist">
      {#each tabs as tab, index (tab.id)}
        <button
          type="button"
          role="tab"
          aria-selected={active === tab.id}
          aria-expanded={collapsed ? peek && active === tab.id : undefined}
          class="ribbon-tabstrip-tab"
          class:active={active === tab.id}
          class:contextual={tab.contextual}
          tabindex={active === tab.id ? 0 : -1}
          title={tab.contextLabel}
          data-keytip={tab.keytip}
          data-tab-id={tab.id}
          onclick={() => onTabClick(tab.id)}
          onkeydown={(e) => onKeydown(e, index)}
        >
          {#if tab.contextLabel}
            <span class="ribbon-tab-context">{tab.contextLabel}</span>
          {/if}
          {tab.label}
        </button>
      {/each}
    </div>
    <div class="ribbon-tabstrip-spacer"></div>
    {#if trailing}{@render trailing()}{/if}
    <IconButton
      label={collapsed ? "Expandir cinta" : "Contraer cinta"}
      size="sm"
      onclick={() => (collapsed = !collapsed)}
    >
      {#if collapsed}
        <Icon name="chevronDown" size={14} />
      {:else}
        <Icon name="chevronUp" size={14} />
      {/if}
    </IconButton>
  </div>

  {#if !collapsed || peek}
    <div class="ribbon-content" class:peek role="tabpanel" bind:clientWidth={containerWidth}>
      {#each groups as group, index (group.id)}
        <RibbonGroupRenderer {group} mode={modeByGroup[group.id] ?? "full"} {keytips} />
        {#if index < groups.length - 1}
          <RibbonSeparator />
        {/if}
      {/each}
    </div>
  {/if}

  {#if badges.length > 0}
    <!-- Decorativas para el árbol de accesibilidad: el nombre de cada
         control no cambia al mostrarlas. -->
    <div class="keytip-layer" aria-hidden="true" data-testid="keytips" data-level={keytipLevel}>
      {#each badges as badge (badge.key)}
        <span
          class="keytip"
          class:disabled={badge.disabled}
          data-key={badge.key}
          style:left="{badge.x}px"
          style:top="{badge.y}px">{badge.key}</span
        >
      {/each}
    </div>
  {/if}
</div>

<!-- Capa de medición oculta: cada grupo se renderiza en sus 3 modos para
     conocer su ancho natural real, sin adivinarlo con constantes. -->
<div class="ribbon-measure" inert aria-hidden="true">
  {#each groups as group (group.id)}
    <div bind:clientWidth={fullWidths[group.id]}>
      <RibbonGroupRenderer {group} mode="full" />
    </div>
    <div bind:clientWidth={compactWidths[group.id]}>
      <RibbonGroupRenderer {group} mode="compact" />
    </div>
    <div bind:clientWidth={collapsedWidths[group.id]}>
      <RibbonGroupRenderer {group} mode="collapsed" />
    </div>
  {/each}
</div>

<style>
  /* Composición tipo Office: la fila de pestañas vive en la superficie de
     "cromo" y el cuerpo de comandos en una superficie propia, separada por
     un borde — así el ribbon se lee como una banda de herramientas y no se
     funde con las pestañas de documento ni con los paneles. */
  .ribbon {
    display: flex;
    flex-direction: column;
    background: var(--surface-chrome);
    border-bottom: 1px solid var(--border-default);
    z-index: var(--z-ribbon);
  }
  .ribbon-tabstrip {
    display: flex;
    align-items: center;
    padding: 0 var(--space-2);
  }
  .ribbon-tabstrip-tabs {
    display: flex;
  }
  .ribbon-tabstrip-spacer {
    flex: 1;
  }
  .ribbon-tabstrip-tab {
    background: transparent;
    border: none;
    border-bottom: 2px solid transparent;
    padding: 0 var(--space-4);
    height: var(--control-height-lg);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-md);
    color: var(--text-secondary);
    cursor: pointer;
  }
  .ribbon-tabstrip-tab:hover {
    background: var(--state-hover-bg);
  }
  .ribbon-tabstrip-tab.active {
    color: var(--text-primary);
    border-bottom-color: var(--accent-default);
    font-weight: var(--font-weight-semibold);
  }
  /* Pestaña contextual: rótulo de grupo encima y barra de acento arriba,
     para distinguirla de las fijas sin depender solo del color. */
  .ribbon-tabstrip-tab.contextual {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1px;
    line-height: 1.1;
    padding-top: 3px;
    color: var(--accent-default);
    box-shadow: inset 0 3px 0 var(--accent-default);
  }
  /* El rótulo va en el flujo: la pestaña mide al menos lo que él. */
  .ribbon-tab-context {
    font-size: 9px;
    font-weight: 400;
    color: var(--text-secondary);
    white-space: nowrap;
  }
  .ribbon {
    position: relative;
  }
  /* Cinta temporal (cinta contraída + pestaña pulsada): superpuesta. */
  .ribbon-content.peek {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    box-shadow: 0 2px 8px rgb(0 0 0 / 0.18);
    border-bottom: 1px solid var(--border-default);
  }
  .ribbon-content {
    display: flex;
    align-items: stretch;
    height: 92px;
    padding: var(--space-1) var(--space-2);
    overflow: hidden;
    background: var(--surface-ribbon);
    border-top: 1px solid var(--border-default);
  }
  /* Teclas de acceso: recuadro invertido (texto del tema sobre fondo de
     la cinta, >= 12:1 en ambos temas). Las de comandos deshabilitados
     llevan borde discontinuo y texto secundario (>= 4.5:1), no solo un
     tono más claro. */
  .keytip-layer {
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: var(--z-tooltip);
  }
  .keytip {
    position: fixed;
    transform: translate(-50%, -50%);
    min-width: 16px;
    padding: 1px 4px;
    border: 1px solid var(--text-primary);
    border-radius: var(--radius-sm);
    background: var(--text-primary);
    color: var(--surface-ribbon);
    font-family: var(--font-family-ui);
    font-size: 11px;
    font-weight: var(--font-weight-semibold);
    line-height: 14px;
    text-align: center;
    box-shadow: 0 1px 3px rgb(0 0 0 / 0.25);
  }
  .keytip.disabled {
    border-style: dashed;
    border-color: var(--text-secondary);
    background: var(--surface-overlay);
    color: var(--text-secondary);
    box-shadow: none;
  }
  .ribbon-measure {
    position: fixed;
    top: 0;
    left: 0;
    visibility: hidden;
    pointer-events: none;
    display: flex;
  }
</style>
