// SPDX-License-Identifier: AGPL-3.0-only
// Phone and tablet: the two tab rows before the data are two selection menus (HIG finding B3).
import { test, expect, type Page } from '@playwright/test';

const tableItems = [
  ['Daten', 'daten'],
  ['Definition', 'definition'],
  ['Spalten', 'spalten'],
  ['Indizes', 'indizes'],
  ['Partitionen', 'partitionen'],
  ['Ersetzen', 'ersetzen'],
  ['Import', 'import'],
  ['Export', 'export'],
  ['SQL-Stapel', 'sql-stapel'],
  ['Tabellenwartung', 'wartung'],
  ['Operationen', 'operationen'],
] as const;
const databaseItems = [
  ['SQL', 'sql'],
  ['Übersicht', 'uebersicht'],
  ['Suche', 'suche'],
  ['Tabelle anlegen', 'tabelle-anlegen'],
  ['Import', 'import'],
  ['Export', 'export'],
  ['SQL-Stapel', 'sql-stapel'],
  ['Tabellenwartung', 'wartung'],
  ['Präfix-Stapel', 'praefix-stapel'],
  ['Programmobjekte', 'programmobjekte'],
  ['Datenbankaktionen', 'datenbank-aktionen'],
] as const;
const tableHash = '#/db/synthetic/schema/main/tabelle/orders/';

async function open(page: Page) {
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/v1/capabilities')
      return route.fulfill({
        json: {
          contract_version: '0.1.0',
          drivers: ['sqlite'],
          credential_storage: false,
          max_rows: 10000,
          max_timeout_ms: 60000,
        },
      });
    if (path === '/api/v1/connections/test') return route.fulfill({ json: { status: 'ok' } });
    if (path === '/api/v1/catalog')
      return route.fulfill({
        json: { tables: [{ name: 'orders', schema: 'main', kind: 'table' }] },
      });
    return route.fulfill({
      status: 404,
      json: { error: { code: 'not_found', message: 'synthetic' } },
    });
  });
  await page.goto(`/${tableHash}daten`);
  // On a phone the sidebar button is off screen; the one in the workspace is always reachable.
  await page
    .getByRole('main')
    .getByRole('button', { name: 'Verbindung hinzufügen', exact: true })
    .click();
  await page.getByLabel('Datenbank', { exact: true }).fill('synthetic');
  await page.getByRole('button', { name: 'Verbinden', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Tabellenarbeitsplatz' })).toBeVisible();
}

const tableMenu = (page: Page) => page.getByRole('combobox', { name: 'Diese Tabelle' });
const databaseMenu = (page: Page) =>
  page.getByRole('combobox', { name: 'Ganze Datenbank synthetic' });

async function reachesEveryFunction(page: Page) {
  await expect(page.locator('nav.workspace-tabs')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('main.orders');
  await expect(tableMenu(page)).toContainText('Daten');
  await expect(databaseMenu(page)).toContainText('Funktion wählen');

  await tableMenu(page).click();
  await expect(page.getByRole('option')).toHaveText(tableItems.map(([label]) => label));
  await expect(page.getByRole('option', { name: 'Daten' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.keyboard.press('Escape');
  for (const [label, tab] of [...tableItems.slice(1), tableItems[0]]) {
    await tableMenu(page).click();
    await page.getByRole('option', { name: label, exact: true }).click();
    await expect.poll(() => page.evaluate(() => location.hash)).toBe(`${tableHash}${tab}`);
    await expect(tableMenu(page)).toContainText(label);
  }

  await databaseMenu(page).click();
  await expect(page.getByRole('option')).toHaveText(databaseItems.map(([label]) => label));
  await page.keyboard.press('Escape');
  for (const [label, tab] of databaseItems) {
    await page.goto(`/${tableHash}daten`);
    await databaseMenu(page).click();
    await page.getByRole('option', { name: label, exact: true }).click();
    await expect.poll(() => page.evaluate(() => location.hash)).toBe(`#/db/synthetic/${tab}`);
    await expect(databaseMenu(page)).toContainText(label);
    await expect(tableMenu(page)).toHaveCount(0);
    // Leaving the reloaded page again needs the open connection, so stay in this document.
    await page.evaluate((hash) => (location.hash = hash), `${tableHash}daten`);
    await expect(tableMenu(page)).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

for (const [device, width, height] of [
  ['phone', 390, 844],
  ['tablet', 820, 1180],
] as const)
  test(`${device}: two menus instead of the tab rows, every function stays reachable`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await reachesEveryFunction(page);
  });

test.describe('landscape tablet with touch', () => {
  test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true });
  test('shows the menus', async ({ page }) => {
    await open(page);
    await expect(tableMenu(page)).toBeVisible();
    await expect(databaseMenu(page)).toBeVisible();
    await expect(page.locator('nav.workspace-tabs')).toHaveCount(0);
  });
});

test('computer: the tab rows stay as they were', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page);
  await expect(page.locator('nav.workspace-tabs')).toHaveCount(2);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tabellenansicht');
  await expect(tableMenu(page)).toHaveCount(0);
  await expect(databaseMenu(page)).toHaveCount(0);
});

// Words that a line break cuts in two, e.g. "Serververbindun-g".
const brokenWords = (selector: string) => {
  const broken: string[] = [];
  const walker = document.createTreeWalker(document.querySelector(selector)!, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (const match of node.textContent!.matchAll(/\p{L}+/gu)) {
      const range = document.createRange();
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      if (range.getClientRects().length > 1) broken.push(match[0]);
    }
  }
  return broken;
};

for (const width of [320, 390, 540]) {
  test(`${width} px: the connect dialog breaks no word in the database cards`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.route('**/api/**', (route) =>
      route.fulfill({ status: 404, json: { error: { code: 'not_found', message: 'synthetic' } } }),
    );
    await page.goto('/');
    await page
      .getByRole('main')
      .getByRole('button', { name: 'Verbindung hinzufügen', exact: true })
      .click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await page.evaluate(brokenWords, '.driver-options')).toEqual([]);
  });
}

test('phone landscape: an open menu shows that it goes on', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await open(page);
  await databaseMenu(page).click();
  const more = page.getByText('Weitere Einträge', { exact: true });
  const last = page.getByRole('option', { name: 'Datenbankaktionen', exact: true });
  await expect(more).toBeInViewport();
  await expect(last).not.toBeInViewport();
  // At least three entries are readable, also when the trigger sits low in the window.
  await expect(page.getByRole('option', { name: 'Suche', exact: true })).toBeInViewport({
    ratio: 1,
  });
  await page
    .locator('[data-select-viewport]')
    .evaluate((list) => list.scrollTo(0, list.scrollHeight));
  await expect(last).toBeInViewport({ ratio: 1 });
  // At the end the same row points back up, so the list keeps its height while scrolling.
  await expect(page.getByText('Weitere Einträge darüber', { exact: true })).toBeInViewport();
  await expect(more).toHaveCount(0);
});
