<script lang="ts">
  import { onMount } from "svelte";
  import { m } from "$lib/i18n/index.svelte";
  import Button from "$lib/ui/Button.svelte";
  import { backstage } from "./backstageState.svelte";
  import {
    listUserTemplates,
    createFromUserTemplate,
    deleteUserTemplate,
    type UserTemplate,
  } from "./userTemplates";

  let templates = $state<UserTemplate[]>([]);
  let failed = $state(false);
  let loading = $state(true);
  let pending = $state<string | null>(null);
  let busy = $state(false);

  async function load() {
    loading = true;
    failed = false;
    try {
      templates = await listUserTemplates();
    } catch {
      failed = true;
    } finally {
      loading = false;
    }
  }

  onMount(() => {
    void load();
  });

  function create(template: UserTemplate) {
    try {
      createFromUserTemplate(template);
      backstage.close();
    } catch {
      failed = true;
    }
  }

  async function remove(id: string) {
    if (busy) return;
    busy = true;
    failed = false;
    try {
      await deleteUserTemplate(id);
      templates = templates.filter((template) => template.id !== id);
      pending = null;
    } catch {
      failed = true;
    } finally {
      busy = false;
    }
  }
</script>

{#if templates.length || failed}
  <section class="user-templates" aria-label={m.userTemplates.library}>
    <h2>{m.userTemplates.library}</h2>
    {#if failed}
      <p role="alert">{m.userTemplates.storageError}</p>
      <Button disabled={loading || busy} onclick={() => void load()}>{m.userTemplates.retry}</Button
      >
    {/if}
    <ul>
      {#each templates as template (template.id)}
        <li>
          <button class="template-name" type="button" onclick={() => create(template)}>
            {template.name}
          </button>
          {#if pending === template.id}
            <Button size="sm" disabled={busy} onclick={() => void remove(template.id)}>
              {m.userTemplates.confirmDelete}
            </Button>
            <Button size="sm" disabled={busy} onclick={() => (pending = null)}>
              {m.common.cancel}
            </Button>
          {:else}
            <Button
              size="sm"
              disabled={busy}
              aria-label={m.userTemplates.deleteName(template.name)}
              onclick={() => (pending = template.id)}>{m.userTemplates.delete}</Button
            >
          {/if}
        </li>
      {/each}
    </ul>
  </section>
{/if}

<style>
  .user-templates {
    margin-top: var(--space-4);
  }
  ul {
    list-style: none;
    padding: 0;
    margin: 0;
  }
  li {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--space-2);
    padding: var(--space-2) 0;
    border-bottom: 1px solid var(--border-subtle);
  }
  .template-name {
    flex: 1;
    min-width: 0;
    text-align: left;
    color: var(--text-primary);
    background: transparent;
    border: none;
    font: inherit;
    overflow-wrap: anywhere;
    cursor: pointer;
    padding: var(--space-2);
  }
  .template-name:hover {
    background: var(--state-hover-bg);
  }
</style>
