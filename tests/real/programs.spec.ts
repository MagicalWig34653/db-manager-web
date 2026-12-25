// SPDX-License-Identifier: AGPL-3.0-only
// Real run: view create/replace/drop (program objects) through the UI against SQLite, PostgreSQL, MySQL 8.4 and
// MariaDB 12.3 (scripts/test-real-programs.py).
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
    ? { driver: 'sqlite', database: 'w4_prog' }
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
    await page.getByLabel('Datenbank', { exact: true }).fill('w4_prog');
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

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

for (const driver of ['sqlite', 'postgresql', 'mysql', 'mariadb'] as const) {
  test(`${driver}: view create/replace/drop through UI with independent catalog readback`, async ({
    page,
    request,
  }) => {
    const name = 'web_p19_";--';
    const quotedName = quoted(driver, name);
    const run = (sql: string) => query(request, driver, sql);
    // The sidebar button reads "<schema>.<name>" or just "<name>", depending on the system.
    const viewButton = { name: new RegExp(`^(\\S+\\.)?${escapeRegExp(name)}$`) };
    await run('CREATE TABLE IF NOT EXISTS web_p19_neighbor (value INTEGER)');
    const baseline = await run('SELECT count(*) FROM web_p19_neighbor');
    await connect(page, driver);
    await page
      .getByRole('navigation', { name: 'Arbeitsbereich' })
      .getByRole('button', { name: 'Programmobjekte' })
      .click();
    let writes = 0;
    page.on('request', (r) => {
      if (r.url().endsWith('/api/v16/programs/execute')) writes++;
    });
    async function execute(typed = false) {
      await page.getByRole('button', { name: 'Plan anzeigen', exact: true }).click();
      await expect(page.getByTestId('program-plan')).toBeVisible();
      await page.getByRole('checkbox', { name: /Exakte Anweisungen/ }).check();
      if (typed) {
        await page.getByLabel(/Zur Bestätigung den Namen/).fill('wrong');
        await expect(page.getByRole('button', { name: 'Ausführen', exact: true })).toBeDisabled();
        await page.getByLabel(/Zur Bestätigung den Namen/).fill(name);
      }
      const before = writes;
      await page.getByRole('button', { name: 'Ausführen', exact: true }).dblclick();
      await expect(page.getByText(/Diese Ausführung ist gesperrt/)).toBeVisible();
      expect(writes).toBe(before + 1);
    }
    const absentSQL =
      driver === 'sqlite'
        ? `SELECT name FROM sqlite_schema WHERE type='view' AND name=${literal(name)}`
        : driver === 'postgresql'
          ? `SELECT viewname FROM pg_views WHERE schemaname='public' AND viewname=${literal(name)}`
          : `SELECT table_name FROM information_schema.views WHERE table_schema='probe' AND table_name=${literal(name)}`;
    try {
      await page.getByRole('button', { name: 'Anlegen', exact: true }).click();
      await page.getByLabel('Name', { exact: true }).fill(name);
      await page.getByLabel('Definitionskörper').fill('SELECT 42 AS value');
      await execute();
      expect(JSON.stringify(await run(`SELECT value FROM ${quotedName}`))).toContain('42');
      await page.getByRole('button', { name: 'Neuen Plan vorbereiten' }).click();
      await page.getByRole('button', viewButton).click();
      await page.getByRole('button', { name: 'Ersetzen', exact: true }).click();
      await page.getByLabel('Definitionskörper').fill('SELECT 43 AS value');
      await page.getByRole('checkbox', { name: /Parameter und sämtliche Optionen/ }).check();
      await execute(true);
      expect(JSON.stringify(await run(`SELECT value FROM ${quotedName}`))).toContain('43');
      await page.getByRole('button', { name: 'Neuen Plan vorbereiten' }).click();
      await page.getByRole('button', viewButton).click();
      await page.getByRole('button', { name: 'Löschen', exact: true }).click();
      await execute(true);
      expect((await run(absentSQL)).results[0].rows).toHaveLength(0);
      // Compare rows only: timings and result metadata can differ.
      expect((await run('SELECT count(*) FROM web_p19_neighbor')).results[0].rows).toEqual(
        baseline.results[0].rows,
      );
    } finally {
      await run(`DROP VIEW IF EXISTS ${quotedName}`);
      await run('DROP TABLE IF EXISTS web_p19_neighbor');
    }
  });
}
