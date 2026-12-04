// SPDX-License-Identifier: AGPL-3.0-only
// Re-review (W-P16) confirmed formatter defects. it.fails = confirmed defect (assertion states correct behavior);
// it turns red as soon as the defect is fixed, then switch to it().
import { describe, expect, it } from 'vitest';
import { formatSql, MAX_FORMAT_LENGTH } from './format';
import { costRatio } from '$lib/testing/timing';
import type { Driver } from '$lib/workbench';

describe('formatter changes more than whitespace (confirmed on real servers)', () => {
  // Real PostgreSQL 18.6: SELECT 'x'<newline>'y' -> 'xy', but SELECT 'x' 'y' is a syntax error (42601).
  it('PG: newline between adjacent string literals is significant (continuation)', () => {
    for (const sql of [
      "SELECT 'x'\n'y'",
      "SELECT B'1'\n'0'",
      "SELECT X'41'\n'42'",
      "SELECT 'x'\r\n'y'",
      "SELECT 'x' /* c */\n'y'",
    ]) {
      const out = formatSql(sql, 'postgresql');
      expect(out === null || /'\s*(?:\/\*[^]*?\*\/)?\s*\n\s*'/.test(out), JSON.stringify(sql)).toBe(
        true,
      );
    }
  });
  // Real SQLite: ?1 is a numbered parameter, "? 1" is a syntax error.
  it('SQLite: ?NNN parameters stay one token', () => {
    expect(formatSql('SELECT ?1, ?23', 'sqlite')).toContain('?1');
    expect(formatSql('SELECT ?1, ?23', 'sqlite')).toContain('?23');
  });
  // SQLite and PostgreSQL do not treat U+000B as whitespace (syntax error); the formatter turns it into a space.
  // Real SQLite: @v(1=1) is ONE variable token with a TCL-style suffix; "(1 = 1)" makes it an illegal token.
  it('SQLite: whitespace inside @name(...) / $name(...) variable suffix is not changed', () => {
    const out = formatSql('SELECT @v(1=1)', 'sqlite');
    expect(out === null || out.includes('(1=1)')).toBe(true);
  });
  it('U+000B (vertical tab) is not turned into valid SQL on SQLite', () => {
    const out = formatSql('SELECT\u000b1', 'sqlite');
    expect(out === null || out.includes('\u000b')).toBe(true);
  });
  it('MySQL NO_BACKSLASH_ESCAPES: no silent respacing of literals when backslash-quote pairs mislead the lexer', () => {
    // Under NO_BACKSLASH_ESCAPES the statement is  'a\'  ,  'b  c'  ... the lexer reads \' as an escape.
    const sql = "select '\\','\\ '\nx\\''";
    const out = formatSql(sql, 'mysql');
    expect(out === null || out.replace(/[ \t\r\n]+/g, '') === sql.replace(/[ \t\r\n]+/g, '')).toBe(
      true,
    );
    // literals (server view: backslash is a plain character) must be byte identical
    const lits = (text: string) => text.match(/'[^']*'/g)?.join('|');
    expect(out === null || lits(out) === lits(sql)).toBe(true);
  });
});

// Harmless baseline for timing: a plain select list of the given length.
const plainSelect = (length: number) => 'select ' + 'a,'.repeat((length - 8) >> 1) + 'b';

describe('formatter limits hold', () => {
  it('refuses above 100000 characters and above nesting 40, quickly', () => {
    expect(formatSql('SELECT 1' + ' '.repeat(100_001), 'sqlite')).toBeNull();
    expect(formatSql('SELECT ' + '('.repeat(41) + '1' + ')'.repeat(41), 'sqlite')).toBeNull();
    expect(formatSql('SELECT ' + '('.repeat(40) + '1' + ')'.repeat(40), 'sqlite')).not.toBeNull();
    const refusals = () => {
      formatSql('SELECT 1' + ' '.repeat(100_001), 'sqlite');
      formatSql('SELECT ' + '('.repeat(41) + '1' + ')'.repeat(41), 'sqlite');
    };
    const full = plainSelect(MAX_FORMAT_LENGTH);
    expect(costRatio(refusals, () => formatSql(full, 'sqlite'))).toBeLessThan(5);
  });
  it('SQLite open bracket identifier is refused', () =>
    expect(formatSql('select [open', 'sqlite')).toBeNull());
  it('PG open dollar quote is refused', () =>
    expect(formatSql('select $a$ open', 'postgresql')).toBeNull());
  // A fixed wall-clock limit flaked on loaded CI runners (1685 ms on 3.12.). Each pathological
  // input is measured against a plain select list of the same length on the same machine, so
  // runner load cancels out: about 1x now, 11x to 17x with the quadratic defect fixed in b864929.
  // All inputs stay below MAX_FORMAT_LENGTH so they reach the formatter, not the length refusal.
  it('pathological inputs cost no more than a plain query of the same length', () => {
    const cases: [string, Driver][] = [
      ['SELECT 1 WHERE ' + ') AND '.repeat(15000), 'sqlite'],
      ['select 1 where x ' + 'or ) '.repeat(15000), 'sqlite'],
      ['select ' + 'a,'.repeat(40000) + 'b', 'sqlite'],
      ['select 1 where ' + 'a between 1 and 2 and '.repeat(4000) + '1', 'sqlite'],
      ['/*'.repeat(24000) + '*/'.repeat(24000) + 'select 1', 'postgresql'],
      ['select (1) '.repeat(9000), 'mysql'],
    ];
    for (const [sql, d] of cases) {
      expect(sql.length).toBeLessThanOrEqual(MAX_FORMAT_LENGTH);
      const plain = plainSelect(sql.length);
      const ratio = costRatio(
        () => formatSql(sql, d),
        () => formatSql(plain, d),
      );
      expect(ratio, sql.slice(0, 30)).toBeLessThan(5);
    }
  }, 60_000); // 6 cases x 12 runs of ~100 kB took 7 s on a CI runner; the ratio is the check, not this limit
  it('refuses DELIMITER, routine bodies and open literals', () => {
    for (const sql of [
      'DELIMITER //\nCREATE PROCEDURE p() BEGIN SELECT 1; END//',
      'CREATE FUNCTION f() RETURNS int BEGIN RETURN 1; END',
      'create trigger t before insert on x for each row set new.a = 1',
      "select 'open",
      'select /* open',
      'select "open',
      'DO $$ begin end $$',
    ])
      for (const d of ['sqlite', 'mysql', 'postgresql'] as const)
        expect(formatSql(sql, d), `${d}: ${sql}`).toBeNull();
  });
});
