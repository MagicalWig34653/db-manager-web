// SPDX-License-Identifier: AGPL-3.0-only
import { render, screen } from '@testing-library/svelte';
import { expect, it } from 'vitest';
import PlanPreview from '$lib/components/shared/PlanPreview.svelte';
import { de } from '$lib/i18n/de';
import { plainServerText, serverSentences } from '$lib/plain';

const jargon = /\bABA\b|Commit|\bcommitten|Best-Effort|\bRetry\b|CASCADE|Katalogangaben|Snapshot/i;

function strings(node: unknown): string[] {
  if (typeof node === 'string') return [node];
  return Object.values(node as Record<string, unknown>).flatMap(strings);
}

it('delete dialog, export and indexes texts contain no database jargon', () => {
  expect(
    [de.bulk, de.exportDump, de.indexes, de.serverText]
      .flatMap(strings)
      .filter((s) => jargon.test(s)),
  ).toEqual([]);
});

it('every known server sentence is replaced by plain wording', () => {
  for (const sentence of Object.keys(serverSentences)) {
    const plain = plainServerText(sentence);
    expect(plain, sentence).not.toBe(sentence);
    expect(plain, sentence).not.toMatch(jargon);
  }
});

it('keeps unknown server text and names the affected foreign key', () => {
  expect(plainServerText('Etwas Neues.')).toBe('Etwas Neues.');
  expect(
    plainServerText(
      'Fremdschlüssel betroffen: main.orders; Entfernen benötigter Schlüssel kann blockiert werden. Selbstreferenzen prüft zusätzlich die Engine.',
    ),
  ).toContain('main.orders');
});

it('plan warnings are shown in plain wording', () => {
  render(PlanPreview, {
    warnings: [
      'Trigger und Kaskaden können weitere Wirkungen haben. ABA wird nicht erkannt; nach unbekanntem Commit nicht automatisch wiederholen.',
    ],
  });
  expect(screen.getByRole('alert').textContent).not.toMatch(jargon);
});
