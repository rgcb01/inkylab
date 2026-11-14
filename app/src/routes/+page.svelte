<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";

  let schemaVersion = $state<number | null>(null);
  let error = $state<string | null>(null);

  async function loadSchemaVersion() {
    try {
      schemaVersion = await invoke<number>("file_schema_version");
    } catch (e) {
      error = String(e);
    }
  }

  loadSchemaVersion();
</script>

<!--
  Placeholder de M01 (fundación del repositorio). El shell de aplicación real
  (ribbon, paneles, workspace de documento) se construye en M02/M03 — ver
  docs/ROADMAP.md y la skill professional-desktop-ui. Esta pantalla solo
  demuestra que el frontend consume de verdad el core de Rust.
-->
<main>
  <p>Engineering Notebook — fundación del repositorio (M01)</p>
  {#if error}
    <p role="alert">Error llamando al core: {error}</p>
  {:else if schemaVersion !== null}
    <p>Versión de esquema de archivo (desde engineering-core): {schemaVersion}</p>
  {:else}
    <p>Cargando…</p>
  {/if}
</main>

<style>
  :root {
    font-family: system-ui, "Segoe UI", sans-serif;
    font-size: 14px;
    color: #1a1a1a;
    background-color: #f3f3f3;
  }

  main {
    padding: 2rem;
  }

  @media (prefers-color-scheme: dark) {
    :root {
      color: #e6e6e6;
      background-color: #1e1e1e;
    }
  }
</style>
