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

it.each([
  'Automatische Folgeaktionen der Datenbank (Trigger, Kaskaden) können weitere Daten ändern. Ändert jemand gleichzeitig dieselben Zeilen und stellt sie wieder her, fällt das nicht auf. Bleibt das Ergebnis unklar, prüfe die Daten, bevor du es erneut versuchst.',
  'Es gelten deine Rechte in der Datenbank. Die Tabelle kann während der Änderung gesperrt sein, und es kann lange dauern. Abhängige Objekte werden nicht mitgelöscht, und nichts wird automatisch wiederholt.',
  'Bei dieser Datenbank nicht möglich. SQLite kann nur Indizes anlegen und löschen.',
  'Die Datei wird während des Exports gesperrt gelesen. Sichten werden als Tabellen ohne feste Spaltentypen ausgegeben. Trigger, Routinen und Events fehlen.',
  'Die Datei wird während des Exports gesperrt gelesen. Sichten werden als Tabellen ohne feste Spaltentypen ausgegeben. Als Objekte gehen Sichten und Trigger mit, keine Routinen oder Events.',
  'Tabellen nur mit InnoDB. Bei Sichten ist nicht sicher, dass alle Daten denselben Stand haben. Trigger, Routinen, Events und Angaben zum Ersteller (DEFINER) fehlen.',
  'Tabellen nur mit InnoDB. Bei Sichten und Objekten ist nicht sicher, dass alles denselben Stand hat. Der Ersteller (DEFINER) wird normalerweise weggelassen; Sichten lassen sich nur in eine Datenbank mit gleichem Namen zurückspielen.',
  'Sichten gehen nur mit üblichen Spaltentypen; bei Quellen außerhalb der Datenbank ist der Stand nicht gesichert. Eigentümer, Sequenzen, Trigger, Routinen und Events fehlen.',
  'Sichten gehen nur mit üblichen Spaltentypen; bei Quellen außerhalb der Datenbank ist der Stand nicht gesichert. Sichten, Funktionen, Prozeduren und Trigger gehen mit; Eigentümer, Rechte, Sequenzen, Typen, Regeln, Aggregate und Events fehlen.',
])('keeps the translation for the reworded server sentence %s', (sentence) => {
  expect(Object.hasOwn(serverSentences, sentence)).toBe(true);
});
