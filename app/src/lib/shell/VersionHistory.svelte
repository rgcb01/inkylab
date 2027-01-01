<script lang="ts">
  import { isTauri } from "@tauri-apps/api/core";
  import { m } from "../i18n/index.svelte";
  import Button from "../ui/Button.svelte";
  import { backstage } from "./backstageState.svelte";
  import { compareActiveWith } from "./compareRun";
  import { migratePayloadFields, type DocumentFilePayload } from "./documentPayload";
  import { notices, describeError } from "./notices.svelte";
  import { listVersions, readVersion, type VersionEntry } from "./versionHistory";
  import { workspace, type OpenDocument } from "./workspaceState.svelte";

  /**
   * Historial de versiones (ADR-0093) en Archivo › Información: las copias
   * que dejó cada guardado. «Abrir copia» la abre como documento nuevo sin
   * guardar; «Comparar» marca en el documento lo que cambió desde ella
   * (rechazar todo vuelve a ella).
   */

  let { doc }: { doc: OpenDocument } = $props();

  let versions = $state<VersionEntry[] | null>(null);
  const filePath = $derived(doc.filePath);

  // Se relee al abrir la vista y tras cada guardado (pasa a limpio).
  $effect(() => {
    const path = filePath;
    void doc.dirty;
    if (!path || !isTauri()) return;
    let stale = false;
    void listVersions(path).then((list) => {
      if (!stale) versions = list;
    });
    return () => {
      stale = true;
    };
  });

  const when = (d: Date) =>
    new Intl.DateTimeFormat(m.meta.intl, { dateStyle: "medium", timeStyle: "short" }).format(d);

  async function read(v: VersionEntry): Promise<string | null> {
    if (!filePath) return null;
    try {
      return await readVersion(filePath, v.name);
    } catch (e) {
      notices.reportError(m.notice.versionOpenFailed(describeError(e)));
      return null;
    }
  }

  async function openCopy(v: VersionEntry) {
    // Antes de abrir la copia: luego `doc` ya es ella (la activa).
    const sourceTitle = doc.title;
    const text = await read(v);
    if (text === null) return;
    let fields: ReturnType<typeof migratePayloadFields>;
    try {
      fields = migratePayloadFields(JSON.parse(text) as DocumentFilePayload);
    } catch (e) {
      notices.reportError(m.notice.versionOpenFailed(describeError(e)));
      return;
    }
    const copy = workspace.newDocument({
      content: fields.content,
      pageSize: fields.pageSize,
      margins: fields.margins,
      orientation: fields.orientation,
      headerFooter: fields.headerFooter,
      styleProfile: fields.styleProfile,
      styleOverrides: fields.styleOverrides,
      hyphenation: fields.hyphenation,
      sectionNumbers: fields.sectionNumbers,
      watermark: fields.watermark,
      lineNumbers: fields.lineNumbers,
    });
    // El de la lista (reactivo): `newDocument` devuelve el objeto sin
    // envolver y cambiarlo ahí no se vería en la pestaña.
    const shown = workspace.documents.find((d) => d.id === copy.id) ?? copy;
    shown.title = m.backstage.history.copyTitle(sourceTitle, when(v.date));
    shown.dirty = true;
    backstage.close();
  }

  async function compare(v: VersionEntry) {
    const id = doc.id;
    const text = await read(v);
    if (text === null) return;
    workspace.setActive(id);
    backstage.close();
    await compareActiveWith(text, v.name, {
      author: m.backstage.history.sinceVersion(when(v.date)),
      since: true,
    });
  }
</script>

<section class="bs-block" aria-labelledby="bs-history-title">
  <h2 id="bs-history-title">{m.backstage.history.title}</h2>
  <p class="bs-note">{m.backstage.history.note}</p>
  {#if !isTauri()}
    <p class="bs-note">{m.backstage.history.desktopOnly}</p>
  {:else if !filePath}
    <p class="bs-status">{m.backstage.history.notSaved}</p>
  {:else if versions && versions.length === 0}
    <p class="bs-status">{m.backstage.history.empty}</p>
  {:else if versions}
    <ul class="bs-history">
      {#each versions as v (v.name)}
        <li>
          <span class="bs-history-date">{when(v.date)}</span>
          <Button
            variant="default"
            aria-label={m.backstage.history.openLabel(when(v.date))}
            onclick={() => void openCopy(v)}>{m.backstage.history.open}</Button
          >
          <Button
            variant="default"
            aria-label={m.backstage.history.compareLabel(when(v.date))}
            onclick={() => void compare(v)}>{m.backstage.history.compare}</Button
          >
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  /* Como «Guardar como plantilla», que va debajo (los estilos de
     Backstage.svelte no llegan aquí). */
  .bs-block {
    margin-top: var(--space-6);
  }
  .bs-block h2 {
    margin: 0 0 var(--space-3);
  }
  .bs-note {
    margin: 0 0 var(--space-4);
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
    line-height: 1.45;
    max-width: 640px;
  }
  .bs-status {
    margin: 0;
    color: var(--text-secondary);
    font-size: var(--font-size-md);
  }
  .bs-history {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    max-width: 40rem;
  }
  .bs-history li {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }
  .bs-history-date {
    flex: 1;
    font-variant-numeric: tabular-nums;
  }
</style>
