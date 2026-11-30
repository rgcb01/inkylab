<script lang="ts">
  import { m } from "$lib/i18n/index.svelte";
  import Button from "$lib/ui/Button.svelte";
  import InspectorSection from "$lib/ui/InspectorSection.svelte";
  import PropertyField from "$lib/ui/PropertyField.svelte";
  import Select from "$lib/ui/Select.svelte";
  import { workspace, type OpenDocument } from "./workspaceState.svelte";
  import {
    STYLE_ROLES,
    STYLE_FIELDS,
    STYLE_OPTIONS,
    isStyleValue,
    type StyleRole,
    type StyleField,
  } from "./documentStyles";

  let { doc }: { doc: OpenDocument } = $props();
  let role = $state<StyleRole>("p");
  let open = $state(false);
  const roleOptions = $derived(
    STYLE_ROLES.map((value) => ({ value, label: m.documentStyles.roles[value] })),
  );
  const current = $derived(doc.styleOverrides[role] ?? {});

  function label(field: StyleField, value: string): string {
    if (field === "family" || field === "weight" || field === "color" || field === "align") {
      const names = m.documentStyles.values as Record<string, string>;
      return names[value] ?? value;
    }
    return field === "leading" ? value : `${value} pt`;
  }

  function setField(field: StyleField, value: string) {
    if (value && !isStyleValue(field, value)) return;
    if ((current[field] ?? "") === value) return;
    const next = { ...current };
    if (value) next[field] = value;
    else delete next[field];
    const overrides = { ...doc.styleOverrides };
    if (Object.keys(next).length) overrides[role] = next;
    else delete overrides[role];
    doc.styleOverrides = overrides;
    workspace.markChanged(doc);
  }

  function resetRole() {
    if (!doc.styleOverrides[role]) return;
    const overrides = { ...doc.styleOverrides };
    delete overrides[role];
    doc.styleOverrides = overrides;
    workspace.markChanged(doc);
  }
</script>

<InspectorSection title={m.documentStyles.customize} bind:open>
  <PropertyField label={m.documentStyles.role} for="style-role">
    <Select
      id="style-role"
      compact
      options={roleOptions}
      value={role}
      onchange={(event) => {
        const value = (event.target as HTMLSelectElement).value;
        if ((STYLE_ROLES as readonly string[]).includes(value)) role = value as StyleRole;
      }}
    />
  </PropertyField>
  {#each STYLE_FIELDS as field (field)}
    <PropertyField label={m.documentStyles.fields[field]} for={`style-field-${field}`}>
      <Select
        id={`style-field-${field}`}
        compact
        value={current[field] ?? ""}
        options={[
          { value: "", label: m.documentStyles.inherit },
          ...STYLE_OPTIONS[field].map((value) => ({ value, label: label(field, value) })),
        ]}
        onchange={(event) => setField(field, (event.target as HTMLSelectElement).value)}
      />
    </PropertyField>
  {/each}
  <Button size="sm" disabled={!doc.styleOverrides[role]} onclick={resetRole}>
    {m.documentStyles.reset}
  </Button>
  <p class="style-hint">{m.documentStyles.hint}</p>
</InspectorSection>

<style>
  .style-hint {
    margin: 0;
    font-size: var(--font-size-xs);
    color: var(--text-secondary);
  }
</style>
