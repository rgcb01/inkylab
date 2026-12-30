<script lang="ts">
  import { m } from "$lib/i18n/index.svelte";
  import Button from "$lib/ui/Button.svelte";
  import Dialog from "$lib/ui/Dialog.svelte";
  import Select from "$lib/ui/Select.svelte";
  import { crossRefDialog } from "./crossRefDialogState.svelte";
  import { numberingOf, referenceLabel } from "./numbering";
  import { headingTargets } from "./pageRef";

  let open = $state(true);
  // Qué se escribe (ADR-0066): el número de lo citado («Figura 3.2») o el
  // número de la hoja donde está («12»).
  let insertWhat = $state<"number" | "page">("number");
  const whatOptions = $derived([
    { value: "number", label: m.pageRef.number },
    { value: "page", label: m.pageRef.page },
  ]);
  // Figuras, tablas y ecuaciones numeradas, en orden del documento; para
  // la página, también los títulos.
  const options = $derived.by(() => {
    const editor = crossRefDialog.editor;
    if (!editor) return [];
    const headings =
      insertWhat === "page"
        ? headingTargets(editor.state).map((h) => ({
            value: h.id,
            label: `${m.pageRef.heading} ${h.level}: ${h.text}`,
          }))
        : [];
    // Sin el alias del bloque de una ecuación por renglones (ADR-0058):
    // se ofrece cada renglón.
    return [...numberingOf(editor.state).entries()]
      .filter(([, n]) => !n.alias)
      .map(([id, n]) => ({
        value: id,
        label:
          n.kind === "equation"
            ? `${m.numbering.equation} ${referenceLabel(n)}${n.caption ? `: ${n.caption}` : ""}`
            : `${referenceLabel(n)}: ${n.caption}`,
      }))
      .concat(headings);
  });
  let choice = $state("");
  $effect(() => {
    if (!options.some((o) => o.value === choice)) choice = options[0]?.value ?? "";
  });
</script>

<Dialog bind:open title={m.numbering.dialogTitle} onclose={() => crossRefDialog.close()}>
  <div class="xref-fields">
    <Select label={m.pageRef.insert} options={whatOptions} bind:value={insertWhat} />
    <Select label={m.numbering.target} {options} bind:value={choice} />
    <p class="xref-hint">{insertWhat === "page" ? m.pageRef.hint : m.numbering.dialogHint}</p>
    <div class="xref-actions">
      <Button onclick={() => crossRefDialog.close()}>{m.common.cancel}</Button>
      <Button
        variant="primary"
        disabled={!choice}
        onclick={() => crossRefDialog.insert(choice, insertWhat === "page")}
        >{m.numbering.insert}</Button
      >
    </div>
  </div>
</Dialog>

<style>
  .xref-fields {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-width: min(440px, 70vw);
  }
  .xref-hint {
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
    margin: 0;
  }
  .xref-actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
  }
</style>
