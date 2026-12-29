<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<script lang="ts">
  import { Check, ChevronDown, ChevronUp } from '@lucide/svelte';
  import { t } from '$lib/i18n';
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

  // In a low window (phone landscape) the list is cut off without any sign that it goes on.
  // bits-ui's scroll buttons measure before the height is limited, so this watches the list itself.
  let list = $state<HTMLElement | null>(null);
  // The row stays as long as the list is cut off, so the list keeps its height while scrolling.
  let cut = $state(false);
  let more = $state(false);
  $effect(() => {
    const node = list;
    if (!node) return;
    const measure = () => {
      const hidden = node.scrollHeight - node.clientHeight;
      cut = hidden > 2;
      more = hidden - node.scrollTop > 2;
    };
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    node.addEventListener('scroll', measure);
    return () => {
      observer.disconnect();
      node.removeEventListener('scroll', measure);
      cut = false;
    };
  });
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
      <Select.Viewport bind:ref={list}>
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
      {#if cut}
        <div class="view-menu-more" aria-hidden="true">
          {#if more}
            <ChevronDown size={16} />{t('shell.menuMore')}
          {:else}
            <ChevronUp size={16} />{t('shell.menuMoreAbove')}
          {/if}
        </div>
      {/if}
    </Select.Content>
  </Select.Portal>
</Select.Root>
