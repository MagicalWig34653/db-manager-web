// Before/after pairs for the board, one picture per view and colour scheme.
import { chromium } from '@playwright/test';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const dir = process.argv[2];
// name, width, title, what to check, visible height of the crop
const items = [
  ['59-dialog-bulk-delete', 390, 'Zeilen löschen', 'Sind die Sätze ohne Fachwörter verständlich, und steht die lange Kennung erst unter den Knöpfen?', 1500],
  ['40-table-export', 390, 'Tabelle exportieren', 'Ist der Hinweis oben verständlich, und ist der lange Tabellenname ganz zu lesen?', 800],
  ['40-table-indizes', 390, 'Indizes', 'Sind die Sätze verständlich, ohne doppelte Überschrift?', 1500],
  ['40-table-spalten', 820, 'Spalten', 'Stehen die Aktionen wieder hinten (nach Standard)?', 900],
  ['40-table-spalten', 1280, 'Spalten', 'Stehen die Aktionen wieder hinten (nach Standard)?', 800],
  ['40-table-spalten', 390, 'Spalten', 'Bleiben die Knöpfe am Handy direkt neben dem Namen?', 900],
];
mkdirSync(`${dir}/pairs`, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, width, title, check, height] of items)
  for (const scheme of ['light', 'dark']) {
    const file = `crop__${name}__${width}__${scheme}.png`;
    if (!existsSync(`${dir}/${file}`) || !existsSync(`${dir}/before/${file}`)) {
      console.log('missing', file);
      continue;
    }
    const device = width === 390 ? 'Handy' : width === 820 ? 'Tablet' : 'Rechner';
    const column = Math.min(width, 900);
    const side = (label, src) => `<div style="width:${column}px"><h3 style="margin:0 0 6px">${label}</h3>
<div style="max-height:${height}px;overflow:hidden;border:2px solid #8a93a6"><img src="../${src}" style="width:${column}px;display:block"></div></div>`;
    const flow = width === 390 ? 'row' : 'column';
    const total = width === 390 ? 2 * column + 28 : column + 4;
    const html = `${dir}/pairs/${name}-${width}-${scheme}.html`;
    writeFileSync(html, `<!doctype html><meta charset="utf-8"><body style="margin:0;padding:20px;font:16px sans-serif;width:${total}px">
<h2 style="margin:0;font-size:20px">${title} (${device}, ${scheme === 'light' ? 'hell' : 'dunkel'})</h2>
<p style="margin:6px 0 12px">Hier prüfen: ${check}</p><div style="display:flex;flex-direction:${flow};gap:20px;align-items:flex-start">${side('Vorher', `before/${file}`)}${side('Nachher', file)}</div>`);
    await page.setViewportSize({ width: total + 40, height: 800 });
    await page.goto(pathToFileURL(html).href);
    await page.screenshot({ path: html.replace('.html', '.png'), fullPage: true });
  }
await browser.close();
