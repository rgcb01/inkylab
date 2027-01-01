<!--
  Vista Archivo y pantalla de inicio (D04) — un solo componente:
  - mode="home": dentro del área de trabajo cuando no hay documentos.
  - mode="file": cubre la ventana (como el "Backstage" de Office), se abre
    con la pestaña Archivo y se cierra con "Volver al documento" o Escape.

  Todas las acciones de archivo pasan por el registro de comandos (los
  mismos que usan ribbon, atajos y paleta): nada se reimplementa aquí. No
  hay imprimir ni exportar porque la app todavía no los tiene.
-->
<script lang="ts">
  import { getNewDocumentMode, setNewDocumentMode, type NewDocumentMode } from "./newDocumentPref";
  import { getCommentAuthor, setCommentAuthor } from "./commentAuthor";
  import TextInput from "$lib/ui/TextInput.svelte";
  import { m, i18n, LOCALES, messagesFor, type Locale } from "$lib/i18n/index.svelte";
  import { onMount, tick } from "svelte";
  import { isTauri } from "@tauri-apps/api/core";
  import { Icon, type IconName } from "../icons";
  import Button from "$lib/ui/Button.svelte";
  import RadioButton from "$lib/ui/RadioButton.svelte";
  import RecentList from "./RecentList.svelte";
  import TemplateGallery from "./TemplateGallery.svelte";
  import VersionHistory from "./VersionHistory.svelte";
  import SaveTemplateForm from "./SaveTemplateForm.svelte";
  import { backstage, type BackstageSection } from "./backstageState.svelte";
  import { workspace } from "./workspaceState.svelte";
  import { activeEditorState } from "./activeEditorState.svelte";
  import { commandRegistry, isCommandEnabled } from "../commands/commandRegistry.svelte";
  import { clearRecentFiles, getRecentFiles, onRecentFilesChange } from "./recentFiles";
  import {
    saveDocumentAs,
    saveNewDocumentToPath,
    openRecentFile,
    isPersistenceAvailable,
  } from "./persistence";
  import { projectState } from "./projectState.svelte";
  import { createProject, projectNotebookPath, isProjectSupportAvailable } from "./projectFiles";
  import { open as openFolderDialog } from "@tauri-apps/plugin-dialog";
  import { notices, describeError } from "./notices.svelte";
  import { wordCount } from "./documentInsights";
  import { PAGE_SIZES, MARGIN_PRESETS } from "./pageFormat";
  import { AUTOSAVE_INTERVAL_MS } from "./autosave";
  import { getTheme, setTheme, type Theme } from "../theme";

  let { mode }: { mode: "home" | "file" } = $props();

  const QUILL_BODY =
    "M82 8 C56 10 33 23 23 43 C19 51 19 59 22 66 L10 86 Q8 89 11 91 Q13 92 15 89 L29 70 C44 67 55 59 63 49 L51 52 L69 40 C76 28 80 16 82 8 Z";
  const QUILL_SHAFT = "M30 65 Q49 40 73 18";
  const maskId = `bs-quill-shaft-${Math.random().toString(36).slice(2, 8)}`;

  type NavItem =
    | { kind: "section"; id: BackstageSection; label: string; icon: IconName }
    | { kind: "command"; commandId: string; label: string; icon: IconName };

  const hasDoc = $derived(!!workspace.active);
  const recoveredDocs = $derived(workspace.documents.filter((d) => d.recovered && !d.filePath));

  const primaryItems = $derived<NavItem[]>([
    { kind: "section", id: "home", label: m.backstage.nav.home, icon: "home" },
    { kind: "section", id: "new", label: m.backstage.nav.new, icon: "newDocument" },
    { kind: "section", id: "open", label: m.backstage.nav.open, icon: "openDocument" },
    {
      kind: "command",
      commandId: "file.importDocx",
      label: m.backstage.nav.importDocx,
      icon: "importDocx",
    },
    { kind: "section", id: "recent", label: m.backstage.nav.recent, icon: "recent" },
    ...(mode === "file" && hasDoc
      ? ([
          { kind: "section", id: "info", label: m.backstage.nav.info, icon: "documentInfo" },
          { kind: "command", commandId: "file.save", label: m.backstage.nav.save, icon: "save" },
          {
            kind: "command",
            commandId: "file.saveAs",
            label: m.backstage.nav.saveAs,
            icon: "saveAs",
          },
          { kind: "command", commandId: "file.print", label: m.backstage.nav.print, icon: "print" },
          {
            kind: "command",
            commandId: "file.exportPdf",
            label: m.backstage.nav.exportPdf,
            icon: "exportPdf",
          },
          {
            kind: "command",
            commandId: "file.exportDocx",
            label: m.backstage.nav.exportDocx,
            icon: "exportDocx",
          },
          {
            kind: "command",
            commandId: "file.exportLatex",
            label: m.backstage.nav.exportLatex,
            icon: "exportLatex",
          },
          {
            kind: "command",
            commandId: "file.exportHtml",
            label: m.backstage.nav.exportHtml,
            icon: "exportHtml",
          },
          {
            kind: "command",
            commandId: "file.exportEpub",
            label: m.backstage.nav.exportEpub,
            icon: "exportEpub",
          },
          { kind: "command", commandId: "doc.close", label: m.backstage.nav.close, icon: "close" },
        ] satisfies NavItem[])
      : []),
    { kind: "section", id: "recovery", label: m.backstage.nav.recovery, icon: "recovery" },
    { kind: "section", id: "project", label: m.backstage.nav.project, icon: "project" },
  ]);
  const secondaryItems = $derived<NavItem[]>([
    { kind: "section", id: "settings", label: m.backstage.nav.settings, icon: "settings" },
    { kind: "section", id: "about", label: m.backstage.nav.about, icon: "about" },
  ]);

  // La sección "info" no existe sin documento (p. ej. tras cerrar el último).
  const section = $derived<BackstageSection>(
    backstage.section === "info" && !hasDoc ? "home" : backstage.section,
  );

  function runCommand(id: string) {
    const cmd = commandRegistry.get(id);
    if (!cmd || !isCommandEnabled(cmd)) return;
    cmd.execute();
    backstage.close();
  }
  function commandEnabled(id: string) {
    const cmd = commandRegistry.get(id);
    return !!cmd && isCommandEnabled(cmd);
  }

  // Navegación por flechas dentro de la barra lateral (además de Tab).
  let navEl: HTMLElement | undefined = $state();
  function onNavKeydown(e: KeyboardEvent) {
    if (!navEl || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
    const items = [...navEl.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length];
    next?.focus();
    e.preventDefault();
  }

  function onWindowKeydown(e: KeyboardEvent) {
    if (mode === "file" && e.key === "Escape" && !e.defaultPrevented) {
      e.preventDefault();
      backstage.close();
    }
  }

  onMount(async () => {
    if (mode === "file") {
      await tick();
      navEl?.querySelector<HTMLButtonElement>("[aria-current='page']")?.focus();
    }
  });

  // Configuración real: tema (el único ajuste que existe hoy).
  let theme = $state<Theme>(getTheme());
  $effect(() => {
    if (theme !== getTheme()) setTheme(theme);
  });
  // Qué abre «Nuevo documento» (newDocumentPref.ts).
  let newDocMode = $state<NewDocumentMode>(getNewDocumentMode());
  $effect(() => {
    if (newDocMode !== getNewDocumentMode()) setNewDocumentMode(newDocMode);
  });
  // Idioma de la interfaz (ADR-0009): se aplica al instante y se recuerda.
  let language = $state<Locale>(i18n.locale);
  $effect(() => {
    i18n.locale = language;
  });
  let recentCount = $state(getRecentFiles().length);
  const stopRecents = onRecentFilesChange(() => (recentCount = getRecentFiles().length));
  $effect(() => stopRecents);

  let appVersion = $state<string | undefined>(undefined);
  onMount(async () => {
    if (isTauri()) {
      const { getVersion } = await import("@tauri-apps/api/app");
      appVersion = await getVersion();
    }
  });

  const words = $derived.by(() => {
    void activeEditorState.version;
    return activeEditorState.editor ? wordCount(activeEditorState.editor) : 0;
  });
  const numberFormat = $derived(new Intl.NumberFormat(m.meta.intl));

  // Proyecto (ADR-0008 §4), primera porción: ver projectFiles.ts/projectState.svelte.ts.
  function folderName(path: string): string {
    return path.split(/[\\/]/).filter(Boolean).pop() ?? path;
  }
  async function pickProjectFolder(): Promise<string | undefined> {
    try {
      const picked = await openFolderDialog({ directory: true });
      return typeof picked === "string" ? picked : undefined;
    } catch (e) {
      notices.reportError(m.notice.projectFolderDialogFailed(describeError(e)));
      return undefined;
    }
  }
  async function onNewProject() {
    const folder = await pickProjectFolder();
    if (!folder) return;
    if (await createProject(folder, folderName(folder))) await projectState.openFolder(folder);
  }
  async function onOpenProject() {
    const folder = await pickProjectFolder();
    if (folder) await projectState.openFolder(folder);
  }
  async function onNewNotebook() {
    const project = projectState.current;
    if (!project) return;
    const title = m.backstage.project.untitledNotebook(project.notebooks.length + 1);
    const doc = workspace.newDocument();
    doc.title = title;
    const path = await projectNotebookPath(project.folder, title);
    if (await saveNewDocumentToPath(doc, path)) {
      await projectState.refreshNotebooks();
      backstage.close();
    }
  }
  async function onOpenNotebook(path: string) {
    if (await openRecentFile(path)) backstage.close();
  }
</script>

<svelte:window onkeydown={onWindowKeydown} />

<div
  class="backstage"
  class:overlay={mode === "file"}
  role={mode === "file" ? "dialog" : "region"}
  aria-modal={mode === "file" ? "true" : undefined}
  aria-label={mode === "file" ? m.backstage.file : m.backstage.home}
  data-home-ready={mode === "home" && backstage.startupRecoveryDone ? "" : undefined}
>
  <nav class="bs-nav" aria-label={m.backstage.sections} bind:this={navEl}>
    <div class="bs-brand">
      <svg class="bs-quill" viewBox="0 0 92 100" aria-hidden="true">
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="92" height="100">
          <rect width="92" height="100" fill="#fff" />
          <path
            d={QUILL_SHAFT}
            stroke="#000"
            stroke-width="2.2"
            stroke-linecap="round"
            fill="none"
          />
        </mask>
        <path d={QUILL_BODY} fill="currentColor" mask={`url(#${maskId})`} />
      </svg>
      <span class="bs-wordmark">Scientific Ink</span>
    </div>

    {#if mode === "file"}
      <button
        type="button"
        class="bs-item bs-back"
        onclick={() => backstage.close()}
        onkeydown={onNavKeydown}
      >
        <Icon name="arrowLeft" size={20} />
        <span>{m.backstage.back}</span>
      </button>
    {/if}

    {#snippet navItem(item: NavItem)}
      {#if item.kind === "section"}
        <button
          type="button"
          class="bs-item"
          aria-current={section === item.id ? "page" : undefined}
          onclick={() => (backstage.section = item.id)}
          onkeydown={onNavKeydown}
        >
          <Icon name={item.icon} size={20} />
          <span>{item.label}</span>
        </button>
      {:else}
        <button
          type="button"
          class="bs-item"
          disabled={!commandEnabled(item.commandId)}
          title={commandRegistry.get(item.commandId)?.disabledReason?.()}
          onclick={() => runCommand(item.commandId)}
          onkeydown={onNavKeydown}
        >
          <Icon name={item.icon} size={20} />
          <span>{item.label}</span>
        </button>
      {/if}
    {/snippet}

    <ul class="bs-list">
      {#each primaryItems as item (item.label)}
        <li>{@render navItem(item)}</li>
      {/each}
    </ul>
    <ul class="bs-list bs-list-bottom">
      {#each secondaryItems as item (item.label)}
        <li>{@render navItem(item)}</li>
      {/each}
    </ul>
  </nav>

  <div class="bs-main">
    {#if section === "home"}
      <header class="bs-header">
        <h1>{m.backstage.nav.home}</h1>
        {#if !hasDoc}<p class="bs-status">{m.backstage.noDocument}</p>{/if}
      </header>
      <section class="bs-block" aria-labelledby="bs-home-new">
        <h2 id="bs-home-new">{m.backstage.nav.new}</h2>
        <TemplateGallery />
      </section>
      <section class="bs-block" aria-labelledby="bs-home-recent">
        <div class="bs-block-head">
          <h2 id="bs-home-recent">{m.backstage.nav.recent}</h2>
          <button type="button" class="bs-link" onclick={() => (backstage.section = "recent")}
            >{m.backstage.seeAll}</button
          >
        </div>
        <RecentList limit={8} onOpened={() => backstage.close()} />
      </section>
    {:else if section === "new"}
      <header class="bs-header"><h1>{m.backstage.nav.new}</h1></header>
      <TemplateGallery />
      <p class="bs-note">{m.backstage.templatesNote}</p>
    {:else if section === "open"}
      <header class="bs-header"><h1>{m.backstage.nav.open}</h1></header>
      <div class="bs-actions">
        <Button
          variant="primary"
          disabled={!commandEnabled("file.open")}
          onclick={() => runCommand("file.open")}>{m.backstage.browse}</Button
        >
        {#if !isPersistenceAvailable()}
          <span class="bs-note">{m.common.desktopOnlySentence}</span>
        {/if}
      </div>
      <section class="bs-block" aria-labelledby="bs-open-recent">
        <h2 id="bs-open-recent">{m.backstage.nav.recent}</h2>
        <RecentList onOpened={() => backstage.close()} />
      </section>
    {:else if section === "recent"}
      <header class="bs-header"><h1>{m.backstage.nav.recent}</h1></header>
      <p class="bs-note">{m.backstage.recentNote}</p>
      <RecentList onOpened={() => backstage.close()} />
    {:else if section === "info" && workspace.active}
      {@const doc = workspace.active}
      <header class="bs-header"><h1>{m.backstage.nav.info}</h1></header>
      <dl class="bs-props">
        <dt>{m.backstage.info.title}</dt>
        <dd>{doc.title}</dd>
        <dt>{m.backstage.info.location}</dt>
        <dd class:mono={!!doc.filePath}>{doc.filePath ?? m.common.notOnDisk}</dd>
        <dt>{m.backstage.info.state}</dt>
        <dd>{doc.dirty ? m.common.unsavedChanges : m.common.noChanges}</dd>
        <dt>{m.backstage.info.words}</dt>
        <dd>{numberFormat.format(words)}</dd>
        <dt>{m.backstage.info.page}</dt>
        <dd>
          {m.backstage.info.pageFormat(
            PAGE_SIZES[doc.pageSize].label,
            MARGIN_PRESETS[doc.margins].mm,
          )}
        </dd>
        {#if doc.recovered && !doc.filePath}
          <dt>{m.backstage.info.origin}</dt>
          <dd>{m.backstage.info.recovered}</dd>
        {/if}
      </dl>
      {#key doc.id}
        <VersionHistory {doc} />
        <SaveTemplateForm {doc} />
      {/key}
    {:else if section === "recovery"}
      <header class="bs-header"><h1>{m.backstage.nav.recovery}</h1></header>
      <p class="bs-note">{m.backstage.recoveryNote(AUTOSAVE_INTERVAL_MS / 1000)}</p>
      {#if !isTauri()}
        <p class="bs-note">{m.backstage.recoveryDesktopOnly}</p>
      {:else if recoveredDocs.length === 0}
        <p class="bs-status">{m.backstage.noRecovered}</p>
      {:else}
        <ul class="bs-recovery">
          {#each recoveredDocs as doc (doc.id)}
            <li>
              <span class="bs-recovery-title">{doc.title}</span>
              <Button
                variant="default"
                onclick={() => {
                  workspace.setActive(doc.id);
                  backstage.close();
                }}>{m.backstage.goToDocument}</Button
              >
              <Button variant="primary" onclick={() => void saveDocumentAs(doc)}
                >{m.backstage.saveAsEllipsis}</Button
              >
            </li>
          {/each}
        </ul>
      {/if}
    {:else if section === "project"}
      <header class="bs-header"><h1>{m.backstage.nav.project}</h1></header>
      <p class="bs-note">{m.backstage.project.intro}</p>
      {#if !isProjectSupportAvailable()}
        <p class="bs-note">{m.common.desktopOnlySentence}</p>
      {:else if !projectState.current}
        <div class="bs-actions">
          <Button variant="primary" onclick={() => void onNewProject()}
            >{m.backstage.project.newProject}</Button
          >
          <Button variant="default" onclick={() => void onOpenProject()}
            >{m.backstage.project.openProject}</Button
          >
        </div>
      {:else}
        {@const project = projectState.current}
        <dl class="bs-props">
          <dt>{m.backstage.info.title}</dt>
          <dd>{project.name}</dd>
          <dt>{m.backstage.project.folder}</dt>
          <dd class="mono">{project.folder}</dd>
        </dl>
        <div class="bs-actions">
          <Button variant="primary" onclick={() => void onNewNotebook()}
            >{m.backstage.project.newNotebook}</Button
          >
          <Button variant="default" onclick={() => projectState.close()}
            >{m.backstage.project.closeProject}</Button
          >
        </div>
        <section class="bs-block" aria-labelledby="bs-project-notebooks">
          <h2 id="bs-project-notebooks">{m.backstage.project.notebooks}</h2>
          {#if project.notebooks.length === 0}
            <p class="bs-status">{m.backstage.project.noNotebooks}</p>
          {:else}
            <ul class="bs-recovery">
              {#each project.notebooks as notebook (notebook.path)}
                <li>
                  <span class="bs-recovery-title">{notebook.name}</span>
                  <Button variant="default" onclick={() => void onOpenNotebook(notebook.path)}
                    >{m.backstage.nav.open}</Button
                  >
                </li>
              {/each}
            </ul>
          {/if}
        </section>
      {/if}
    {:else if section === "settings"}
      <header class="bs-header"><h1>{m.backstage.nav.settings}</h1></header>
      <fieldset class="bs-fieldset">
        <legend>{m.backstage.language}</legend>
        <div class="bs-radios">
          <!-- Cada idioma con su propio nombre (y su lang), como en Windows. -->
          {#each LOCALES as l (l)}
            <span lang={messagesFor(l).meta.htmlLang}>
              <RadioButton
                name="bs-language"
                value={l}
                label={messagesFor(l).meta.language}
                bind:group={language}
              />
            </span>
          {/each}
        </div>
        <p class="bs-note">{m.backstage.languageNote}</p>
      </fieldset>
      <fieldset class="bs-fieldset">
        <legend>{m.backstage.theme}</legend>
        <div class="bs-radios">
          <RadioButton
            name="bs-theme"
            value="light"
            label={m.backstage.themeLight}
            bind:group={theme}
          />
          <RadioButton
            name="bs-theme"
            value="dark"
            label={m.backstage.themeDark}
            bind:group={theme}
          />
        </div>
        <p class="bs-note">{m.backstage.themeNote}</p>
      </fieldset>
      <fieldset class="bs-fieldset">
        <legend>{m.backstage.recents}</legend>
        <div class="bs-actions">
          <Button variant="default" disabled={recentCount === 0} onclick={() => clearRecentFiles()}
            >{m.backstage.clearRecents}</Button
          >
          <span class="bs-note">{m.backstage.recentsCount(recentCount)}</span>
        </div>
      </fieldset>
      <fieldset class="bs-fieldset">
        <legend>{m.backstage.newDocuments}</legend>
        <div class="bs-radios">
          <RadioButton
            name="bs-new-documents"
            value="demo"
            label={m.backstage.newDocumentsDemo}
            bind:group={newDocMode}
          />
          <RadioButton
            name="bs-new-documents"
            value="blank"
            label={m.backstage.newDocumentsBlank}
            bind:group={newDocMode}
          />
        </div>
        <p class="bs-note">{m.backstage.newDocumentsNote}</p>
      </fieldset>
      <fieldset class="bs-fieldset">
        <legend>{m.comments.authorSetting}</legend>
        <div class="bs-field">
          <TextInput
            id="bs-comment-author"
            label={m.comments.authorLabel}
            bind:value={() => getCommentAuthor(), (v) => setCommentAuthor(v)}
          />
        </div>
        <p class="bs-note">{m.comments.authorNote}</p>
      </fieldset>
      <fieldset class="bs-fieldset">
        <legend>{m.backstage.saving}</legend>
        <p class="bs-note">{m.backstage.savingNote(AUTOSAVE_INTERVAL_MS / 1000)}</p>
      </fieldset>
    {:else if section === "about"}
      <header class="bs-header"><h1>{m.backstage.nav.about}</h1></header>
      <div class="bs-about-brand">
        <svg class="bs-about-quill" viewBox="0 0 92 100" aria-hidden="true">
          <path d={QUILL_BODY} fill="currentColor" />
          <path
            d={QUILL_SHAFT}
            stroke="var(--surface-app)"
            stroke-width="2.2"
            stroke-linecap="round"
            fill="none"
          />
        </svg>
        <div>
          <p class="bs-about-name">Scientific Ink</p>
          <p class="bs-note">{m.backstage.aboutTagline}</p>
        </div>
      </div>
      <dl class="bs-props">
        <dt>{m.backstage.version}</dt>
        <dd>{appVersion ?? m.backstage.devVersion}</dd>
        <dt>{m.backstage.data}</dt>
        <dd>{m.backstage.dataText}</dd>
        <dt>{m.backstage.fonts}</dt>
        <dd>{m.backstage.fontsText}</dd>
        <dt>{m.backstage.icons}</dt>
        <dd>{m.backstage.iconsText}</dd>
        <dt>{m.backstage.components}</dt>
        <dd>{m.backstage.componentsText}</dd>
      </dl>
    {/if}
  </div>
</div>

<style>
  .backstage {
    display: flex;
    height: 100%;
    min-height: 0;
    background: var(--surface-app);
    color: var(--text-primary);
  }
  .backstage.overlay {
    position: absolute;
    inset: 0;
    z-index: var(--z-dialog);
  }
  .bs-nav {
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    width: 216px;
    padding: var(--space-4) 0 var(--space-3);
    background: var(--backstage-nav-bg);
    color: var(--backstage-nav-text);
    overflow-y: auto;
  }
  .bs-brand {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: 0 var(--space-5) var(--space-5);
  }
  .bs-quill {
    width: 22px;
    height: 24px;
    color: var(--backstage-nav-text);
  }
  .bs-wordmark {
    font-family: var(--font-family-document);
    font-weight: 600;
    font-size: 19px;
    letter-spacing: 0.012em;
  }
  .bs-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .bs-list-bottom {
    margin-top: auto;
    padding-top: var(--space-4);
  }
  .bs-item {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    height: 36px;
    padding: 0 var(--space-5);
    border: none;
    background: transparent;
    color: var(--backstage-nav-text);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-md);
    text-align: left;
    cursor: pointer;
  }
  .bs-item:hover:not(:disabled) {
    background: var(--backstage-nav-hover-bg);
  }
  .bs-item[aria-current="page"] {
    background: var(--backstage-nav-selected-bg);
    font-weight: var(--font-weight-medium);
  }
  .bs-item[aria-current="page"]::before {
    content: "";
    position: absolute;
    inset: 6px auto 6px 0;
    width: 3px;
    background: var(--backstage-nav-indicator);
  }
  .bs-item:disabled {
    color: var(--backstage-nav-text-muted);
    opacity: 0.75;
    cursor: not-allowed;
  }
  .bs-item:focus-visible {
    outline: 2px solid var(--backstage-nav-indicator);
    outline-offset: -2px;
  }
  .bs-back {
    margin-bottom: var(--space-3);
    border-bottom: 1px solid var(--backstage-nav-hover-bg);
  }
  .bs-main {
    flex: 1;
    min-width: 0;
    padding: var(--space-7) var(--space-8);
    overflow-y: auto;
  }
  .bs-main > :global(*) {
    max-width: 960px;
  }
  .bs-header {
    display: flex;
    align-items: baseline;
    gap: var(--space-5);
    margin-bottom: var(--space-5);
  }
  .bs-header h1 {
    margin: 0;
    font-size: 22px;
    font-weight: var(--font-weight-semibold);
  }
  .bs-status {
    margin: 0;
    color: var(--text-secondary);
    font-size: var(--font-size-md);
  }
  .bs-block {
    margin-bottom: var(--space-7);
  }
  .bs-block h2,
  .bs-block-head h2 {
    margin: 0 0 var(--space-3);
    font-size: var(--font-size-lg);
    font-weight: var(--font-weight-semibold);
  }
  .bs-block-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
  }
  .bs-link {
    border: none;
    background: none;
    padding: 0;
    color: var(--accent-default);
    font-family: var(--font-family-ui);
    font-size: var(--font-size-sm);
    cursor: pointer;
    text-decoration: underline;
    text-underline-offset: 2px;
  }
  .bs-field {
    max-width: 360px;
    margin-bottom: var(--space-2);
  }
  .bs-note {
    margin: 0 0 var(--space-4);
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
    line-height: 1.45;
    max-width: 640px;
  }
  .bs-actions {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    margin-bottom: var(--space-6);
  }
  .bs-actions .bs-note {
    margin: 0;
  }
  .bs-props {
    display: grid;
    grid-template-columns: 140px minmax(0, 1fr);
    gap: var(--space-3) var(--space-5);
    margin: 0;
    font-size: var(--font-size-md);
  }
  .bs-props dt {
    color: var(--text-secondary);
  }
  .bs-props dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .bs-props .mono {
    font-family: var(--font-family-mono);
    font-size: var(--font-size-sm);
  }
  .bs-recovery {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .bs-recovery li {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2) 0;
    border-bottom: 1px solid var(--border-subtle);
  }
  .bs-recovery-title {
    flex: 1;
    min-width: 0;
    font-weight: var(--font-weight-medium);
  }
  .bs-fieldset {
    margin: 0 0 var(--space-6);
    padding: 0;
    border: none;
  }
  .bs-fieldset legend {
    padding: 0;
    margin-bottom: var(--space-3);
    font-size: var(--font-size-lg);
    font-weight: var(--font-weight-semibold);
  }
  .bs-radios {
    display: flex;
    gap: var(--space-6);
    margin-bottom: var(--space-3);
  }
  .bs-about-brand {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    margin-bottom: var(--space-6);
  }
  .bs-about-quill {
    width: 44px;
    height: 48px;
    color: var(--accent-default);
  }
  .bs-about-name {
    margin: 0;
    font-family: var(--font-family-document);
    font-weight: 600;
    font-size: 28px;
    letter-spacing: 0.012em;
  }
  .bs-about-brand .bs-note {
    margin: 0;
  }
</style>
