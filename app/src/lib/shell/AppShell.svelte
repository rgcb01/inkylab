<script lang="ts">
  import CollapsibleRibbon from "$lib/ribbon/CollapsibleRibbon.svelte";
  import ResizeHandle from "$lib/ui/ResizeHandle.svelte";
  import Button from "$lib/ui/Button.svelte";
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
  import NoticeBar from "./NoticeBar.svelte";
  import { flushAllBeforeExit } from "./closeFlow.svelte";
  import { notices } from "./notices.svelte";
  import { isTauri } from "@tauri-apps/api/core";
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import type { RibbonGroupDef } from "$lib/ribbon/ribbonTypes";
  import { onDestroy } from "svelte";

  registerAppCommands();
  // Antes de arrancar el autoguardado: si quedaron borradores de un cierre
  // inesperado (o un cierre normal con documentos sin guardar), reabrirlos
  // como documentos reales (ver crashRecovery.ts). No bloquea el resto del
  // arranque del shell — se resuelve en segundo plano.
  void recoverUnsavedDocuments();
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
          id: "file",
          label: "Archivo",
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
        {
          id: "insert",
          label: "Insertar",
          priority: 4,
          commands: [
            toRibbonCommand(doc("insert.equation")!, { size: "large" }),
            toRibbonCommand(doc("insert.equationBlock")!),
            toRibbonCommand(doc("insert.table")!),
            toRibbonCommand(doc("insert.calculation")!),
          ],
        },
        {
          id: "table",
          label: "Celdas",
          priority: 3,
          commands: [
            toRibbonCommand(doc("table.mergeCells")!),
            toRibbonCommand(doc("table.splitCell")!),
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
          id: "appearance",
          label: "Apariencia",
          priority: 5,
          commands: [toRibbonCommand(doc("view.toggleTheme")!)],
        },
      ],
    };
  });

  function onKeydown(e: KeyboardEvent) {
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

<svelte:window onkeydown={onKeydown} />

<div class="app-shell">
  <CollapsibleRibbon
    tabs={[
      { id: "home", label: "Inicio" },
      { id: "view", label: "Vista" },
    ]}
    {groupsByTab}
    bind:active={ribbonTab}
  />

  <NoticeBar />

  <DocumentTabs />

  <div class="app-shell-body">
    {#if !shellLayout.navPaneCollapsed}
      <div class="app-shell-pane" style:width="{shellLayout.navPaneWidth}px">
        <NavigationPane />
      </div>
      <ResizeHandle bind:size={shellLayout.navPaneWidth} min={160} max={420} />
    {/if}

    <main class="app-shell-workspace">
      {#if workspace.active}
        <DocumentEditor />
      {:else}
        <div class="workspace-empty">
          <p>No hay ningún documento abierto.</p>
          <Button variant="primary" onclick={() => workspace.newDocument()}>
            Nuevo documento (Ctrl+N)
          </Button>
        </div>
      {/if}
    </main>

    {#if !shellLayout.inspectorCollapsed}
      <ResizeHandle bind:size={shellLayout.inspectorWidth} min={200} max={420} />
      <div class="app-shell-pane" style:width="{shellLayout.inspectorWidth}px">
        <PropertiesInspector />
      </div>
    {/if}
  </div>

  <StatusBar />
</div>

<ConfirmCloseDialog />

<CommandPalette bind:open={paletteOpen} commands={toPaletteCommands(commandRegistry.list())} />

<style>
  .app-shell {
    display: flex;
    flex-direction: column;
    height: 100vh;
    background: var(--surface-app);
    color: var(--text-primary);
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
  .workspace-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-4);
    color: var(--text-secondary);
  }
</style>
