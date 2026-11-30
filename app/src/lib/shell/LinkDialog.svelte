<script lang="ts">
  import { untrack } from "svelte";
  import { isTauri } from "@tauri-apps/api/core";
  import { openUrl } from "@tauri-apps/plugin-opener";
  import { m } from "$lib/i18n/index.svelte";
  import Button from "$lib/ui/Button.svelte";
  import Dialog from "$lib/ui/Dialog.svelte";
  import TextInput from "$lib/ui/TextInput.svelte";
  import { linkDialog } from "./linkDialogState.svelte";
  import { safeLinkAddress } from "./linkAddress";
  import { describeError, notices } from "./notices.svelte";

  let { initialHref, insertion }: { initialHref: string; insertion: boolean } = $props();
  let href = $state(untrack(() => initialHref));
  let label = $state("");
  let open = $state(true);
  const valid = $derived(safeLinkAddress(href));

  function save(remove = false) {
    if (!linkDialog.apply(href, label, remove)) {
      notices.reportError(m.link.changed);
    }
    linkDialog.close();
  }

  async function visit() {
    const address = safeLinkAddress(initialHref);
    if (!address) return;
    try {
      if (isTauri()) await openUrl(address);
      else window.open(address, "_blank", "noopener,noreferrer");
    } catch (error) {
      notices.reportError(describeError(error));
    }
  }
</script>

<Dialog bind:open title={m.link.title} onclose={() => linkDialog.close()}>
  <div class="link-fields">
    {#if insertion}
      <TextInput label={m.link.text} bind:value={label} />
    {/if}
    <TextInput label={m.link.address} bind:value={href} placeholder="https://" />
    <p class="link-hint">{m.link.hint}</p>
    <div class="link-actions">
      {#if initialHref}
        <Button onclick={() => void visit()}>{m.link.visit}</Button>
        <Button onclick={() => save(true)}>{m.link.remove}</Button>
      {/if}
      <Button onclick={() => linkDialog.close()}>{m.common.cancel}</Button>
      <Button variant="primary" disabled={!valid} onclick={() => save()}>{m.common.save}</Button>
    </div>
  </div>
</Dialog>

<style>
  .link-fields {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-width: min(400px, 65vw);
  }
  .link-hint {
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
    margin: 0;
  }
  .link-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--space-2);
  }
</style>
