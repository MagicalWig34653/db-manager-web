#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
"""W-P11: run the production web UI export wizard against a real Go backend (API 0.11) with throwaway SQLite,
PostgreSQL 18.6, MySQL 8.4 and MariaDB 12.3 (TLS verify-full). The downloaded SQL dumps are restored with independent
clients (sqlite3 module, psql, mysql, mariadb) into fresh databases and compared row by row with the source; JSON, CSV
and GZip are read back as well. Harness and backend source: scripts/real_wave4.py (DBM_BACKEND_REPO / DBM_BACKEND_REV,
DBM_EMBEDDED=1 for the assets embedded in the Go binary)."""
import csv, gzip, importlib.util, io, json, sqlite3
from pathlib import Path

spec = importlib.util.spec_from_file_location('real_wave4', Path(__file__).resolve().parent / 'real_wave4.py')
h = importlib.util.module_from_spec(spec)
spec.loader.exec_module(h)

TEXT = 'Grüße \'雪\', "x"\nzeile2 \\ backslash'
CANON = {
    'sqlite': 'SELECT quote(id), quote(v), quote(n), quote(b) FROM "odd""name" ORDER BY id',
    'postgres': "SELECT id::text, replace(quote_nullable(v), chr(10), '~LF~'), quote_nullable(n::text), coalesce(encode(b,'hex'),'NULL') FROM \"odd\"\"name\" ORDER BY id",
    # QUOTE() escapes backslash and quote but not the line feed, which would split the row in the batch client output (--raw).
    'mysql': "SELECT CAST(id AS CHAR), REPLACE(QUOTE(v), CHAR(10), '~LF~'), QUOTE(n), COALESCE(HEX(b),'NULL') FROM `odd\"name` ORDER BY id",
}
# dump file label -> (source connection key, canonical query, fixture container key)
SYSTEMS = {'sqlite': ('sqlite', 'sqlite', None), 'postgresql': ('postgres', 'postgres', None),
           'mysql': ('mysql', 'mysql', 'mysql'), 'mariadb': ('maria', 'mysql', 'maria')}


def connections(pg, ctx):
    return {'sqlite': {'driver': 'sqlite', 'database': 'p11_src'}, 'postgres': pg,
            'mysql': h.mysql_connection(ctx, 'mysql'), 'maria': h.mysql_connection(ctx, 'maria')}


def prepare(backend, token, pg, ctx):
    for key, connection in connections(pg, ctx).items():
        def query(sql):
            try:
                return h.api(backend, '/api/v1/query', token, {'connection': connection, 'sql': sql})
            except RuntimeError as error:
                raise RuntimeError(f'W-P11 synthetic {key} fixture: {error}') from None
        text = TEXT.replace("'", "''")
        if key == 'sqlite':
            query('CREATE TABLE "odd""name" (id INTEGER PRIMARY KEY, v TEXT, n TEXT, b BLOB)')
            blob, table = "X'00FF'", '"odd""name"'
        elif key == 'postgres':
            query('CREATE TABLE "odd""name" (id BIGINT PRIMARY KEY, v TEXT, n NUMERIC(40,20), b BYTEA)')
            blob, table = "decode('00ff','hex')", '"odd""name"'
        else:
            # MySQL and MariaDB read backslash escapes in string literals; the cell keeps a literal backslash.
            query('CREATE TABLE `odd"name` (id BIGINT PRIMARY KEY, v TEXT, n DECIMAL(40,20), b BLOB)')
            blob, table, text = "X'00FF'", '`odd"name`', text.replace('\\', '\\\\')
        query(f"INSERT INTO {table}(id, v, n, b) VALUES (1,'{text}','12345678901234567890.12345678901234567890',{blob}), (2,NULL,NULL,NULL), (3,'',NULL,{blob}), (9007199254740993,'-- DBMANAGER EXPORT COMPLETE','0.5',NULL)")
        query('CREATE TABLE t_big (id BIGINT PRIMARY KEY, v TEXT)')
        query('INSERT INTO t_big(id, v) VALUES ' + ', '.join(f"({i}, 'row{i}')" for i in range(1, 1001)))
    print('W-P11 real: synthetic fixtures created (SQLite, PostgreSQL, MySQL, MariaDB).', flush=True)


def canon_source(ctx, connection, canon):
    result = h.api(ctx['backendURL'], '/api/v1/query', ctx['token'], {'connection': connection, 'sql': CANON[canon]})['results'][0]
    return [[cell.get('value', 'NULL') if cell['kind'] != 'null' else 'NULL' for cell in row] for row in result['rows']]


def restore(ctx, label, container_key, sql):
    """Restore the dump into a fresh database with the system's own client; returns (rows, t_big count)."""
    if label == 'sqlite':
        restored = sqlite3.connect(':memory:')
        restored.executescript(sql.decode('utf-8'))
        rows = [[str(c) for c in r] for r in restored.execute(CANON['sqlite']).fetchall()]
        return rows, str(restored.execute('SELECT count(*) FROM t_big').fetchone()[0])
    if label == 'postgresql':
        def psql(database, statement=None, stdin=None):
            base = ['docker', 'exec', '-i', ctx['container'], 'psql', '-U', 'postgres', '-d', database, '-v', 'ON_ERROR_STOP=1']
            if stdin is None:
                return h.run(base + ['-At', '-F', '\x1f', '-c', statement])
            return h.run(base + ['-q'], input=stdin)
        psql('postgres', 'CREATE DATABASE p11_restore')
        psql('p11_restore', stdin=sql.decode('utf-8'))
        rows = [line.split('\x1f') for line in psql('p11_restore', CANON['postgres']).split('\n')]
        return rows, psql('p11_restore', 'SELECT count(*) FROM t_big')
    client = 'mysql' if container_key == 'mysql' else 'mariadb'
    def mysql(statement=None, stdin=None, database=None):
        # Local socket inside the fixture container; the password reaches the client through MYSQL_PWD, not argv.
        args = ['docker', 'exec', '-i', '-e', 'MYSQL_PWD=' + ctx['mysqlPassword'], ctx['mysqlContainers'][container_key],
                client, '-uroot', '--default-character-set=utf8mb4', '-B', '-N', '--raw']
        args += [database] if database else []
        return h.run(args + ([] if statement is None else ['-e', statement]), **({} if stdin is None else {'input': stdin}))
    mysql('CREATE DATABASE p11_restore CHARACTER SET utf8mb4')
    mysql(stdin=sql.decode('utf-8'), database='p11_restore')
    rows = [line.split('\t') for line in mysql(CANON['mysql'], database='p11_restore').split('\n')]
    return rows, mysql('SELECT count(*) FROM t_big', database='p11_restore')


def check(ctx, pg):
    dumps = Path(ctx['dumpDir'])
    sources = connections(pg, ctx)
    marker = b'-- DBMANAGER EXPORT COMPLETE\n'
    for label, (source, canon, container_key) in SYSTEMS.items():
        sql = (dumps / f'{label}-sql-export.sql').read_bytes()
        assert sql.endswith(b'\n' + marker), f'{label}: dump lacks the closing marker'
        assert gzip.decompress((dumps / f'{label}-sqlgz-export.sql.gz').read_bytes()) == sql, f'{label}: gzip dump differs from plain dump'
        document = json.loads((dumps / f'{label}-json-export.json').read_text(encoding='utf-8'))
        assert document['complete'] is True and document['format'] == 'dbmanager-export'
        rows = {t['table']['name']: t['rows'] for t in document['tables']}
        assert len(rows['t_big']) == 1000 and len(rows['odd"name']) == 4, f'{label}: JSON row counts'
        table = next(t for t in document['tables'] if t['table']['name'] == 'odd"name')
        assert all(len(r) == len(table['columns']) for r in table['rows'])
        assert [c.get('value') for c in table['rows'][0]][1] == TEXT, f'{label}: JSON text cell'
        records = list(csv.reader(io.StringIO((dumps / f'{label}-csv-export.csv').read_text(encoding='utf-8-sig'), newline='')))
        assert records[-1][0] == 'complete' and len(records) == 1 + 4 + 1, f'{label}: CSV records'
        assert not list(dumps.glob(f'{label}-cut-*')), f'{label}: an incomplete export was saved'
        expected = canon_source(ctx, sources[source], canon)
        assert len(expected) == 4
        actual, count = restore(ctx, label, container_key, sql)
        assert count == '1000', f'{label}: restored t_big has {count} rows'
        assert actual == expected, f'{label}: restored rows differ\n{actual}\n{expected}'
        print(f'W-P11 real: {label} dump restored into a fresh database and compared; JSON/CSV/GZip verified.', flush=True)


def main():
    h.harness('w-p11', 'tests/real/export-wizard.spec.ts', [11], prepare, check, mysql=True)


if __name__ == '__main__':
    h.guarded(main)
