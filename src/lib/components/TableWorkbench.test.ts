// SPDX-License-Identifier: AGPL-3.0-only
// HIG S9: a failed table load must offer a way to try again.
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, expect, it, vi } from 'vitest';
import { ApiError } from '$lib/api';
import { tables } from '$lib/tables';
import TableWorkbench from './TableWorkbench.svelte';

afterEach(() => vi.restoreAllMocks());

it('offers to try again when the table cannot be loaded', async () => {
  const capabilities = vi
    .spyOn(tables, 'capabilities')
    .mockRejectedValue(new ApiError('network_error', 'Nicht erreichbar.'));
  render(TableWorkbench, {
    connection: { driver: 'sqlite', database: 'x.db' } as never,
    token: 't',
    object: { name: 'orders', type: 'table' } as never,
    onsql: () => {},
    onwritephase: () => {},
  });
  await fireEvent.click(await screen.findByRole('button', { name: 'Erneut versuchen' }));
  await waitFor(() => expect(capabilities).toHaveBeenCalledTimes(2));
});
