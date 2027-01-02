<script lang="ts">
  import { ribbonRequest } from "./ribbonRequest.svelte";
  import { displayShortcut } from "$lib/i18n/shortcut";
  import { m } from "$lib/i18n/index.svelte";
  import CollapsibleRibbon from "$lib/ribbon/CollapsibleRibbon.svelte";
  import ResizeHandle from "$lib/ui/ResizeHandle.svelte";
  import CommandPalette from "$lib/ui/CommandPalette.svelte";
  import FindReplaceBar from "$lib/ui/FindReplaceBar.svelte";
  import DocumentTabs from "./DocumentTabs.svelte";
  import NavigationPane from "./NavigationPane.svelte";
  import PropertiesInspector from "./PropertiesInspector.svelte";
  import StatusBar from "./StatusBar.svelte";
  import DocumentEditor from "./DocumentEditor.svelte";
  import SpreadView from "./SpreadView.svelte";
  import { workspace } from "./workspaceState.svelte";
  import { shellLayout } from "./shellLayoutState.svelte";
  import { activeEditorState } from "./activeEditorState.svelte";
  import { commandRegistry } from "../commands/commandRegistry.svelte";
  import { dispatchShortcut } from "../commands/shortcutDispatcher";
  import { registerAppCommands } from "./appCommands";
  import { toMenuItem, toPaletteCommands } from "./commandAdapters";
  import { ribbonTabs as ribbonTabSpecs, buildRibbonGroups } from "./ribbonLayout";
  import { mathContext, trackMathContext } from "./mathContext.svelte";
  import { circuitContext, trackCircuitContext } from "./circuitContext.svelte";
  import { freeBodyContext, trackFreeBodyContext } from "./freeBodyContext.svelte";
  import { diagramContext, trackDiagramContext } from "./diagramContext.svelte";
  import { ribbonPrefs } from "./ribbonPrefs.svelte";
  import { startAutosave, stopAutosave } from "./autosave";
  import { recoverUnsavedDocuments } from "./crashRecovery";
  import ConfirmCloseDialog from "./ConfirmCloseDialog.svelte";
  import LinkDialog from "./LinkDialog.svelte";
  import SaveFigureDialog from "./SaveFigureDialog.svelte";
  import ManageFiguresDialog from "./ManageFiguresDialog.svelte";
  import FindFigureDialog from "./FindFigureDialog.svelte";
  import SaveStyleDialog from "./SaveStyleDialog.svelte";
  import ManageStylesDialog from "./ManageStylesDialog.svelte";
  import { figureDialogs } from "./figureDialogs.svelte";
  import CrossRefDialog from "./CrossRefDialog.svelte";
  import PublishCheckDialog from "./PublishCheckDialog.svelte";
  import { publishCheckDialog } from "./publishCheckState.svelte";
  import SpellMenu from "./spellcheck/SpellMenu.svelte";
  import SynonymMenu from "./thesaurus/SynonymMenu.svelte";
  import { crossRefDialog } from "./crossRefDialogState.svelte";
  import CitationDialog from "./CitationDialog.svelte";
  import { citationDialog } from "./citationDialogState.svelte";
  import { linkDialog } from "./linkDialogState.svelte";
  import Backstage from "./Backstage.svelte";
  import { backstage } from "./backstageState.svelte";
  import IconButton from "$lib/ui/IconButton.svelte";
  import { Icon, type IconName } from "$lib/icons";
  import { isCommandEnabled } from "../commands/commandRegistry.svelte";
  import NoticeBar from "./NoticeBar.svelte";
  import { flushAllBeforeExit } from "./closeFlow.svelte";
  import { notices } from "./notices.svelte";
  import { isTauri } from "@tauri-apps/api/core";
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import type { RibbonGroupDef } from "$lib/ribbon/ribbonTypes";
  import { onDestroy } from "svelte";
  import { viewMetrics, zoomWheel } from "./zoomState.svelte";

  registerAppCommands();
  // Antes de arrancar el autoguardado: si quedaron borradores de un cierre
  // inesperado (o un cierre normal con documentos sin guardar), reabrirlos
  // como documentos reales (ver crashRecovery.ts). No bloquea el resto del
  // arranque del shell — se resuelve en segundo plano.
  // `markStartupRecoveryDone` habilita la marca `data-home-ready` de la
  // pantalla de inicio (medición de "listo para interactuar", ver
  // app/scripts/measure-ready.mjs): sin esperar a la recuperación, "listo"
  // se declararía antes de que aparezcan los documentos recuperados.
  void recoverUnsavedDocuments()
    .catch(() => 0)
    .finally(() => backstage.markStartupRecoveryDone());
  startAutosave();
  onDestroy(stopAutosave);

  // Al cerrar la ventana nativa, vaciar a disco todo cambio pendiente antes
  // de salir (ver flushAllBeforeExit). Si algo falla, el primer intento de
  // cierre se detiene y el error queda visible; un segundo intento cierra
  // igualmente — nunca se deja al usuario sin poder salir de la app.
  let closeBlockedOnce = false;
  if (isTauri()) {
    void getCurrentWindow().onCloseRequested(async (event) => {
      const ok = await flushAllBeforeExit().catch(() => false);
      if (!ok && !closeBlockedOnce) {
        closeBlockedOnce = true;
        event.preventDefault();
        notices.reportError(m.app.closeBlocked);
      }
    });
  }

  let ribbonTab = $state("home");

  // Pestañas contextuales (docs/RIBBON_SPEC.md §Pestañas contextuales):
  // aparecen mientras su objeto es el actual — Tabla con el cursor en una
  // tabla, Ecuación con una ecuación en edición — y desaparecen cuando
  // deja de serlo. Nunca se activan solas (no cambian la pestaña que el
  // usuario tiene delante); si la activa desaparece, se vuelve a Inicio.
  const inTable = $derived.by(() => {
    void activeEditorState.version;
    return activeEditorState.editor?.isActive("table") ?? false;
  });
  const inEquation = $derived(!!mathContext.field);
  const inCircuit = $derived(!!circuitContext.active);
  const inDiagram = $derived(!!diagramContext.active);
  const inFreeBody = $derived(!!freeBodyContext.active);
  const contextualVisible: Record<string, () => boolean> = {
    table: () => inTable,
    equation: () => inEquation,
    circuit: () => inCircuit,
    diagram: () => inDiagram,
    chemistry: () => inDiagram,
    freeBody: () => inFreeBody,
  };
  // Solo el número: cambia rara vez, aunque `active` se lea en cada tecla.
  const diagramLayers = $derived(diagramContext.active?.layers.length ?? 0);
  const ribbonTabs = $derived(
    ribbonTabSpecs({ diagramLayers })
      .filter((t) => !t.contextLabel || contextualVisible[t.id]?.())
      .map((t) => ({
        id: t.id,
        label: t.label,
        keytip: t.keytip,
        contextual: !!t.contextLabel,
        contextLabel: t.contextLabel,
      })),
  );
  $effect(() => {
    if (!ribbonTabs.some((t) => t.id === ribbonTab)) ribbonTab = "home";
  });
  // Un comando que pidió su pestaña (Insertar › Molécula, ADR-0114).
  $effect(() => {
    const wanted = ribbonRequest.tab;
    if (wanted && ribbonTabs.some((t) => t.id === wanted)) {
      ribbonTab = wanted;
      ribbonRequest.tab = null;
    }
  });
  let paletteOpen = $state(false);

  // Los grupos se construyen UNA vez desde la configuración declarativa:
  // los estados de cada botón son getters que se reevalúan solos (ver
  // commandAdapters.ts), sin rehacer la cinta en cada tecla.
  const groupsByTab = $derived(
    Object.fromEntries(
      ribbonTabSpecs({ diagramLayers }).map((t) => [
        t.id,
        buildRibbonGroups(t, (id) => commandRegistry.get(id)),
      ]),
    ) as Record<string, RibbonGroupDef[]>,
  );

  // Menú "Opciones de presentación de la cinta": comandos del registro.
  const ribbonDisplayOptions = [
    "view.ribbon.classic",
    "view.ribbon.simplified",
    "view.ribbon.collapsed",
  ].map((id) => toMenuItem(commandRegistry.get(id)!));
  $effect(() => trackMathContext());
  $effect(() => trackCircuitContext());
  $effect(() => trackDiagramContext());
  $effect(() => trackFreeBodyContext());

  // Título de ventana nativa estilo Windows: "Documento — Scientific Ink".
  // El icono de la barra de título nativa ya es la pluma (icon.ico) y la
  // barra sigue siendo la nativa (arrastrar, acoplar, maximizar intactos).
  $effect(() => {
    const doc = workspace.active;
    const title = doc ? `${doc.title}${doc.dirty ? " •" : ""} — Scientific Ink` : "Scientific Ink";
    if (typeof document !== "undefined") document.title = title;
    if (isTauri())
      void getCurrentWindow()
        .setTitle(title)
        .catch(() => {});
  });

  // Barra de acceso rápido (D04): comandos del mismo registro.
  const quickAccess: { id: string; icon: IconName }[] = [
    { id: "file.save", icon: "save" },
    { id: "edit.undo", icon: "undo" },
    { id: "edit.redo", icon: "redo" },
  ];
  function quickAccessDisabled(cmd: Parameters<typeof isCommandEnabled>[0]): boolean {
    // Depende del estado del editor (deshacer/rehacer, documento sucio).
    void activeEditorState.version;
    void workspace.active?.dirty;
    return !isCommandEnabled(cmd);
  }

  // M05 — zoom: medir el área de trabajo (para "Ajustar al ancho") y
  // Ctrl+rueda. Listener no pasivo a propósito: debe poder cancelar el
  // zoom propio del navegador/WebView2 (Svelte registra `onwheel` como
  // pasivo).
  let workspaceEl: HTMLElement | undefined = $state();
  $effect(() => {
    const el = workspaceEl;
    if (!el) return;
    const measure = () => (viewMetrics.workspaceWidth = el.clientWidth);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    let pending = 0;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey) || !workspace.active) return;
      e.preventDefault();
      // Una muesca = 10 puntos; los touchpads envían deltas pequeños y se
      // acumulan hasta completar una muesca.
      pending += -e.deltaY;
      const notches = Math.trunc(pending / 100);
      if (notches !== 0) {
        pending -= notches * 100;
        zoomWheel(notches);
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      observer.disconnect();
      el.removeEventListener("wheel", onWheel);
    };
  });

  let fileTabButton: HTMLButtonElement | undefined = $state();
  let wasBackstageOpen = false;
  $effect(() => {
    // Al cerrar la vista Archivo, el foco vuelve a la pestaña Archivo.
    const open = backstage.open;
    // Solo si el foco se perdió con ella (si una acción, p. ej. crear un
    // documento, ya lo llevó a la página, se respeta).
    if (wasBackstageOpen && !open) {
      const current = document.activeElement;
      const lost = !current || current === document.body || !current.isConnected;
      if (lost) fileTabButton?.focus();
    }
    wasBackstageOpen = open;
  });

  // D05 — F6 / Mayús+F6 recorren las zonas de la ventana, como en Office:
  // cinta → pestañas de documentos → navegación → página → inspector (sin
  // documentos: cinta → secciones de Inicio → contenido de Inicio). Así se
  // sale del editor sin tabular por todo. Solo zonas visibles.
  const FOCUSABLE =
    'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';
  function regionTargets(): HTMLElement[] {
    const q = (sel: string) => document.querySelector<HTMLElement>(sel);
    const firstIn = (sel: string) => q(sel)?.querySelector<HTMLElement>(FOCUSABLE) ?? null;
    const candidates = [
      q('.app-shell [role="tablist"] [role="tab"][aria-selected="true"]'),
      q('.document-tabs .document-tab[tabindex="0"]'),
      firstIn(".nav-pane"),
      q(".editor-slot.active .tiptap"),
      firstIn(".inspector"),
      q(".backstage:not(.overlay) .bs-item[aria-current='page']"),
      firstIn(".backstage:not(.overlay) .bs-main"),
    ];
    return candidates.filter((el): el is HTMLElement => !!el && el.offsetParent !== null);
  }
  const REGION_ROOTS =
    ".ribbon, .document-tabs-bar, .nav-pane, .editor-slot, .inspector, .bs-nav, .bs-main";
  function cycleRegion(backwards: boolean) {
    const targets = regionTargets();
    if (targets.length === 0) return;
    const current = (document.activeElement as HTMLElement | null)?.closest(REGION_ROOTS);
    let i = targets.findIndex((t) => !!current && t.closest(REGION_ROOTS) === current);
    if (i === -1) i = backwards ? 0 : -1;
    const next = targets[(i + (backwards ? -1 : 1) + targets.length) % targets.length];
    next.focus();
  }

  function onKeydown(e: KeyboardEvent) {
    if (linkDialog.draft || figureDialogs.anyOpen) return;
    if (
      e.key === "F6" &&
      !e.ctrlKey &&
      !e.altKey &&
      !e.metaKey &&
      !(backstage.open && workspace.active)
    ) {
      e.preventDefault();
      cycleRegion(e.shiftKey);
      return;
    }
    // Con la vista Archivo abierta, el resto del shell está `inert`: sus
    // atajos (Ctrl+B, etc.) no deben actuar sobre el editor oculto.
    if (backstage.open && workspace.active) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      paletteOpen = true;
      return;
    }
    // Mientras el editor Tiptap tiene el foco, ProseMirror ya maneja estos
    // atajos puntuales de formato/deshacer por su propio keymap interno;
    // despacharlos también aquí ejecutaría el comando dos veces para el
    // mismo evento (p. ej. negrita se activa y se desactiva en el mismo
    // Ctrl+B). Todo lo demás (Ctrl+S, Ctrl+O, Ctrl+K, atajos de vista...)
    // sí debe seguir funcionando mientras se escribe, así que esto NO
    // bloquea el despacho completo con el editor enfocado, solo estas
    // combinaciones específicas.
    const editorOwnsKey =
      activeEditorState.editor?.isFocused &&
      (e.ctrlKey || e.metaKey) &&
      ["b", "i", "u", "z", "y"].includes(e.key.toLowerCase());
    if (editorOwnsKey) return;
    dispatchShortcut(e);
  }
</script>

<svelte:window
  onkeydown={onKeydown}
  onresize={() => shellLayout.setViewportWidth(window.innerWidth)}
/>

<div class="app-shell">
  <!-- Con la vista Archivo abierta, todo lo de debajo queda `inert` (ni
       foco, ni clic, ni árbol de accesibilidad), pero NO se desmonta: los
       editores conservan su historial de deshacer. -->
  <div class="app-shell-content" inert={backstage.open && !!workspace.active}>
    <CollapsibleRibbon
      tabs={ribbonTabs}
      {groupsByTab}
      bind:active={ribbonTab}
      bind:displayMode={ribbonPrefs.mode}
      displayOptions={ribbonDisplayOptions}
    >
      {#snippet leading()}
        <button
          type="button"
          class="file-tab"
          bind:this={fileTabButton}
          aria-haspopup="dialog"
          data-keytip={m.ribbon.keytips.file}
          onclick={() => commandRegistry.get("app.fileView")?.execute()}>{m.backstage.file}</button
        >
      {/snippet}
      {#snippet trailing()}
        <div class="quick-access" role="toolbar" aria-label={m.ribbon.quickAccessBar}>
          {#each quickAccess as qa, i (qa.id)}
            {@const cmd = commandRegistry.get(qa.id)}
            {#if cmd}
              <IconButton
                label={m.ribbon.quickAccess(cmd.label, displayShortcut(cmd.shortcut))}
                size="sm"
                disabled={quickAccessDisabled(cmd)}
                keytip={String(i + 1)}
                onclick={() => cmd.execute()}
              >
                <Icon name={qa.icon} size={16} />
              </IconButton>
            {/if}
          {/each}
        </div>
      {/snippet}
    </CollapsibleRibbon>

    <NoticeBar />

    <!-- Sin documentos, la tira de pestañas solo diría "Sin documentos
         abiertos" (Inicio ya lo dice): se omite y deja ese alto al inicio. -->
    {#if workspace.documents.length > 0}
      <DocumentTabs />
    {/if}

    <div class="app-shell-body">
      {#if !shellLayout.navPaneCollapsed && workspace.active}
        <div class="app-shell-pane" style:width="{shellLayout.navPaneWidth}px">
          <NavigationPane />
        </div>
        <ResizeHandle
          bind:size={shellLayout.navPaneWidth}
          min={160}
          max={420}
          label={m.nav.resizeNav}
        />
      {/if}

      <div class="app-shell-workspace-wrap">
        <main class="app-shell-workspace" class:home={!workspace.active} bind:this={workspaceEl}>
          {#if workspace.active}
            <DocumentEditor />
          {:else}
            <!-- Pantalla de inicio (D04): la misma vista que Archivo, dentro del
               área de trabajo mientras no hay documentos. Los paneles de
               navegación e inspector no se muestran: estarían vacíos. -->
            <Backstage mode="home" />
          {/if}
        </main>
        <!-- Vista de dos páginas (ADR-0077): encima del área de trabajo, sin
           desplazarse con ella. -->
        {#if workspace.active}
          <SpreadView />
        {/if}
      </div>

      {#if !shellLayout.inspectorCollapsed && workspace.active}
        <ResizeHandle
          bind:size={shellLayout.inspectorWidth}
          min={200}
          max={420}
          reverse
          label={m.nav.resizeInspector}
        />
        <div class="app-shell-pane" style:width="{shellLayout.inspectorWidth}px">
          <PropertiesInspector />
        </div>
      {/if}
    </div>

    <StatusBar />
  </div>

  {#if backstage.open && workspace.active}
    <Backstage mode="file" />
  {/if}
</div>

<ConfirmCloseDialog />
{#if linkDialog.draft}
  <LinkDialog
    initialHref={linkDialog.draft.href}
    insertion={linkDialog.draft.from === linkDialog.draft.to}
  />
{/if}

{#if figureDialogs.saveDraft}
  <SaveFigureDialog
    figure={figureDialogs.saveDraft.figure}
    initialName={figureDialogs.saveDraft.name}
  />
{/if}
{#if figureDialogs.manageOpen}
  <ManageFiguresDialog />
{/if}
{#if figureDialogs.findTarget}
  <FindFigureDialog target={figureDialogs.findTarget} />
{/if}
{#if figureDialogs.styleDraft}
  <SaveStyleDialog
    style={figureDialogs.styleDraft.style}
    initialName={figureDialogs.styleDraft.name}
  />
{/if}
{#if figureDialogs.stylesOpen}
  <ManageStylesDialog />
{/if}

{#if publishCheckDialog.editor}
  <PublishCheckDialog />
{/if}
{#if crossRefDialog.editor}
  <CrossRefDialog />
{/if}
<SpellMenu />
<SynonymMenu />
{#if citationDialog.editor}
  <CitationDialog />
{/if}

<CommandPalette bind:open={paletteOpen} commands={toPaletteCommands(commandRegistry.list())} />
<FindReplaceBar />

<style>
  .app-shell {
    position: relative;
    height: 100vh;
    background: var(--surface-app);
    color: var(--text-primary);
  }
  .app-shell-content {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  /* Pestaña Archivo: abre una vista, no un panel de comandos — se marca
     con el acento de marca, como en Office. */
  .file-tab {
    height: 26px;
    margin-right: var(--space-2);
    padding: 0 var(--space-4);
    border: none;
    border-radius: var(--radius-sm);
    background: var(--accent-solid-bg);
    color: var(--text-on-accent);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-md);
    font-weight: var(--font-weight-medium);
    cursor: pointer;
  }
  .file-tab:hover {
    background: var(--accent-solid-bg-hover);
  }
  .quick-access {
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 0 var(--space-2);
    margin-right: var(--space-2);
    border-right: 1px solid var(--border-default);
  }
  .app-shell-body {
    flex: 1;
    display: flex;
    min-height: 0;
  }
  .app-shell-pane {
    flex-shrink: 0;
    overflow: hidden;
  }
  .app-shell-workspace-wrap {
    flex: 1;
    min-width: 0;
    display: flex;
    position: relative;
  }
  .app-shell-workspace {
    flex: 1;
    min-width: 0;
    background: var(--surface-document-workspace);
    display: flex;
    /* "safe center": con `center` a secas, una página más alta que el
       viewport (ver M05, pageFormat.ts) queda centrada "de más" y su parte
       superior se vuelve inalcanzable incluso haciendo scroll — una trampa
       conocida de flexbox+overflow. "safe" cae a alineación de inicio en
       cuanto el contenido no cabe, así todo sigue siendo alcanzable con
       scroll real. */
    align-items: safe center;
    justify-content: safe center;
    padding: var(--space-6);
    overflow: auto;
  }
  .app-shell-workspace.home {
    display: block;
    padding: 0;
    background: var(--surface-app);
  }
</style>
