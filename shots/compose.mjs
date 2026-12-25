// Put each before/after pair on one captioned picture.
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const pairs = [
  ['B1-suche', 'b1-suche__390__light', 'B1 Suche am Handy', 'Sind Suchfeld und Tabellenknopf als Bedienelemente erkennbar?'],
  ['B2-konten', 'b2-konten__1280__light', 'B2 Benutzer und Rechte (Rechner)', 'Erscheinen die Konten, obwohl es ein namenloses Konto gibt?'],
  ['S1-S2-start', 's1-start__1280__light', 'S1/S2 Startseite (Rechner)', 'Kein HTML-Code mehr im Text, keine winzige Schrift.'],
  ['S3-daten', 's3-daten__390__light', 'S3 Tabellendaten am Handy', 'Lassen sich Kästchen und Zellen gut antippen?'],
  ['S5-stapel', 's5-stapel__390__dark', 'S5 SQL-Stapel dunkel', 'Sind die roten Warnungen lesbar?'],
  ['S6-laden', 's6-laden__390__light', 'S6 Laden einer Tabelle', 'Zeigt ein Platzhalter, dass gleich Inhalt kommt?'],
  ['S7-anlegen', 's7-tabelle__390__light', 'S7 Tabelle anlegen, frisch geöffnet', 'Kein roter Fehler, bevor etwas getan wurde.'],
  ['S8-anmeldung', 's8-anmeldung__390__light', 'S8 Verbindung testen schlägt fehl', 'Sagt die Meldung, was zu prüfen ist?'],
  ['S9-fehler', 's9-fehler__390__light', 'S9 Tabelle lädt nicht', 'Gibt es „Erneut versuchen“?'],
  ['S10-export', 's10-export__390__dark', 'S10 Export dunkel', 'Sind die Zahlen- und Namensfelder lesbar?'],
  ['S11-spalten', 's11-spalten__390__light', 'S11 Spalten am Handy', 'Stehen Namen und Typen in einer Zeile?'],
  ['S11-indizes', 's11-indizes__390__light', 'S11 Indizes am Handy (S4: Gründe zusammengefasst)', 'Nichts mitten im Wort umgebrochen; Grund steht nur einmal.'],
];
mkdirSync('out/pairs', { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
for (const [name, shot, title, check] of pairs) {
  const width = shot.includes('__1280__') ? 1280 : 390;
  const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:24px;font:17px sans-serif;background:#fff;color:#111;width:max-content}
  .row{display:flex;gap:28px;align-items:flex-start}figure{margin:0}figcaption{font-weight:700;margin-bottom:8px}
  img{width:${width}px;border:2px solid #8a93a6;display:block}</style>
  <h2 style="margin:0 0 4px">${title}</h2><p style="margin:0 0 16px">Hier prüfen: ${check}</p><div class="row">
  <figure><figcaption>Vorher</figcaption><img src="../before/${shot}.png"></figure>
  <figure><figcaption style="color:#1b5e20">Nachher</figcaption><img src="../after/${shot}.png"></figure></div>`;
  writeFileSync(`out/pairs/${name}.html`, html);
  await page.goto(pathToFileURL(`out/pairs/${name}.html`).href);
  await page.screenshot({ path: `out/pairs/${name}.png`, fullPage: true });
}
await page.setContent('<body></body>');
writeFileSync('out/pairs/S4-vorschlag.html', `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:24px;font:17px sans-serif;background:#fff;color:#111;width:max-content}
.row{display:flex;gap:28px;align-items:flex-start}figure{margin:0}figcaption{font-weight:700;margin-bottom:8px}
.crop{width:390px;height:844px;overflow:hidden;border:2px solid #8a93a6}img{width:390px;display:block}</style>
<h2 style="margin:0 0 4px">SQL-Stapel am Handy: langen Hinweistext einklappen?</h2><p style="margin:0 0 16px">Hier prüfen: Soll der Text so eingeklappt werden? Noch nicht gebaut.</p><div class="row">
<figure><figcaption>Heute</figcaption><div class="crop"><img src="../after/s4-today.png"></div></figure>
<figure><figcaption style="color:#1b5e20">Vorschlag</figcaption><div class="crop"><img src="../after/s4-proposal.png"></div></figure></div>`);
await page.goto(pathToFileURL('out/pairs/S4-vorschlag.html').href);
await page.screenshot({ path: 'out/pairs/S4-vorschlag.png', fullPage: true });
await browser.close();
