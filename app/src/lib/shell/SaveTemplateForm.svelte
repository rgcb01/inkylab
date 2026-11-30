<script lang="ts">
  import { untrack } from "svelte";
  import { m } from "$lib/i18n/index.svelte";
  import TextInput from "$lib/ui/TextInput.svelte";
  import Button from "$lib/ui/Button.svelte";
  import Checkbox from "$lib/ui/Checkbox.svelte";
  import type { OpenDocument } from "./workspaceState.svelte";
  import { backstage } from "./backstageState.svelte";
  import { saveUserTemplate } from "./userTemplates";

  let { doc }: { doc: OpenDocument } = $props();
  let name = $state(untrack(() => doc.title.slice(0, 100)));
  let busy = $state(false);
  let includeContent = $state(false);
  let failed = $state(false);
  const valid = $derived(name.trim().length > 0 && name.trim().length <= 100);

  async function save() {
    if (busy || !valid) return;
    busy = true;
    failed = false;
    try {
      await saveUserTemplate(doc, name, includeContent);
      backstage.section = "new";
    } catch {
      failed = true;
    } finally {
      busy = false;
    }
  }
</script>

<section class="save-template" aria-label={m.userTemplates.save}>
  <h2>{m.userTemplates.save}</h2>
  <p>{m.userTemplates.saveHint}</p>
  <TextInput label={m.userTemplates.name} bind:value={name} disabled={busy} />
  <Checkbox label={m.userTemplates.includeContent} bind:checked={includeContent} disabled={busy} />
  <Button variant="primary" disabled={busy || !valid} onclick={() => void save()}>
    {m.userTemplates.save}
  </Button>
  {#if failed}<p role="alert">{m.userTemplates.storageError}</p>{/if}
</section>

<style>
  .save-template {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-3);
    margin-top: var(--space-6);
  }
  h2,
  p {
    margin: 0;
  }
  p {
    color: var(--text-secondary);
    max-width: 65ch;
  }
</style>
