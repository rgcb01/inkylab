<script lang="ts">
  import "../lib/styles/fonts";
  import "../lib/styles/tokens.css";
  import "../lib/styles/print.css";
  import "../lib/styles/forced-colors.css";

  let { children } = $props();
</script>

{@render children()}
