<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<script lang="ts">
  import { t } from '$lib/i18n';

  let { sha256 }: { sha256: string } = $props();
</script>

<p class="plan-hash" data-testid="plan-hash">{t('shared.planHash')}: <code>{sha256}</code></p>

<style>
  .plan-hash {
    overflow-wrap: anywhere;
    font-size: 0.75rem;
  }
</style>
