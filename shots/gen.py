"""Write temporary screenshot specs into <repo>/tests/shots from the mocks of the e2e specs on origin/main."""
import pathlib
import re
import subprocess
import sys

repo = pathlib.Path(sys.argv[1])
target = repo / 'tests' / 'shots'
target.mkdir(exist_ok=True)

SHOT = """
const OUT = process.env.SHOTS!;
async function shot(page: Page, name: string, width: number, scheme: 'light' | 'dark', full = false) {
  await page.setViewportSize({ width, height: width < 500 ? 844 : 800 });
  await page.emulateMedia({ colorScheme: scheme });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/${name}__${width}__${scheme}.png`, fullPage: full });
}
async function all(page: Page, name: string, locator?: string, full = false) {
  for (const width of [1280, 390])
    for (const scheme of ['light', 'dark'] as const) {
      await page.setViewportSize({ width, height: width < 500 ? 844 : 800 });
      if (locator) await page.locator(locator).first().scrollIntoViewIfNeeded();
      await shot(page, name, width, scheme, full);
    }
}
"""


def prefix(spec):
    text = subprocess.run(['git', '-C', str(repo), 'show', f'origin/main:tests/browser/{spec}.spec.ts'],
                          capture_output=True, text=True, check=True).stdout
    text = text.replace("name: 'Backend-Zugang'", 'name: /Backend-Zugang|Serverzugang/')
    text = text.replace("getByLabel('Zugriffstoken')", 'getByLabel(/Zugriffstoken|Zugangsschlüssel/)')
    return text[: re.search(r'^test\(', text, re.M).start()] + SHOT


def write(spec, tests):
    (target / f'{spec}.spec.ts').write_text(prefix(spec) + tests)


write('search', """
test('b1', async ({ page }) => {
  await mockBackend(page);
  await connect(page);
  await page.getByRole('navigation', { name: 'Arbeitsbereich' }).getByRole('button', { name: 'Suche', exact: true }).click();
  await page.getByRole('region', { name: 'Suche' }).getByRole('button', { name: 'main.orders' }).click();
  await page.getByRole('checkbox', { name: 'note', exact: true }).check();
  await all(page, 'b1-suche');
});
""")
write('accounts', """
test('b2', async ({ page }) => {
  await mockBackend(page);
  const item = (name: string) => ({ account: { name, host: 'localhost' }, current: false, login: true,
    locked: false, auth_plugin: null, ssl_type: null, limits: {}, attributes: [] });
  await page.route('**/api/v15/accounts/list', (route) =>
    route.fulfill({ json: { accounts: [item(''), item('root'), item('report')], truncated: false } }));
  await page.goto('/#/server/benutzer');
  await page.getByRole('button', { name: 'Verbindung hinzufügen', exact: true }).first().click();
  await page.getByRole('button', { name: /MySQL \\/ MariaDB/ }).click();
  await page.getByLabel('Host', { exact: true }).fill('fixture.invalid');
  await page.getByLabel('Benutzername', { exact: true }).fill('synthetic');
  await page.getByLabel('Datenbank', { exact: true }).fill('synthetic');
  await page.getByRole('button', { name: 'Verbinden', exact: true }).click();
  await expect(page.getByText('Verbunden', { exact: true })).toBeVisible();
  await page.evaluate(() => { location.hash = '#/server/benutzer'; });
  await page.waitForTimeout(1500);
  await all(page, 'b2-konten');
});
""")
for spec, name in (('indexes', 's11-indizes'), ('columns', 's11-spalten')):
    write(spec, f"""
test('s11', async ({{ page }}) => {{
  await mockBackend(page);
  await open(page);
  await all(page, '{name}', 'table');
}});
""")
write('export', """
test('s10', async ({ page }) => {
  await mockBackend(page, () => 'complete', []);
  await page.goto('/');
  await connect(page);
  await page.goto('/#/db/synthetic/export');
  await expect(page.getByTestId('export-panel')).toBeVisible();
  await all(page, 's7-export', '[data-testid="problems"]');
  await all(page, 's10-export', '[data-testid="timeout"]');
});
""")
write('sql-batch', """
test('s5', async ({ page }) => {
  await open(page);
  await all(page, 's5-stapel', undefined, true);
});
""")
write('table-create', """
test('s7', async ({ page }) => {
  await mockBackend(page);
  await open(page);
  await all(page, 's7-tabelle', '[data-testid="create-issues"]');
});
""")
write('bulk', """
test('s3', async ({ page }) => {
  await mockBackend(page);
  await openTable(page);
  await all(page, 's3-daten', 'table');
});
""")
write('search', (target / 'search.spec.ts').read_text()[len(prefix('search')):] + """
test('s1', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(800);
  await all(page, 's1-start');
});
test('s8', async ({ page }) => {
  await mockBackend(page);
  await page.route('**/api/v1/connections/test', (route) =>
    route.fulfill({ status: 422, json: { error: { code: 'database_error', message: 'x' } } }));
  await page.goto('/');
  await page.getByRole('button', { name: /Backend-Zugang|Serverzugang/ }).click();
  await page.getByLabel(/Zugriffstoken|Zugangsschlüssel/).fill('synthetic-token');
  await page.getByRole('button', { name: 'Übernehmen' }).click();
  await page.getByRole('button', { name: 'Verbindung hinzufügen', exact: true }).first().click();
  await page.getByLabel('Datenbank', { exact: true }).fill('synthetic');
  await page.getByRole('button', { name: 'Verbindung testen' }).click();
  await page.waitForTimeout(800);
  await all(page, 's8-anmeldung');
});
for (const [name, hang] of [['s6-laden', true], ['s9-fehler', false]] as const)
  test(name, async ({ page }) => {
    await mockBackend(page);
    await connect(page);
    await page.route('**/api/v2/**', async (route) => {
      if (!hang) await route.abort();
    });
    await page.getByRole('button', { name: /orders/ }).first().click();
    await page.waitForTimeout(1500);
    await all(page, name, '.table-feedback');
  });
""")
if len(sys.argv) > 2:
    with open(target / 'sql-batch.spec.ts', 'a') as f:
        f.write("""
test('s4 proposal', async ({ page }) => {
  await open(page);
  await page.getByTestId('batch-driver-reason').evaluate((first) => {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = '\u25b8 Hinweise und Grenzen';
    summary.style.cssText = 'font-weight:700;list-style:none;padding:12px 0';
    details.append(summary);
    first.before(details);
    while (details.nextElementSibling && details.nextElementSibling.tagName !== 'FORM')
      details.append(details.nextElementSibling);
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.waitForTimeout(1500);
  await page.getByTestId('sql-batch-panel').screenshot({ path: `${OUT}/s4-proposal.png` });
});
""")
    with open(target / 'sql-batch.spec.ts', 'a') as f:
        f.write("""
test('s4 today', async ({ page }) => {
  await open(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.waitForTimeout(1500);
  await page.getByTestId('sql-batch-panel').screenshot({ path: `${OUT}/s4-today.png` });
});
""")
(repo / 'playwright.shots.config.ts').write_text("""import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/shots',
  workers: 1,
  timeout: 60000,
  outputDir: 'node_modules/.cache/shots-results',
  use: { baseURL: `http://127.0.0.1:${process.env.PORT}`, browserName: 'chromium', locale: 'de-DE', actionTimeout: 8000 },
  webServer: { command: `npm run dev -- --port ${process.env.PORT} --strictPort`, url: `http://127.0.0.1:${process.env.PORT}`, reuseExistingServer: false },
});
""")
if (target.parent.parent / 'src').exists() and len(sys.argv) > 2:
    (target / 'b3.spec.ts').write_text("""import { test } from '@playwright/test';
test('b3 mockup', async ({ page }) => {
  await page.setViewportSize({ width: 860, height: 940 });
  await page.goto('file://%s');
  await page.screenshot({ path: `${process.env.SHOTS}/b3-mockup.png`, fullPage: true });
});
""" % (sys.argv[2]))
