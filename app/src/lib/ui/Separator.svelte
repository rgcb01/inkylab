<script lang="ts">
  let { orientation = "horizontal" }: { orientation?: "horizontal" | "vertical" } = $props();
</script>

<div
  class="separator separator-{orientation}"
  role="separator"
  aria-orientation={orientation}
></div>

<style>
  .separator {
    background-color: var(--border-subtle);
    flex-shrink: 0;
  }
  .separator-horizontal {
    width: 100%;
    height: 1px;
    margin: var(--space-2) 0;
  }
  .separator-vertical {
    width: 1px;
    height: 100%;
    margin: 0 var(--space-2);
  }
</style>
