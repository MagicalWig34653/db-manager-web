// SPDX-License-Identifier: AGPL-3.0-only
// Real run: database-wide search and table replace through the UI against SQLite, PostgreSQL, MySQL 8.4 and MariaDB 12.3
// (scripts/test-real-search.py).
// DBM_REAL_CONFIG supplies the ports and secrets of the throwaway fixtures. The catalog is read back through the generic SQL route.
import { test, expect, type Page, type APIRequestContext } from '@playwright/test';
import { readFileSync } from 'node:fs';
const config = JSON.parse(readFileSync(process.env.DBM_REAL_CONFIG!, 'utf8'));

type Driver = 'sqlite' | 'postgresql' | 'mysql' | 'mariadb';
const mysqlFamily = (driver: Driver) => driver === 'mysql' || driver === 'mariadb';
/** Connection settings of the networked fixtures; MySQL and MariaDB use the database `probe`. */
function server(driver: Driver) {
  if (driver === 'postgresql')
    return {
      database: 'w4_probe',
      port: config.postgresPort,
      username: 'postgres',
      password: config.password,
    };
  return {
    database: 'probe',
    port: driver === 'mysql' ? config.mysqlPort : config.mariaPort,
    username: 'root',
    password: config.mysqlPassword,
  };
}
const connectionFor = (driver: Driver) =>
  driver === 'sqlite'
    ? { driver: 'sqlite', database: 'w4_search' }
    : {
        driver: driver === 'postgresql' ? 'postgres' : 'mysql',
        host: 'localhost',
        tls_mode: 'verify-full',
        ...server(driver),
      };
async function query(request: APIRequestContext, driver: Driver, sql: string) {
  const response = await request.post(`${config.backendURL}/api/v1/query`, {
    headers: { Authorization: `Bearer ${config.token}` },
    // Generous server-side limit: the fixtures share a loaded host; 408 here is a timeout, not a result.
    data: { connection: connectionFor(driver), sql, timeout_ms: 60000 },
  });
  expect(response.status(), sql).toBe(200);
  return response.json();
}

async function connect(page: Page, driver: Driver) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Serverzugang' }).click();
  await page.getByLabel('Zugangsschlüssel').fill(config.token);
  await page.getByRole('button', { name: 'Übernehmen' }).click();
  await page.getByRole('button', { name: 'Verbindung hinzufügen', exact: true }).first().click();
  if (driver === 'postgresql') await page.getByRole('button', { name: 'PostgreSQL' }).click();
  if (mysqlFamily(driver)) await page.getByRole('button', { name: 'MySQL / MariaDB' }).click();
  if (driver === 'sqlite') {
    await page.getByLabel('Datenbank', { exact: true }).fill('w4_search');
  } else {
    const s = server(driver);
    await page.getByLabel('Datenbank', { exact: true }).fill(s.database);
    await page.getByLabel('Host', { exact: true }).fill('localhost');
    await page.getByLabel('Port', { exact: true }).fill(String(s.port));
    await page.getByLabel('Benutzername').fill(s.username);
    await page.getByLabel('Passwort', { exact: true }).fill(s.password);
  }
  await page.getByRole('button', { name: 'Verbinden', exact: true }).click();
  await expect(page.getByText('Verbunden', { exact: true })).toBeVisible();
}

for (const driver of ['sqlite', 'postgresql', 'mysql', 'mariadb'] as const) {
  test(`${driver}: real search and replace with independent read-back`, async ({
    page,
    request,
  }) => {
    const bodies = async () =>
      (await query(request, driver, 'SELECT body FROM notes ORDER BY id')).results[0].rows.map(
        (row: { value?: string }[]) => row[0].value,
      );
    expect(await bodies()).toEqual(['alpha foo', 'beta', 'foo foo']);
    const requests: string[] = [];
    page.on('request', (r) => {
      if (r.url().endsWith('/api/v14/replace')) requests.push(r.postData() ?? '');
    });
    await connect(page, driver);
    // The table button reads "<schema>.notes" or just "notes", depending on the system.
    const tableButton = { name: /^(\S+\.)?notes$/ };
    // Database-wide search (read only).
    await page
      .getByRole('navigation', { name: 'Arbeitsbereich' })
      .getByRole('button', { name: 'Suche', exact: true })
      .click();
    await page.getByRole('main').getByRole('button', tableButton).click();
    await page.getByRole('checkbox', { name: 'body', exact: true }).setChecked(true);
    await page.getByLabel('Suchtext').fill('foo');
    await page.getByRole('button', { name: 'Suchen', exact: true }).click();
    const found = page.getByTestId('search-result');
    await expect(found).toContainText('notes');
    await expect(found).toContainText('2 Treffer (exakt)');
    expect(await bodies()).toEqual(['alpha foo', 'beta', 'foo foo']);
    // Replace on the table: plan writes nothing, execution needs name, count and confirmation.
    await page
      .getByRole('complementary', { name: 'Datenbanknavigation' })
      .getByRole('button', tableButton)
      .click();
    await page
      .getByRole('navigation', { name: 'Tabellenreiter' })
      .getByRole('button', { name: 'Ersetzen', exact: true })
      .click();
    await page.getByRole('combobox', { name: /^Spalte/ }).selectOption('body');
    await page.getByLabel('Suchtext').fill('foo');
    await page.getByLabel('Ersatztext (darf leer sein)').fill('bar');
    await page.getByRole('button', { name: 'Plan anzeigen' }).click();
    await expect(page.getByTestId('replace-plan')).toBeVisible();
    expect(await bodies()).toEqual(['alpha foo', 'beta', 'foo foo']);
    const execute = page.getByRole('button', { name: 'Ersetzung ausführen' });
    await expect(execute).toBeDisabled();
    await page.getByLabel('Tabellenname zur Bestätigung').fill('notes');
    await page.getByLabel('Zeilenzahl zur Bestätigung').fill('1');
    await page.getByRole('checkbox', { name: /Ich habe Plan/ }).check();
    await expect(execute).toBeDisabled();
    await page.getByLabel('Zeilenzahl zur Bestätigung').fill('2');
    await expect(execute).toBeEnabled();
    await execute.dblclick();
    await expect(page.getByTestId('replace-result')).toContainText('Ersetzung abgeschlossen');
    expect(requests).toHaveLength(1);
    expect(await bodies()).toEqual(['alpha bar', 'beta', 'bar bar']);
  });
}
