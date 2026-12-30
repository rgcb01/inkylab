<script lang="ts">
  import { untrack } from "svelte";
  import { isTauri } from "@tauri-apps/api/core";
  import { openUrl } from "@tauri-apps/plugin-opener";
  import { m } from "$lib/i18n/index.svelte";
  import Button from "$lib/ui/Button.svelte";
  import Dialog from "$lib/ui/Dialog.svelte";
  import TextInput from "$lib/ui/TextInput.svelte";
  import Select from "$lib/ui/Select.svelte";
  import { linkDialog } from "./linkDialogState.svelte";
  import { internalLinkTarget, safeLinkAddress } from "./linkAddress";
  import { goToLinkTarget, linkTargets } from "./internalLinks";
  import { activeEditorState } from "./activeEditorState.svelte";
  import { describeError, notices } from "./notices.svelte";

  let { initialHref, insertion }: { initialHref: string; insertion: boolean } = $props();
  // A dónde lleva (ADR-0071): una dirección web o de correo, o un lugar
  // de este documento (un título, una figura, una tabla, una ecuación).
  const initialTarget = untrack(() => internalLinkTarget(initialHref));
  let kind = $state<"web" | "doc">(initialTarget ? "doc" : "web");
  const kindOptions = $derived([
    { value: "web", label: m.internalLink.web },
    { value: "doc", label: m.internalLink.doc },
  ]);
  let webHref = $state(untrack(() => (initialTarget ? "" : initialHref)));
  let target = $state(untrack(() => initialTarget ?? ""));
  const targets = $derived.by(() => {
    void activeEditorState.version;
    const editor = activeEditorState.editor;
    return editor ? linkTargets(editor.state) : [];
  });
  $effect(() => {
    if (kind === "doc" && !targets.some((t) => t.value === target))
      target = targets[0]?.value ?? "";
  });
  const href = $derived(kind === "doc" ? (target ? `#${target}` : "") : webHref);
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
    if (initialTarget) {
      const view = activeEditorState.editor?.view;
      linkDialog.close();
      if (view && !goToLinkTarget(view, initialTarget)) notices.reportError(m.internalLink.broken);
      return;
    }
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
    <Select label={m.internalLink.kind} options={kindOptions} bind:value={kind} />
    {#if kind === "doc"}
      {#if targets.length}
        <Select label={m.internalLink.target} options={targets} bind:value={target} />
      {/if}
      <p class="link-hint">{targets.length ? m.internalLink.hint : m.internalLink.none}</p>
    {:else}
      <TextInput label={m.link.address} bind:value={webHref} placeholder="https://" />
      <p class="link-hint">{m.link.hint}</p>
    {/if}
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
