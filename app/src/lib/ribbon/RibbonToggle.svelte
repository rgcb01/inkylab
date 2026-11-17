<script lang="ts">
  import type { Snippet } from "svelte";
  import RibbonButton from "./RibbonButton.svelte";

  /** Comando alternable (negrita, panel visible…): RibbonButton con
      `aria-pressed`; mismos tamaños y estados. */
  let {
    label,
    pressed = $bindable(false),
    size = "small",
    disabled = false,
    disabledReason,
    shortcut,
    description,
    icon,
    keytip,
  }: {
    label: string;
    pressed?: boolean;
    size?: "large" | "small";
    disabled?: boolean;
    disabledReason?: string;
    shortcut?: string;
    description?: string;
    icon: Snippet;
    keytip?: string;
  } = $props();
</script>

<RibbonButton
  {label}
  {size}
  {disabled}
  {disabledReason}
  {shortcut}
  {description}
  {icon}
  {keytip}
  {pressed}
  onclick={() => (pressed = !pressed)}
/>
