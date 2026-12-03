// SPDX-License-Identifier: AGPL-3.0-only
// Real run: user accounts (API 0.15) through the UI against the Go backend with throwaway MySQL 8.4 and MariaDB 12.3
// (TLS verify-full). Run through scripts/test-real-accounts.py. Every effect is checked independently: the account
// and its grants through /api/v1/query as root, the password through a real login with /api/v1/connections/test.
import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
const config = JSON.parse(readFileSync(process.env.DBM_REAL_CONFIG!, 'utf8'));

type Driver = 'mysql' | 'mariadb';
const portOf = (driver: Driver) => (driver === 'mysql' ? config.mysqlPort : config.mariaPort);
const connectionFor = (driver: Driver, username = 'root', password = config.mysqlPassword) => ({
  driver: 'mysql',
  host: 'localhost',
  port: portOf(driver),
  username,
  password,
  database: 'probe',
  tls_mode: 'verify-full',
});
async function query(request: APIRequestContext, driver: Driver, sql: string) {
  const response = await request.post(`${config.backendURL}/api/v1/query`, {
    headers: { Authorization: `Bearer ${config.token}` },
    // Generous server-side limit: the fixtures share a loaded host; 408 here is a timeout, not a result.
    data: { connection: connectionFor(driver), sql, timeout_ms: 60000 },
  });
  expect(response.status(), sql).toBe(200);
  const body = await response.json();
  const results = body.results as { rows: { value?: string }[][] }[];
  return (results[0]?.rows ?? []).map((row) => row.map((cell) => cell.value ?? null));
}
async function login(request: APIRequestContext, driver: Driver, user: string, password: string) {
  const response = await request.post(`${config.backendURL}/api/v1/connections/test`, {
    headers: { Authorization: `Bearer ${config.token}` },
    data: { connection: connectionFor(driver, user, password) },
  });
  return response.status();
}
async function connect(page: Page, driver: Driver) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Backend-Zugang' }).click();
  await page.getByLabel('Zugriffstoken').fill(config.token);
  await page.getByRole('button', { name: 'Übernehmen' }).click();
  await page.getByRole('button', { name: 'Verbindung hinzufügen', exact: true }).first().click();
  await page.getByRole('button', { name: 'MySQL / MariaDB' }).click();
  await page.getByLabel('Datenbank', { exact: true }).fill('probe');
  await page.getByLabel('Host', { exact: true }).fill('localhost');
  await page.getByLabel('Port', { exact: true }).fill(String(portOf(driver)));
  await page.getByLabel('Benutzername').fill('root');
  await page.getByLabel('Passwort', { exact: true }).fill(config.mysqlPassword);
  await page.getByRole('button', { name: 'Verbinden', exact: true }).click();
  await expect(page.getByText('Verbunden', { exact: true })).toBeVisible();
  await page.evaluate(() => {
    location.hash = '#/server/benutzer';
  });
  await expect(page.getByTestId('account-list')).toBeVisible();
}
const form = (page: Page) => page.getByRole('group', { name: 'Änderung vorbereiten' });

/** Confirms the shown plan (typed identity and secret only where the plan asks) and executes it once. */
async function confirmAndExecute(page: Page, secret?: string) {
  const confirmation = page.getByRole('group', { name: 'Plan bestätigen' });
  await confirmation.getByLabel('Ich habe den Plan und die Warnungen geprüft.').check();
  const typed = confirmation.getByLabel('Getippte Kontokennung');
  if (await typed.count()) {
    const target = (await confirmation.locator('code').first().innerText()).trim();
    await typed.fill(target + 'x');
    await expect(confirmation.getByRole('button', { name: 'Bestätigt ausführen' })).toBeDisabled();
    await typed.fill(target);
  }
  // drop, revoke and flush always ask for the extra self lock-out acknowledgement (backend rule).
  const self = confirmation.getByLabel(/Ich bestätige zusätzlich/);
  if (await self.count()) {
    await expect(confirmation.getByRole('button', { name: 'Bestätigt ausführen' })).toBeDisabled();
    await self.check();
  }
  const secretInput = confirmation.getByLabel('Neues Passwort');
  if (await secretInput.count()) {
    expect(secret, 'the plan asks for a secret').toBeDefined();
    await secretInput.fill(secret!);
  }
  const execute = confirmation.getByRole('button', { name: 'Bestätigt ausführen' });
  await expect(execute, await confirmation.innerText()).toBeEnabled();
  await execute.click();
  await expect(page.getByRole('status').filter({ hasText: 'Abgeschlossen.' })).toBeVisible();
  await page.getByRole('button', { name: 'Neuen Plan vorbereiten' }).click();
}

for (const driver of ['mysql', 'mariadb'] as const) {
  test(`${driver}: real account is created, granted, given a new password and dropped through the UI`, async ({
    page,
    request,
  }) => {
    const user = 'dbm_probe_' + randomBytes(3).toString('hex');
    const first = 'Pw1-' + randomBytes(12).toString('hex');
    const second = 'Pw2-' + randomBytes(12).toString('hex');
    const executes: string[] = [];
    page.on('request', (item) => {
      if (
        item.method() === 'POST' &&
        /\/api\/v15\/accounts\/(create|grant|password|drop)$/.test(item.url())
      )
        executes.push(item.url());
    });
    const users = async () =>
      (await query(request, driver, `SELECT host FROM mysql.user WHERE user='${user}'`)).map(
        (row) => row[0],
      );
    try {
      await connect(page, driver);

      // Create user@'%' with a password.
      await form(page).getByLabel('Aktion', { exact: true }).selectOption('create');
      await form(page).getByLabel('Neuer Name').fill(user);
      await form(page).getByLabel('Neuer Host').fill('%');
      await form(page).getByRole('button', { name: 'Plan anzeigen' }).click();
      await expect(page.getByRole('region', { name: 'Geplante SQL-Anweisungen' })).toContainText(
        'CREATE USER',
      );
      await expect(
        page.getByRole('region', { name: 'Geplante SQL-Anweisungen' }),
      ).not.toContainText(first);
      await confirmAndExecute(page, first);
      expect(await users()).toEqual(['%']);

      // Grant SELECT on the database probe: afterwards the new account can log in to it.
      await page.getByRole('button', { name: 'Liste neu laden' }).click();
      await page
        .getByTestId('account-list')
        .getByRole('button', { name: user, exact: true })
        .click();
      await form(page).getByLabel('Aktion', { exact: true }).selectOption('grant');
      await form(page).getByLabel('Geltungsbereich').selectOption('database');
      await form(page).getByLabel('Recht', { exact: true }).selectOption('SELECT');
      await form(page).getByLabel('Datenbank', { exact: true }).fill('probe');
      await form(page).getByRole('button', { name: 'Plan anzeigen' }).click();
      await expect(page.getByRole('region', { name: 'Geplante SQL-Anweisungen' })).toContainText(
        'GRANT SELECT',
      );
      await confirmAndExecute(page);
      const grants = (await query(request, driver, `SHOW GRANTS FOR '${user}'@'%'`)).flat();
      expect(grants.join('\n')).toMatch(/GRANT SELECT ON `probe`\.\*/);
      expect(await login(request, driver, user, first)).toBe(200);

      // Set a new password: the old one stops working, the new one logs in.
      await page
        .getByTestId('account-list')
        .getByRole('button', { name: user, exact: true })
        .click();
      await form(page).getByLabel('Aktion', { exact: true }).selectOption('password');
      await form(page).getByRole('button', { name: 'Plan anzeigen' }).click();
      await expect(
        page.getByRole('region', { name: 'Geplante SQL-Anweisungen' }),
      ).not.toContainText(second);
      await confirmAndExecute(page, second);
      expect(await login(request, driver, user, second)).toBe(200);
      expect(await login(request, driver, user, first)).not.toBe(200);

      // Drop: destructive, the exact account identity must be typed.
      await page.getByRole('button', { name: 'Liste neu laden' }).click();
      await page
        .getByTestId('account-list')
        .getByRole('button', { name: user, exact: true })
        .click();
      await form(page).getByLabel('Aktion', { exact: true }).selectOption('drop');
      await form(page).getByRole('button', { name: 'Plan anzeigen' }).click();
      await expect(page.getByRole('region', { name: 'Geplante SQL-Anweisungen' })).toContainText(
        'DROP USER',
      );
      await confirmAndExecute(page);
      expect(await users()).toEqual([]);
      expect(await login(request, driver, user, second)).not.toBe(200);
      expect(executes).toHaveLength(4);
    } finally {
      await query(request, driver, `DROP USER IF EXISTS '${user}'@'%'`);
    }
  });
}
