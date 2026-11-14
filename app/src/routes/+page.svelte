<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import AppShell from "$lib/shell/AppShell.svelte";

  // Sanity check de IPC real con el core de Rust (ver M01); ya no se
  // muestra en pantalla — el shell real de la aplicación vive aquí desde
  // M03. Si falla, se ve en la consola de desarrollo.
  invoke<number>("file_schema_version").catch((e) =>
    console.error("No se pudo invocar file_schema_version:", e),
  );
</script>

<AppShell />
