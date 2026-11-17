<script lang="ts">
  import CollapsibleRibbon from "$lib/ribbon/CollapsibleRibbon.svelte";
  import ResizeHandle from "$lib/ui/ResizeHandle.svelte";
  import CommandPalette from "$lib/ui/CommandPalette.svelte";
  import DocumentTabs from "./DocumentTabs.svelte";
  import NavigationPane from "./NavigationPane.svelte";
  import PropertiesInspector from "./PropertiesInspector.svelte";
  import StatusBar from "./StatusBar.svelte";
  import DocumentEditor from "./DocumentEditor.svelte";
  import { workspace } from "./workspaceState.svelte";
  import { shellLayout } from "./shellLayoutState.svelte";
  import { activeEditorState } from "./activeEditorState.svelte";
  import { commandRegistry } from "../commands/commandRegistry.svelte";
  import { dispatchShortcut } from "../commands/shortcutDispatcher";
  import { registerAppCommands } from "./appCommands";
  import { toRibbonCommand, toPaletteCommands } from "./commandAdapters";
  import { startAutosave, stopAutosave } from "./autosave";
  import { recoverUnsavedDocuments } from "./crashRecovery";
  import ConfirmCloseDialog from "./ConfirmCloseDialog.svelte";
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
        notices.reportError(
          "No se cerró la aplicación porque algunos cambios no se pudieron guardar (ver avisos). " +
            "Vuelve a cerrar para salir de todos modos.",
        );
      }
    });
  }

  let ribbonTab = $state("home");

  // Pestaña contextual "Tabla" (como "Disposición de tabla" en Word):
  // aparece con el cursor en una tabla, sin robar la pestaña actual; si
  // estaba activa y el cursor sale de la tabla, se vuelve a Inicio.
  const inTable = $derived.by(() => {
    void activeEditorState.version;
    return activeEditorState.editor?.isActive("table") ?? false;
  });
  const ribbonTabs = $derived([
    // Teclas de acceso (Alt + letra): A es la pestaña Archivo; 1–3, la
    // barra de acceso rápido (ver RIBBON_SPEC.md §Teclas de acceso).
    { id: "home", label: "Inicio", keytip: "I" },
    { id: "insert", label: "Insertar", keytip: "N" },
    { id: "view", label: "Vista", keytip: "V" },
    ...(inTable
      ? [
          {
            id: "table",
            label: "Tabla",
            contextual: true,
            contextLabel: "Herramientas de tabla",
            keytip: "T",
          },
        ]
      : []),
  ]);
  $effect(() => {
    if (ribbonTab === "table" && !inTable) ribbonTab = "home";
  });
  let paletteOpen = $state(false);

  const groupsByTab = $derived.by((): Record<string, RibbonGroupDef[]> => {
    const doc = (id: string) => commandRegistry.get(id);
    // Se lee version aquí (sin usarla) para que este $derived vuelva a
    // evaluarse en cada transacción del editor activo — si no, los
    // comandos de formato quedarían con el `checked`/`isEnabled` de la
    // última vez que cambió algo del registro, no de la selección actual.
    void activeEditorState.version;
    return {
      home: [
        {
          id: "document",
          label: "Documento",
          priority: 10,
          commands: [
            toRibbonCommand(doc("doc.new")!, { size: "large" }),
            toRibbonCommand(doc("file.open")!, { size: "large" }),
            toRibbonCommand(doc("doc.close")!, { size: "small" }),
          ],
        },
        {
          // "Guardado", no "Archivo": "Archivo" es la pestaña que abre la
          // vista Archivo (D04); dos controles con el mismo nombre serían
          // ambiguos para el usuario y para el lector de pantalla.
          id: "file",
          label: "Guardado",
          priority: 5,
          commands: [
            toRibbonCommand(doc("file.save")!, { size: "large" }),
            toRibbonCommand(doc("file.saveAs")!, { size: "small" }),
          ],
        },
        {
          id: "edit",
          label: "Edición",
          priority: 9,
          commands: [toRibbonCommand(doc("edit.undo")!), toRibbonCommand(doc("edit.redo")!)],
        },
        {
          id: "font",
          label: "Fuente",
          priority: 8,
          commands: [
            toRibbonCommand(doc("format.bold")!),
            toRibbonCommand(doc("format.italic")!),
            toRibbonCommand(doc("format.underline")!),
          ],
        },
        {
          id: "paragraph",
          label: "Párrafo",
          priority: 7,
          commands: [
            toRibbonCommand(doc("format.paragraph")!),
            toRibbonCommand(doc("format.heading1")!),
            toRibbonCommand(doc("format.heading2")!),
            toRibbonCommand(doc("format.heading3")!),
            toRibbonCommand(doc("format.bulletList")!),
            toRibbonCommand(doc("format.orderedList")!),
            toRibbonCommand(doc("format.blockquote")!),
          ],
        },
      ],
      // Pestaña Insertar propia (antes un grupo apretado en Inicio).
      insert: [
        {
          id: "insert-math",
          label: "Ecuaciones",
          priority: 10,
          commands: [
            toRibbonCommand(doc("insert.equation")!, { size: "large" }),
            toRibbonCommand(doc("insert.equationBlock")!, { size: "large" }),
          ],
        },
        {
          id: "insert-tables",
          label: "Tablas",
          priority: 9,
          commands: [toRibbonCommand(doc("insert.table")!, { size: "large" })],
        },
        {
          id: "insert-calc",
          label: "Cálculo",
          priority: 8,
          commands: [toRibbonCommand(doc("insert.calculation")!, { size: "large" })],
        },
        {
          id: "insert-pages",
          label: "Páginas",
          priority: 7,
          commands: [toRibbonCommand(doc("insert.pageBreak")!, { size: "large" })],
        },
      ],
      // Contextual: solo existe en la tira mientras el cursor está en una
      // tabla (ver `ribbonTabs`).
      table: [
        {
          id: "table-rows",
          label: "Filas y columnas",
          priority: 10,
          commands: [
            toRibbonCommand(doc("table.addRowBefore")!),
            toRibbonCommand(doc("table.addRowAfter")!),
            toRibbonCommand(doc("table.addColumnBefore")!),
            toRibbonCommand(doc("table.addColumnAfter")!),
          ],
        },
        {
          id: "table-merge",
          label: "Combinar",
          priority: 9,
          commands: [
            toRibbonCommand(doc("table.mergeCells")!, { size: "large" }),
            toRibbonCommand(doc("table.splitCell")!, { size: "large" }),
          ],
        },
        {
          id: "table-delete",
          label: "Eliminar",
          priority: 8,
          commands: [
            {
              id: "table.delete",
              kind: "dropdown",
              label: "Eliminar",
              icon: "delete",
              size: "large",
              items: ["table.deleteRow", "table.deleteColumn", "table.deleteTable"].map((id) => {
                const c = doc(id)!;
                return {
                  id,
                  label: c.label,
                  disabled: !isCommandEnabled(c),
                  onSelect: c.execute,
                };
              }),
            },
          ],
        },
      ],
      view: [
        {
          id: "panels",
          label: "Paneles",
          priority: 10,
          commands: [
            toRibbonCommand(doc("view.toggleNavPane")!),
            toRibbonCommand(doc("view.toggleInspector")!),
          ],
        },
        {
          id: "zoom",
          label: "Zoom",
          priority: 8,
          commands: [
            toRibbonCommand(doc("view.zoomIn")!),
            toRibbonCommand(doc("view.zoomOut")!),
            toRibbonCommand(doc("view.zoomReset")!),
            toRibbonCommand(doc("view.fitWidth")!, { size: "large" }),
          ],
        },
        {
          id: "appearance",
          label: "Apariencia",
          priority: 5,
          commands: [toRibbonCommand(doc("view.toggleTheme")!)],
        },
      ],
    };
  });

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
      ["b", "i", "u", "z"].includes(e.key.toLowerCase());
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
    <CollapsibleRibbon tabs={ribbonTabs} {groupsByTab} bind:active={ribbonTab}>
      {#snippet leading()}
        <button
          type="button"
          class="file-tab"
          bind:this={fileTabButton}
          aria-haspopup="dialog"
          data-keytip="A"
          onclick={() => commandRegistry.get("app.fileView")?.execute()}>Archivo</button
        >
      {/snippet}
      {#snippet trailing()}
        <div class="quick-access" role="toolbar" aria-label="Barra de acceso rápido">
          {#each quickAccess as qa, i (qa.id)}
            {@const cmd = commandRegistry.get(qa.id)}
            {#if cmd}
              <IconButton
                label={`${cmd.label} (acceso rápido)${cmd.shortcut ? ` — ${cmd.shortcut}` : ""}`}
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
        <ResizeHandle bind:size={shellLayout.navPaneWidth} min={160} max={420} />
      {/if}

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

      {#if !shellLayout.inspectorCollapsed && workspace.active}
        <ResizeHandle bind:size={shellLayout.inspectorWidth} min={200} max={420} />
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

<CommandPalette bind:open={paletteOpen} commands={toPaletteCommands(commandRegistry.list())} />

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
