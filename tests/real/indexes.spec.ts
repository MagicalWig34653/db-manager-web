// SPDX-License-Identifier: AGPL-3.0-only
// Real run: index create/drop through the UI against SQLite, PostgreSQL, MySQL 8.4 and MariaDB 12.3 (scripts/test-real-indexes.py).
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
    ? { driver: 'sqlite', database: 'w4_idx' }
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
const literal = (value: string) => `'${value.replaceAll("'", "''")}'`;
const quoted = (driver: Driver, value: string) =>
  mysqlFamily(driver) ? `\`${value.replaceAll('`', '``')}\`` : `"${value.replaceAll('"', '""')}"`;

async function connect(page: Page, driver: Driver) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Serverzugang' }).click();
  await page.getByLabel('Zugangsschlüssel').fill(config.token);
  await page.getByRole('button', { name: 'Übernehmen' }).click();
  await page.getByRole('button', { name: 'Verbindung hinzufügen', exact: true }).first().click();
  if (driver === 'postgresql') await page.getByRole('button', { name: 'PostgreSQL' }).click();
  if (mysqlFamily(driver)) await page.getByRole('button', { name: 'MySQL / MariaDB' }).click();
  if (driver === 'sqlite') {
    await page.getByLabel('Datenbank', { exact: true }).fill('w4_idx');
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
  test(`${driver}: real index create/drop with independent catalog read-back`, async ({
    page,
    request,
  }) => {
    const name = 'web_idx " ;DROP';
    const table = 'orders';
    const countSQL =
      driver === 'sqlite'
        ? `SELECT count(*) FROM sqlite_schema WHERE type='index' AND name=${literal(name)}`
        : driver === 'postgresql'
          ? `SELECT count(*) FROM pg_indexes WHERE schemaname='public' AND indexname=${literal(name)}`
          : `SELECT count(*) FROM information_schema.statistics WHERE table_schema='probe' AND table_name=${literal(table)} AND index_name=${literal(name)}`;
    const count = async () =>
      String((await query(request, driver, countSQL)).results[0].rows[0][0].value);
    const rowsSQL = `SELECT count(*) FROM ${quoted(driver, table)}`;
    expect(await count()).toBe('0');
    // Rows only: the answer also carries duration_ms, which differs between two identical queries.
    const rowsOf = async () => (await query(request, driver, rowsSQL)).results[0].rows;
    const rowsBefore = await rowsOf();
    const requests: string[] = [];
    page.on('request', (r) => {
      if (r.url().endsWith('/api/v13/indexes/alter')) requests.push(r.postData() ?? '');
    });
    await connect(page, driver);
    // The sidebar button reads "<schema>.orders" or just "orders", depending on the system.
    await page.getByRole('button', { name: /^(\S+\.)?orders$/ }).click();
    await page
      .getByRole('navigation', { name: 'Tabellenreiter' })
      .getByRole('button', { name: 'Indizes', exact: true })
      .click();
    await page.getByLabel('Neuer Name für Index oder Schlüssel').fill(name);
    await page.getByLabel('Spalte 1', { exact: true }).selectOption('note');
    await page.getByRole('button', { name: 'Plan anzeigen' }).click();
    await expect(page.getByTestId('indexes-plan')).toBeVisible();
    expect(requests).toHaveLength(0);
    expect(await count()).toBe('0');
    await page.getByRole('checkbox', { name: /Vorschau und Warnungen/ }).check();
    await page.getByRole('button', { name: 'Ausführen', exact: true }).dblclick();
    await expect(page.getByTestId('indexes-result')).toContainText('abgeschlossen');
    expect(requests).toHaveLength(1);
    expect(await count()).toBe('1');
    await page.getByRole('button', { name: 'Neue Änderung vorbereiten' }).click();
    await page.getByLabel('Aktion', { exact: true }).selectOption('index_drop');
    await page.getByLabel('Bestehender Name aus dem Katalog').selectOption(name);
    await page.getByRole('button', { name: 'Plan anzeigen' }).click();
    await page.getByRole('button', { name: 'Änderung mit Namen bestätigen' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox').fill('wrong');
    await expect(dialog.getByRole('button', { name: 'Endgültig ausführen' })).toBeDisabled();
    expect(requests).toHaveLength(1);
    await dialog.getByRole('textbox').fill(table);
    await dialog.getByRole('button', { name: 'Endgültig ausführen' }).click();
    await expect(page.getByTestId('indexes-result')).toContainText('abgeschlossen');
    expect(requests).toHaveLength(2);
    expect(await count()).toBe('0');
    expect(await rowsOf()).toEqual(rowsBefore);
  });
}
