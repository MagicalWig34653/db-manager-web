// SPDX-License-Identifier: AGPL-3.0-only
// Static guards for HIG findings S1, S2, S5 and S10 (card A5D40FF1).
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { t } from './i18n';

const files = readdirSync('src', { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.(svelte|css)$/.test(file))
  .map((file) => `src/${file}`);
const offending = (pattern: RegExp) =>
  files.flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(pattern)].map((match) => `${file}: ${match[0]}`),
  );

describe('HIG guards', () => {
  it('has no markup in translated strings', () => {
    for (const file of ['src/lib/i18n/de.ts', 'src/lib/i18n/en.ts'])
      expect(readFileSync(file, 'utf8')).not.toContain('<br');
  });
  it('uses no font size below 11px', () => {
    expect(offending(/font-size:\s*([1-9]|10)px/g)).toEqual([]);
  });
  it('does not hard-code light backgrounds or dark red text', () => {
    expect(offending(/(background:\s*white\b|#9b341d)/g)).toEqual([]);
  });
  it('uses no jargon the second review named (S4)', () => {
    expect(readFileSync('src/lib/i18n/de.ts', 'utf8')).not.toMatch(
      /(?<![A-Za-z])Statement(s|fehler)?\b(?!})|Prüfsumme'|Plan-Prüfsumme|Stapeltransaktion|Der Client/,
    );
  });
  it('uses no batch jargon in the English texts either (S4)', () => {
    expect(readFileSync('src/lib/i18n/en.ts', 'utf8')).not.toMatch(
      /atomic batch|The client aborts/,
    );
  });
  it('uses no term or best-effort jargon (S4)', () => {
    expect(readFileSync('src/lib/i18n/de.ts', 'utf8')).not.toMatch(
      /\bTerm(e)?\b|Schlüsselterm|Hilfsterm|best effort/,
    );
    expect(readFileSync('src/lib/i18n/en.ts', 'utf8')).not.toMatch(
      /(Remove|Key|Auxiliary) term|best[ -]effort/,
    );
  });
  it('uses the singular for one row', () => {
    expect(t('bulk.context', { table: 'x', count: 1 })).toBe('x · 1 Zeile');
    expect(t('bulk.context', { table: 'x', count: 2 })).toBe('x · 2 Zeilen');
  });
  it('shows no request parameter names in translated strings (S4)', () => {
    for (const file of ['src/lib/i18n/de.ts', 'src/lib/i18n/en.ts'])
      expect(readFileSync(file, 'utf8')).not.toMatch(/\b[a-z]+_[a-z_]+=(true|false)\b/);
  });
});
