#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
"""W-P19: run the production web UI (program objects: views) against a real Go backend with throwaway SQLite,
PostgreSQL 18.6, MySQL 8.4 and MariaDB 12.3 (TLS verify-full). Backend: DBM_BACKEND_REPO / DBM_BACKEND_REV."""
import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location('real_wave4', Path(__file__).resolve().parent / 'real_wave4.py')
h = importlib.util.module_from_spec(spec)
spec.loader.exec_module(h)


def prepare(backend, token, pg, ctx):
    print('W-P19 real: fixtures are the throwaway databases of SQLite, PostgreSQL, MySQL and MariaDB.', flush=True)


def main():
    h.harness('w-p19', 'tests/real/programs.spec.ts', [16], prepare, mysql=True)


if __name__ == '__main__':
    h.guarded(main)
