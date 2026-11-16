<script lang="ts">
  import { toggleTheme, getTheme } from "$lib/theme";
  import Button from "$lib/ui/Button.svelte";
  import IconButton from "$lib/ui/IconButton.svelte";
  import ToggleButton from "$lib/ui/ToggleButton.svelte";
  import SplitButton from "$lib/ui/SplitButton.svelte";
  import Checkbox from "$lib/ui/Checkbox.svelte";
  import RadioButton from "$lib/ui/RadioButton.svelte";
  import TextInput from "$lib/ui/TextInput.svelte";
  import NumericInput from "$lib/ui/NumericInput.svelte";
  import Select from "$lib/ui/Select.svelte";
  import ComboBox from "$lib/ui/ComboBox.svelte";
  import DropdownMenu from "$lib/ui/DropdownMenu.svelte";
  import ContextMenu from "$lib/ui/ContextMenu.svelte";
  import Tooltip from "$lib/ui/Tooltip.svelte";
  import Tabs from "$lib/ui/Tabs.svelte";
  import TreeView, { type TreeNodeData } from "$lib/ui/TreeView.svelte";
  import Separator from "$lib/ui/Separator.svelte";
  import Dialog from "$lib/ui/Dialog.svelte";
  import ScrollArea from "$lib/ui/ScrollArea.svelte";
  import ResizeHandle from "$lib/ui/ResizeHandle.svelte";
  import ColorPicker from "$lib/ui/ColorPicker.svelte";
  import Slider from "$lib/ui/Slider.svelte";
  import CommandPalette from "$lib/ui/CommandPalette.svelte";
  import PropertyField from "$lib/ui/PropertyField.svelte";

  import CollapsibleRibbon from "$lib/ribbon/CollapsibleRibbon.svelte";
  import ContextualRibbonTab from "$lib/ribbon/ContextualRibbonTab.svelte";
  import RibbonTab from "$lib/ribbon/RibbonTab.svelte";
  import type { RibbonGroupDef } from "$lib/ribbon/ribbonTypes";

  import Bold from "@lucide/svelte/icons/bold";
  import Italic from "@lucide/svelte/icons/italic";
  import Underline from "@lucide/svelte/icons/underline";
  import Save from "@lucide/svelte/icons/save";
  import Copy from "@lucide/svelte/icons/copy";
  import Clipboard from "@lucide/svelte/icons/clipboard";
  import Table from "@lucide/svelte/icons/table";
  import Trash2 from "@lucide/svelte/icons/trash-2";

  let theme = $state(getTheme());
  function onToggleTheme() {
    theme = toggleTheme();
  }

  let checked = $state(true);
  let indeterminateChecked = $state(false);
  let radioGroup = $state("a");
  let textValue = $state("");
  let textError = $state("");
  let numericValue = $state(42);
  let selectValue = $state("word");
  let comboValue = $state("");
  let sliderValue = $state(50);
  let colorValue = $state("#315d70");
  let dialogOpen = $state(false);
  let paletteOpen = $state(false);
  let togglePressed = $state(false);
  let treeSelected = $state("doc1");
  let activeTab = $state("home");
  let ribbonTab = $state("home");
  let showTableTab = $state(false);

  const treeData: TreeNodeData[] = [
    {
      id: "root",
      label: "Proyecto",
      children: [
        { id: "doc1", label: "circuito-rc.engnb" },
        { id: "doc2", label: "viga-apoyada.engnb" },
        {
          id: "folder1",
          label: "Laboratorio",
          children: [{ id: "doc3", label: "reporte-lab-1.engnb" }],
        },
      ],
    },
  ];

  const commands = [
    { id: "save", label: "Guardar documento", run: () => alert("Guardar (demo)") },
    { id: "new", label: "Nuevo documento", run: () => alert("Nuevo (demo)") },
    { id: "toggle-theme", label: "Alternar tema claro/oscuro", run: onToggleTheme },
  ];

  // Datos del ribbon como descriptores (ver $lib/ribbon/ribbonTypes.ts) en
  // vez de markup hardcodeado: así CollapsibleRibbon puede medir y decidir
  // el overflow real por prioridad (M02B).
  const ribbonGroupsHome: RibbonGroupDef[] = $state([
    {
      id: "clipboard",
      label: "Portapapeles",
      priority: 10,
      commands: [
        {
          id: "paste",
          kind: "button",
          label: "Pegar",
          size: "large",
          icon: Clipboard,
          onSelect: () => {},
        },
        {
          id: "copy",
          kind: "button",
          label: "Copiar",
          size: "small",
          icon: Copy,
          onSelect: () => {},
        },
      ],
    },
    {
      id: "font",
      label: "Fuente",
      priority: 5,
      commands: [
        { id: "bold", kind: "toggle", label: "Negrita", icon: Bold, pressed: false },
        { id: "italic", kind: "toggle", label: "Cursiva", icon: Italic, pressed: false },
        { id: "underline", kind: "toggle", label: "Subrayado", icon: Underline, pressed: false },
      ],
    },
    {
      id: "document",
      label: "Documento",
      priority: 1,
      commands: [
        {
          id: "save-as",
          kind: "dropdown",
          label: "Guardar como",
          icon: Save,
          items: [
            { id: "engnb", label: "Scientific Ink (.engnb)", onSelect: () => {} },
            { id: "pdf", label: "PDF", disabled: true },
          ],
        },
      ],
    },
  ]);

  const ribbonGroupsInsert: RibbonGroupDef[] = $state([
    {
      id: "tables",
      label: "Tablas",
      priority: 1,
      commands: [
        {
          id: "table",
          kind: "button",
          label: "Tabla",
          size: "large",
          icon: Table,
          onSelect: () => (showTableTab = true),
        },
      ],
    },
  ]);

  const ribbonGroupsMath: RibbonGroupDef[] = $state([
    {
      id: "upcoming",
      label: "Próximamente",
      priority: 1,
      commands: [
        {
          id: "equation",
          kind: "button",
          label: "Ecuación",
          size: "large",
          icon: Bold,
          disabled: true,
          disabledReason: "El editor de ecuaciones llega en M07",
          onSelect: () => {},
        },
      ],
    },
  ]);

  const ribbonGroupsByTab: Record<string, RibbonGroupDef[]> = {
    home: ribbonGroupsHome,
    insert: ribbonGroupsInsert,
    math: ribbonGroupsMath,
  };

  let ribbonDemoWidth = $state(640);

  const fileMenuItems = [
    { id: "open", label: "Abrir…", onSelect: () => alert("Abrir (demo)") },
    { id: "save", label: "Guardar", onSelect: () => alert("Guardar (demo)") },
    { id: "export", label: "Exportar a PDF", disabled: true, onSelect: () => {} },
  ];

  function handleKeydown(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      paletteOpen = true;
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<!--
  Galería interna de componentes — solo para desarrollo (ver docs/DESIGN_SYSTEM.md
  y skill professional-desktop-ui). NO es la interfaz por defecto de la
  aplicación; vive en /gallery, separada de "/".
-->
<div class="gallery-page">
  <header class="gallery-header">
    <h1>Galería de componentes (dev)</h1>
    <Button variant="subtle" onclick={onToggleTheme}>Tema: {theme}</Button>
  </header>

  <section>
    <h2>Marca</h2>
    <p class="hint">
      Assets generados por tools/brand/generate_brand_assets.py desde la geometría aprobada de la
      pluma (docs/BRAND_GUIDELINES.md). Nunca se insertan en el documento del usuario.
    </p>
    <div class="row brand-row">
      <!-- Las variantes en tinta se muestran sobre papel en ambos temas: sobre
           fondo oscuro se usa la variante invertida, nunca la de tinta. -->
      <span class="brand-paper">
        <img src="/brand/logo-horizontal.svg" alt="Imagotipo horizontal" height="40" />
        <img src="/brand/logo-vertical.svg" alt="Imagotipo vertical" height="88" />
      </span>
      <span class="brand-reversed"
        ><img
          src="/brand/logo-horizontal-reversed.svg"
          alt="Imagotipo invertido"
          height="28"
        /></span
      >
    </div>
    <div class="row brand-row">
      <img src="/brand/app-icon-light.svg" alt="Icono claro" width="64" />
      <img src="/brand/app-icon-petroleum.svg" alt="Icono petróleo" width="64" />
      <img src="/brand/app-icon-dark.svg" alt="Icono oscuro" width="64" />
      {#each [16, 24, 32, 48] as size (size)}
        <img src="/brand/app-icon-petroleum.svg" alt="Icono a {size}px" width={size} />
      {/each}
    </div>
    <div class="row swatches">
      {#each [["Tinta", "--brand-ink"], ["Petróleo", "--brand-petroleum"], ["Papel", "--brand-paper"], ["Marfil", "--brand-ivory"], ["Latón", "--brand-brass"]] as [name, token] (token)}
        <div class="swatch">
          <span class="swatch-chip" style="background: var({token})"></span>
          <span>{name}</span>
          <code>{token}</code>
        </div>
      {/each}
    </div>
    <div class="type-specimens">
      <p class="type-ui">IBM Plex Sans — interfaz, menús, ribbon, inspector</p>
      <p class="type-doc">STIX Two Text — <em>cuerpo del documento científico</em></p>
      <p class="type-mono">IBM Plex Mono — R1 = 1.000 kΩ · diagnóstico E0042</p>
    </div>
  </section>

  <section>
    <h2>Ribbon</h2>
    <p class="hint">
      Arrastra para angostar y ver el overflow real (prioridad: Documento colapsa primero, luego
      Fuente, Portapapeles al final). Probar también a 1024px, 1280px, 1366px y 1920px de ventana
      completa.
    </p>
    <div class="ribbon-demo-row">
      <div class="ribbon-demo-wrapper" style:width="{ribbonDemoWidth}px">
        <CollapsibleRibbon
          tabs={[
            { id: "home", label: "Inicio" },
            { id: "insert", label: "Insertar" },
            { id: "math", label: "Matemáticas" },
          ]}
          groupsByTab={ribbonGroupsByTab}
          bind:active={ribbonTab}
        />
        {#if showTableTab}
          <ContextualRibbonTab groupLabel="Herramientas de tabla">
            <RibbonTab label="Diseño" active onclick={() => {}} />
          </ContextualRibbonTab>
        {/if}
      </div>
      <!-- min bajado de 320 a 160 (ver professional-desktop-ui/densidad):
           con los botones "small" ahora solo-icono, el ribbon real ya no
           necesita tanto ancho, así que forzar el overflow de prueba
           (ribbon-overflow.spec.ts) requiere poder angostar más. -->
      <ResizeHandle bind:size={ribbonDemoWidth} min={160} max={1000} />
    </div>
  </section>

  <section>
    <h2>Botones</h2>
    <div class="row">
      <Button variant="primary">Primario</Button>
      <Button variant="default">Default</Button>
      <Button variant="subtle">Subtle</Button>
      <Button disabled>Deshabilitado</Button>
      <IconButton label="Guardar"><Save size={16} /></IconButton>
      <ToggleButton bind:pressed={togglePressed}
        >Toggle: {togglePressed ? "on" : "off"}</ToggleButton
      >
      <SplitButton
        label="Guardar"
        items={[
          { id: "save-as", label: "Guardar como…", onSelect: () => {} },
          { id: "save-copy", label: "Guardar una copia", onSelect: () => {} },
        ]}
      />
      <Tooltip text="Esto es un tooltip real, con delay">
        <Button variant="subtle">Hover para tooltip</Button>
      </Tooltip>
    </div>
  </section>

  <section>
    <h2>Entradas</h2>
    <div class="row">
      <Checkbox bind:checked label="Opción activa" />
      <Checkbox bind:checked={indeterminateChecked} indeterminate label="Indeterminado" />
      <RadioButton name="demo-radio" value="a" bind:group={radioGroup} label="Opción A" />
      <RadioButton name="demo-radio" value="b" bind:group={radioGroup} label="Opción B" />
    </div>
    <div class="row">
      <TextInput label="Nombre de variable" bind:value={textValue} placeholder="R1" />
      <TextInput label="Con error" bind:value={textError} error="Unidad incompatible" />
      <NumericInput label="Resistencia" bind:value={numericValue} unit="Ω" min={0} />
      <Select
        label="Formato de exportación"
        bind:value={selectValue}
        options={[
          { value: "word", label: "Palabra (ejemplo)" },
          { value: "pdf", label: "PDF" },
          { value: "csv", label: "CSV" },
        ]}
      />
      <ComboBox
        label="Buscar unidad"
        bind:value={comboValue}
        options={[
          { value: "m", label: "metro (m)" },
          { value: "kg", label: "kilogramo (kg)" },
          { value: "s", label: "segundo (s)" },
          { value: "A", label: "amperio (A)" },
        ]}
      />
    </div>
    <div class="row">
      <Slider label="Zoom" bind:value={sliderValue} min={25} max={200} />
      <ColorPicker label="Color de acento" bind:value={colorValue} />
    </div>
  </section>

  <section>
    <h2>Menús</h2>
    <div class="row">
      <DropdownMenu items={fileMenuItems}>
        {#snippet trigger(toggle: () => void, open: boolean)}
          <Button variant="default" onclick={toggle}>Archivo {open ? "▲" : "▼"}</Button>
        {/snippet}
      </DropdownMenu>
      <ContextMenu
        items={[
          { id: "copy", label: "Copiar" },
          { id: "paste", label: "Pegar" },
          { id: "delete", label: "Eliminar", disabled: true },
        ]}
      >
        <div class="context-target">Clic derecho aquí</div>
      </ContextMenu>
      <Button onclick={() => (paletteOpen = true)}>Abrir paleta de comandos (Ctrl+K)</Button>
    </div>
  </section>

  <section>
    <h2>Navegación</h2>
    <Tabs
      tabs={[
        { id: "home", label: "Resumen" },
        { id: "props", label: "Propiedades" },
        { id: "tree", label: "Árbol" },
      ]}
      bind:value={activeTab}
    >
      {#snippet children(value: string)}
        {#if value === "home"}
          <p>Contenido del tab "Resumen".</p>
        {:else if value === "props"}
          <div class="property-panel">
            <PropertyField label="Resistencia">
              <NumericInput bind:value={numericValue} unit="Ω" ariaLabel="Resistencia" />
            </PropertyField>
            <PropertyField label="Color">
              <ColorPicker bind:value={colorValue} ariaLabel="Color" />
            </PropertyField>
          </div>
        {:else}
          <TreeView nodes={treeData} bind:selected={treeSelected} />
        {/if}
      {/snippet}
    </Tabs>
  </section>

  <section>
    <h2>Diálogo y paneles</h2>
    <div class="row">
      <Button onclick={() => (dialogOpen = true)}>Abrir diálogo</Button>
    </div>
    <Dialog bind:open={dialogOpen} title="Confirmar eliminación">
      <p>¿Eliminar este bloque del documento? Esta acción se puede deshacer.</p>
      <div class="row">
        <Button variant="subtle" onclick={() => (dialogOpen = false)}>Cancelar</Button>
        <Button variant="primary" onclick={() => (dialogOpen = false)}>
          <Trash2 size={14} /> Eliminar
        </Button>
      </div>
    </Dialog>

    <div class="resizable-demo">
      <ScrollArea maxHeight="120px" label="Ejemplo de contenido con scroll">
        <div class="scroll-content">
          {#each Array(20) as _, i (i)}
            <p>Línea de contenido con scroll {i + 1}</p>
          {/each}
        </div>
      </ScrollArea>
      <ResizeHandle size={240} min={160} max={400} />
    </div>
  </section>

  <Separator />
  <p class="footnote">
    Página de desarrollo. La interfaz real de la aplicación (M03 en adelante) vive en
    <code>/</code>.
  </p>
</div>

<CommandPalette bind:open={paletteOpen} {commands} />

<style>
  .gallery-page {
    max-width: 960px;
    margin: 0 auto;
    padding: var(--space-6);
    display: flex;
    flex-direction: column;
    gap: var(--space-7);
  }
  .gallery-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  h1 {
    font-size: var(--font-size-xl);
    margin: 0;
  }
  h2 {
    font-size: var(--font-size-lg);
    border-bottom: 1px solid var(--border-subtle);
    padding-bottom: var(--space-2);
    margin-bottom: var(--space-3);
  }
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    flex-wrap: wrap;
    margin-bottom: var(--space-3);
  }
  .hint {
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
    margin: 0 0 var(--space-3) 0;
  }
  .ribbon-demo-row {
    display: flex;
    align-items: stretch;
    max-width: 100%;
  }
  .ribbon-demo-wrapper {
    max-width: 100%;
    border: 1px solid var(--border-default);
    overflow: hidden;
  }
  .brand-row {
    gap: var(--space-6);
  }
  .brand-paper {
    display: inline-flex;
    align-items: center;
    gap: var(--space-7);
    background: var(--brand-paper);
    padding: var(--space-4) var(--space-5);
  }
  .brand-reversed {
    display: inline-flex;
    background: var(--brand-petroleum);
    padding: var(--space-4) var(--space-5);
  }
  .swatch {
    display: grid;
    grid-template-columns: 24px auto;
    column-gap: var(--space-3);
    font-size: var(--font-size-sm);
  }
  .swatch-chip {
    grid-row: span 2;
    width: 24px;
    height: 24px;
    border: 1px solid var(--border-default);
    border-radius: var(--radius-sm);
  }
  .swatch code {
    font-family: var(--font-family-mono);
    font-size: var(--font-size-xs);
    color: var(--text-secondary);
  }
  .type-specimens p {
    margin: 0 0 var(--space-2) 0;
  }
  .type-ui {
    font-family: var(--font-family-ui);
  }
  .type-doc {
    font-family: var(--font-family-document);
    font-size: 16px;
  }
  .type-mono {
    font-family: var(--font-family-mono);
  }
  .context-target {
    border: 1px dashed var(--border-default);
    border-radius: var(--radius-md);
    padding: var(--space-4);
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
  }
  .property-panel {
    max-width: 320px;
  }
  .resizable-demo {
    display: flex;
    border: 1px solid var(--border-default);
    border-radius: var(--radius-md);
    width: 300px;
  }
  .scroll-content {
    padding: var(--space-3);
  }
  .scroll-content p {
    margin: 0 0 var(--space-2) 0;
    font-size: var(--font-size-sm);
  }
  .footnote {
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
  }
</style>
