#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
"""W-P14: run the production web UI (search and replace) against a real Go backend with throwaway SQLite,
PostgreSQL 18.6, MySQL 8.4 and MariaDB 12.3 (TLS verify-full). Backend: DBM_BACKEND_REPO / DBM_BACKEND_REV."""
import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location('real_wave4', Path(__file__).resolve().parent / 'real_wave4.py')
h = importlib.util.module_from_spec(spec)
spec.loader.exec_module(h)


def prepare(backend, token, pg, ctx):
    def query(connection, sql):
        return h.api(backend, '/api/v1/query', token, {'connection': connection, 'sql': sql})
    lite = {'driver': 'sqlite', 'database': 'w4_search'}
    for connection in (lite, pg, *(h.mysql_connection(ctx, system) for system in ('mysql', 'maria'))):
        query(connection, 'CREATE TABLE notes (id INTEGER PRIMARY KEY, body TEXT)')
        query(connection, "INSERT INTO notes VALUES (1, 'alpha foo'), (2, 'beta'), (3, 'foo foo')")
    print('W-P14 real: synthetic fixtures created (SQLite, PostgreSQL, MySQL, MariaDB).', flush=True)


def main():
    h.harness('w-p14', 'tests/real/search.spec.ts', [14], prepare, mysql=True)


if __name__ == '__main__':
    h.guarded(main)
