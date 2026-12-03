#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
"""W-P15: run the production web UI user accounts (create, grant, password, drop) against a real Go backend with
throwaway MySQL 8.4 and MariaDB 12.3 (TLS verify-full, root of the dbfix fixture). Effects are read back as root and
through real logins. Backend: DBM_BACKEND_REPO / DBM_BACKEND_REV. PostgreSQL roles are covered by the backend suite."""
import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location('real_wave4', Path(__file__).resolve().parent / 'real_wave4.py')
h = importlib.util.module_from_spec(spec)
spec.loader.exec_module(h)


def main():
    h.harness('w-p15', 'tests/real/accounts.spec.ts', [15], lambda backend, token, pg, ctx: None, mysql=True)


if __name__ == '__main__':
    h.guarded(main)
