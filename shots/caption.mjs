// One captioned picture per real-server screenshot that goes to the board.
import { chromium } from '@playwright/test';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const dir = process.argv[2];
const items = [
  ['07-connect-wrong-password', 390, 'Falsches Passwort', 'Sagt die rot umrandete Meldung, was zu tun ist?'],
  ['10-server-benutzer', 390, 'Benutzer und Rechte', 'Ist die umrandete Kontenliste lesbar (seitlich wischbar)?'],
  ['10-server-benutzer', 1280, 'Benutzer und Rechte', 'Erscheinen die Konten in der umrandeten Liste?'],
  ['40-table-daten', 390, 'Tabellendaten', 'Sind die Daten in der umrandeten Tabelle lesbar?'],
  ['32-sql-error', 390, 'SQL mit Fehler', 'Versteht man an der umrandeten Meldung, was zu tun ist?'],
  ['40-table-export', 390, 'Tabelle exportieren', 'Bleibt die umrandete Auswahl im Bildschirm?'],
  ['40-table-spalten', 390, 'Spalten ändern', 'Sind die Knöpfe je Spalte (umrandet) im Bild?'],
  ['40-table-spalten', 820, 'Spalten ändern', 'Sind die Knöpfe je Spalte (umrandet) im Bild?'],
  ['40-table-indizes', 390, 'Indizes', 'Sagt der umrandete Satz, dass man wischen kann?'],
  ['40-table-indizes', 820, 'Indizes', 'Ist die Tabelle lesbar, ohne Umbruch im Wort?'],
  ['20-db-tabelle-anlegen', 390, 'Tabelle anlegen, frisch geöffnet', 'Der umrandete Hinweis nennt nur, was noch fehlt.'],
  ['59-dialog-bulk-delete', 390, 'Zeilen löschen', 'Ist die umrandete Zeile verständlich benannt?'],
  ['60-loading-table', 390, 'Tabelle lädt', 'Zeigt der umrandete Platzhalter, dass etwas kommt?'],
  ['61-error-table', 390, 'Tabelle lädt nicht', 'Ist klar, wie man es erneut versucht?'],
];
mkdirSync(`${dir}/captioned`, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, width, title, check] of items)
  for (const scheme of ['light', 'dark']) {
    const file = `${name}__${width}__${scheme}.png`;
    if (!existsSync(`${dir}/${file}`)) continue;
    const look = scheme === 'light' ? 'hell' : 'dunkel';
    const html = `${dir}/captioned/${name}-${width}-${scheme}.html`;
    writeFileSync(html, `<!doctype html><meta charset="utf-8"><body style="margin:0;padding:20px;font:16px sans-serif;width:${width}px">
<h2 style="margin:0;font-size:20px">${title} (${width === 390 ? 'Handy' : width === 820 ? 'Tablet' : 'Rechner'}, ${look})</h2>
<p style="margin:6px 0 12px">Hier prüfen: ${check}</p><img src="../${file}" style="width:${width}px;border:2px solid #8a93a6;display:block">`);
    await page.goto(pathToFileURL(html).href);
    await page.screenshot({ path: html.replace('.html', '.png'), fullPage: true });
  }
await browser.close();
