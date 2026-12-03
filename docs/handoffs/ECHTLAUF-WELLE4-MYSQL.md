# Handoff: Browser-Echtläufe Exportformate, Partitionen, Wartung und Konten gegen MySQL und MariaDB

Branch `test/echtlauf-export-partitionen-mysql`, Basis Web-`main` `d5ae5a6`. Backend-`main` `b3ebb8c`, alle Läufe gegen
die eingebetteten Assets (`DBM_EMBEDDED=1`, eingebettet ist Web `3e422dd`; zwischen `3e422dd` und `d5ae5a6` änderten sich
nur SQL-Formatierer, Konfigurationsspeicher-Test und Import-Echtlauf, keine der hier geprüften Oberflächen).

## Änderungen

- `scripts/real_wave4.py`: optional (`mysql=True`) wegwerfbares MySQL-8.4-/MariaDB-12.3-Paar aus `scripts/dbfix.py` des
  Backend-Quellstands (eigene CA, Datenbank `probe`, TLS verify-full); das Backend vertraut beiden CAs über ein Bündel.
  `DBM_REAL_GREP` filtert Tests. Aufräumen prüft, dass keine Fixture-Container übrig bleiben.
- Exportformate (`tests/real/export-formats.spec.ts`, `scripts/test-real-export-formats.py`): zusätzlich MySQL und MariaDB;
  die Dateien werden wie bisher mit unabhängigen Parsern (ElementTree, PyYAML, php, json, Entities, LaTeX) zurückgelesen.
- Partitionen (`tests/real/partitions.spec.ts`, `scripts/test-real-partitions.py`): Präfix-Stapel auch auf MySQL/MariaDB
  (ohne Blockadefall, weil DDL dort je Tabelle bestätigt wird); neu echte RANGE-Partitionen auf MySQL/MariaDB: festlegen,
  analysieren (Bestätigungsbox), leeren (falscher getippter Name hält den Knopf gesperrt), zusammenführen (REORGANIZE),
  löschen und Partitionierung entfernen; jeder Schritt über `information_schema.partitions` und Zeilenzahlen zurückgelesen.
- Wartung (`tests/real/maintenance.spec.ts`, neu `scripts/test-real-maintenance.py`): bisher ohne Runner; jetzt SQLite,
  PostgreSQL, MySQL und MariaDB (check, analyze, optimize, checksum), Ziel- und Nachbarzeilen nach jeder Aktion verglichen.
- Konten (neu `tests/real/accounts.spec.ts`, `scripts/test-real-accounts.py`): MySQL und MariaDB, Konto anlegen (Passwort
  nicht im Plan), GRANT SELECT auf `probe`, Passwort setzen, löschen (getippte Kennung und Selbstaussperr-Bestätigung).
  Unabhängig geprüft über `mysql.user`, `SHOW GRANTS` und echte Anmeldungen mit altem und neuem Passwort.
- `playwright.real.config.ts`: Erwartungsfrist 30 s statt 10 s, `actionTimeout` 30 s, Testfrist 180 s; die
  Setup-/Rückleseabfragen senden `timeout_ms: 60000`, die Downloads der Exportformate warten 60 s statt 15 s. Grund: Bei Rechnerlast über 100 lieferte `/api/v1/query` mit dem
  Standardlimit von 10 s (inklusive TLS-Verbindungsaufbau) 408, auch für PostgreSQL; mit den längeren Fristen liefen
  dieselben Tests unverändert grün. Langsame Antworten sind kein Fehler, falsche bleiben einer.

## Prüfstand (03.12.2026, Backend `b3ebb8c`, `DBM_EMBEDDED=1`)

| Lauf | Systeme | Ergebnis |
| --- | --- | --- |
| `test-real-export-formats.py` | SQLite, PostgreSQL, MySQL, MariaDB | 4 von 4, Parserprüfung aller vier |
| `test-real-partitions.py` | SQLite, PostgreSQL, MySQL, MariaDB | 8 von 8 |
| `test-real-maintenance.py` | SQLite, PostgreSQL, MySQL, MariaDB | 4 von 4 |
| `test-real-accounts.py` | MySQL, MariaDB | 2 von 2 |

Zusätzlich `npm run check` (0 Fehler), `npm run format:check`, `vitest run` (1245 grün, 1 übersprungen).
Rote Zwischenläufe: Last-Zeitüberschreitungen (408, PostgreSQL-Startbarriere nach 60 s, ein MySQL-Export-Download über
15 s, während parallel Vitest mit 91 Workern lief) und eine Lücke im neuen
Konten-Helfer (das Backend verlangt bei `drop` immer die Selbstaussperr-Bestätigung, gewollt laut
`accounts_plan.go`). Kein Produktfehler gefunden.

## Offen

- PostgreSQL-Rollen im Browser-Echtlauf (Konten nur MySQL/MariaDB); HASH/KEY/LIST-Partitionen und `coalesce` nur in der
  Backend-Suite; REPAIR (nur MyISAM/Aria/ARCHIVE/CSV) nicht im Browser geprüft.
- Exportwizard-Grundformate (`test-real-export.py`, SQL-Dump mit Rückspielen) weiter nur SQLite und PostgreSQL.
