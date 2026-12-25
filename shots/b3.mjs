// Render the B3 proposal: today vs. two menus, closed and open, light and dark, phone and tablet.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const [repo, evidence, out] = process.argv.slice(2);
const { chromium } = createRequire(`${repo}/package.json`)('@playwright/test');

const table = ['Daten', 'Definition', 'Spalten', 'Indizes', 'Partitionen', 'Ersetzen', 'Import', 'Export', 'SQL-Stapel', 'Tabellenwartung', 'Operationen'];
const database = ['SQL', 'Übersicht', 'Suche', 'Tabelle anlegen', 'Import', 'Export', 'SQL-Stapel', 'Tabellenwartung', 'Präfix-Stapel', 'Programmobjekte', 'Datenbankaktionen'];

const menu = (small, value) => `<div class="menu"><span><small>${small}</small>${value}</span><span>⌄</span></div>`;
const list = (items, current) => `<ul>${items.map((i) => `<li${i === current ? ' class="on"' : ''}>${i === current ? '✓ ' : ''}${i}</li>`).join('')}</ul>`;
const rows = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<tr><td>${n}</td><td>Kundin Nummer ${n}</td><td>kunde${n}@example.org</td></tr>`).join('');
const card = `<div class="card"><h2>Daten</h2><table><tr><th>id</th><th>full_name</th><th>email</th></tr>${rows}</table></div>`;
const head = '<div class="top"><span>☰ &nbsp;Tabellenansicht</span><span>Serverzugang ●</span></div><h1>bookshop.customers</h1>';
const phone = (title, body, theme, width = 390) =>
  `<figure style="width:${width}px"><figcaption>${title}</figcaption><div class="screen ${theme}" style="width:${width}px">${body}</div></figure>`;

const closed = head + menu('Diese Tabelle', 'Daten') + menu('Ganze Datenbank bookshop', 'Funktion wählen') + card;
const openTable = head + menu('Diese Tabelle', 'Daten') + list(table, 'Daten');
const openDatabase = head + menu('Diese Tabelle', 'Daten') + menu('Ganze Datenbank bookshop', 'Funktion wählen') + list(database);

const css = `<style>
body{margin:0;padding:24px;font:15px -apple-system,sans-serif;background:#fff;color:#111;width:max-content}
h3{font-size:22px;margin:0 0 4px}p.q{margin:0 0 16px;font-size:17px;max-width:1200px}
.row{display:flex;gap:28px;align-items:flex-start;margin-bottom:28px}figure{margin:0}figcaption{font-weight:700;margin-bottom:8px;font-size:16px}
.screen{height:844px;overflow:hidden;border:2px solid #8a93a6;border-radius:18px;--bg:#f8f9fc;--fg:#17213a;--card:#fff;--line:#d5dae5;--muted:#5b657a;background:var(--bg);color:var(--fg)}
.screen.dark{--bg:#111827;--fg:#e5e9f2;--card:#1f2937;--line:#4b5568;--muted:#aab3c5}
.screen img{width:100%;display:block}
.top{display:flex;justify-content:space-between;padding:14px;border-bottom:1px solid var(--line);background:var(--card)}
h1{font-size:22px;margin:18px 14px 12px}
.menu{margin:0 14px 10px;border:1px solid var(--line);border-radius:10px;padding:10px 14px;display:flex;justify-content:space-between;background:var(--card)}
.menu small{color:var(--muted);display:block;font-size:12px}
ul{list-style:none;margin:0 14px;padding:4px 0;border:1px solid var(--line);border-radius:12px;background:var(--card)}
li{padding:12px 16px;border-top:1px solid var(--line)}li:first-child{border:0}li.on{font-weight:700}
.card{margin:16px 14px;border:1px solid var(--line);border-radius:14px;padding:16px;background:var(--card);font-size:13px}
.card h2{font-size:17px;margin:0 0 10px}table{border-collapse:collapse;width:100%}td,th{border-top:1px solid var(--line);padding:9px 6px;text-align:left}
</style>`;

const row = (theme, label) =>
  `<div class="row">${phone(`Heute (${label}): 23 Reiter vor den Daten`, `<img src="${pathToFileURL(`${evidence}/real/40-table-daten__390__${theme}.png`)}">`, theme)}` +
  phone('Vorschlag: zwei Menüs', closed, theme) +
  phone('Menü „Diese Tabelle“ offen (11)', openTable, theme) +
  phone('Menü „Ganze Datenbank“ offen (11)', openDatabase, theme) +
  '</div>';
const question = '<h3>B3: Reiter durch zwei Auswahlmenüs ersetzen?</h3><p class="q">Hier prüfen: Sollen die Reiter so in zwei Menüs wandern? Alle Funktionen bleiben erhalten; nur der doppelte Reiter „Tabelle“ entfällt, weil er die offene Tabelle ist. Noch nicht gebaut.</p>';
const tablet = `<div class="row">${phone('Tablet: Vorschlag', closed, 'light', 820)}${phone('Tablet: Menü offen', openDatabase, 'light', 820)}</div>`;

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, body] of [['B3-vorschlag', question + row('light', 'hell') + row('dark', 'dunkel')], ['B3-vorschlag-tablet', question + tablet]]) {
  const file = `${out}/${name}.html`;
  writeFileSync(file, `<!doctype html><meta charset="utf-8">${css}${body}`);
  await page.goto(pathToFileURL(file).href);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
}
await browser.close();
