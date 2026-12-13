#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
"""W-P09: run the production web UI (indexes) against a real Go backend with throwaway SQLite, PostgreSQL 18.6,
MySQL 8.4 and MariaDB 12.3 (TLS verify-full). Backend: DBM_BACKEND_REPO / DBM_BACKEND_REV (e.g. origin/main)."""
import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location('real_wave4', Path(__file__).resolve().parent / 'real_wave4.py')
h = importlib.util.module_from_spec(spec)
spec.loader.exec_module(h)


def prepare(backend, token, pg, ctx):
    def query(connection, sql):
        return h.api(backend, '/api/v1/query', token, {'connection': connection, 'sql': sql})
    lite = {'driver': 'sqlite', 'database': 'w4_idx'}
    for connection in (lite, pg, *(h.mysql_connection(ctx, system) for system in ('mysql', 'maria'))):
        # VARCHAR: MySQL and MariaDB cannot index a TEXT column without a prefix length.
        query(connection, 'CREATE TABLE orders (id INTEGER PRIMARY KEY, note VARCHAR(100))')
        query(connection, "INSERT INTO orders VALUES (1, 'a'), (2, 'b')")
    print('W-P09 real: synthetic fixtures created (SQLite, PostgreSQL, MySQL, MariaDB).', flush=True)


def main():
    h.harness('w-p09', 'tests/real/indexes.spec.ts', [13], prepare, mysql=True)


if __name__ == '__main__':
    h.guarded(main)
