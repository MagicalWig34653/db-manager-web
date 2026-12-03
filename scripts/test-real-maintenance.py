#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
"""W-P10: run the production web UI table maintenance (plan, confirmation, typed name, result) against a real Go
backend with throwaway SQLite, PostgreSQL 18.6, MySQL 8.4 and MariaDB 12.3 (TLS verify-full). Target and neighbour
rows are read back through the generic SQL route after every action. Backend: DBM_BACKEND_REPO / DBM_BACKEND_REV."""
import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location('real_wave4', Path(__file__).resolve().parent / 'real_wave4.py')
h = importlib.util.module_from_spec(spec)
spec.loader.exec_module(h)


def prepare(backend, token, pg, ctx):
    # The spec creates and drops its own tables; it only needs the PostgreSQL database name of this harness.
    ctx['postgresDatabase'] = pg['database']


def main():
    h.harness('w-p10', 'tests/real/maintenance.spec.ts', [10], prepare, mysql=True)


if __name__ == '__main__':
    h.guarded(main)
