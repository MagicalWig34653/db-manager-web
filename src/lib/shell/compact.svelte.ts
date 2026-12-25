// SPDX-License-Identifier: AGPL-3.0-only
// Phone and tablet layout: narrow windows, and touch screens up to the size of a large tablet.
import { MediaQuery } from 'svelte/reactivity';

const media =
  typeof window.matchMedia === 'function'
    ? new MediaQuery('(max-width: 900px), (pointer: coarse) and (max-width: 1366px)')
    : undefined;

export const isCompact = () => media?.current ?? false;
