<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<script lang="ts">
  import { Check, ChevronDown } from '@lucide/svelte';
  import { Select } from 'bits-ui';

  interface Item {
    value: string;
    label: string;
    disabled?: boolean;
    unavailable?: boolean;
  }
  let {
    label,
    placeholder,
    value,
    items,
    disabled = false,
    onselect,
  }: {
    label: string;
    placeholder: string;
    value: string;
    items: Item[];
    disabled?: boolean;
    onselect: (value: string) => void;
  } = $props();
  const current = $derived(items.find((item) => item.value === value));
</script>

<Select.Root
  type="single"
  allowDeselect={false}
  {disabled}
  {items}
  bind:value={() => value, onselect}
>
  <!-- The trigger is a combobox: its name does not come from its content. -->
  <Select.Trigger class="view-menu" aria-label={label}>
    <span><small>{label}</small> {current?.label ?? placeholder}</span>
    <ChevronDown size={18} aria-hidden="true" />
  </Select.Trigger>
  <Select.Portal>
    <Select.Content class="view-menu-list" sideOffset={6}>
      <Select.Viewport>
        {#each items as item (item.value)}
          <Select.Item
            class="view-menu-item"
            value={item.value}
            label={item.label}
            disabled={item.disabled}
            data-unavailable={item.unavailable || undefined}
          >
            {#snippet children({ selected })}
              {#if selected}<Check size={16} aria-hidden="true" />{/if}{item.label}
            {/snippet}
          </Select.Item>
        {/each}
      </Select.Viewport>
    </Select.Content>
  </Select.Portal>
</Select.Root>
