# Entscheidungen (kurz)

Kurze Einträge; ausführliche ADRs liegen unter [decisions/](decisions/).

## 2026-12-25: Zwei Auswahlmenüs am Handy und Tablet, SQL-Hinweise eingeklappt (Karte 402986A6)

- **Entscheidung:** (Lino, Fragen 3E37D74B und 4225C820) Bis 900 px Breite und auf Touch-Geräten bis 1366 px stehen statt der
  zwei Reiterreihen die Menüs „Diese Tabelle“ und „Ganze Datenbank“, darüber der Tabellenname; am Rechner bleibt alles. Die
  Hinweise und Grenzen des SQL-Stapels sind in allen Breiten eingeklappt.
- **Grund:** Vorschlagsbilder B3 und S4. Die Frage zum SQL-Stapel nennt keine Gerätegrenze; eine zweite Fassung nur für den
  Rechner wäre ein Sonderweg. Der Reiter „Tabelle“ fällt in den Menüs weg, er war die offene Tabelle selbst.

## 2026-12-24: HIG-Behebung (Karte 402986A6, Prüfung A5D40FF1)

- **Entscheidung:** In der Oberfläche heißt es „Server“ statt „Backend“, „Serverzugang“ statt „Backend-Zugang“ und „Zugangsschlüssel“
  statt „Zugriffstoken“. Anonyme MariaDB/MySQL-Konten (leerer Name) werden gezählt und ausgeblendet, statt die Kontenliste zu verwerfen.
  Die Reiterleisten (B3) bleiben unverändert, bis Lino den Bildvorschlag angenommen hat.
- **Grund:** Befund S4 (Entwicklersprache) und B2; der API-Vertrag verlangt Kontonamen mit mindestens einem Zeichen, ein solches
  Konto ließe sich nicht bearbeiten. Der Server meldet falsches Passwort, SQL-Fehler und Rechtefehler mit demselben Code
  `database_error`; die Oberfläche unterscheidet daher nur nach Schritt (Anmelden oder Anweisung), nicht nach Ursache.

## 2026-12-25: Offen aus der HIG-Behebung (Karte 402986A6)

- **Entscheidung:** Die langen Hinweis- und Grenzwerttexte (Rest von S4) werden wie die Reiterleisten (B3) erst nach Linos Ja
  zum Bildvorschlag umgebaut. „Erneut versuchen“ lädt weiterhin die erste Seite der Tabelle.
- **Grund:** Einklappen ist deutlich sichtbar. Die gemerkte Seite ist ein Komfortpunkt aus dem Gegenlesen, kein HIG-Befund.

## 2026-12-13: Wachstumsvergleich misst bei Ausreißern neu

- **Entscheidung:** `growthRatio` (`src/lib/testing/timing.ts`) misst ein Verhältnis ab 8 bis zu dreimal und nimmt das kleinste.
- **Grund:** Auf dem Web-`main` schlug `attack.test.ts` („84 kB in linearer Zeit“) auf einem ausgelasteten CI-Runner mit 8,11 gegen die
  Grenze 8 fehl (Commits `340b599`, `c4c8247`; normal 2 bis 3). Eine Lastspitze traf alle Läufe der großen Eingabe. Quadratischer
  Code bleibt in jedem Versuch bei etwa 16 und fällt weiter durch (Test `timing.test.ts`, vorher rot: 9 statt unter 8).

## 2026-12-13: PostgreSQL-Rollen im Browser-Echtlauf (Konten, API 0.15)

- **Entscheidung:** `tests/real/accounts.spec.ts` deckt neben MySQL und MariaDB auch PostgreSQL-Rollen ab (anlegen, `CREATE` auf der
  Datenbank vergeben, Passwort ändern, Löschen mit bestehender Berechtigung wird abgewiesen, Entziehen, Löschen); Wirkung über
  `pg_roles`, `has_database_privilege` und echte Anmeldungen zurückgelesen.
- **Grund:** Der Lauf am 13.12. (Backend `5a85370`, 3/3 grün) belegt: `DROP ROLE` mit bestehender Berechtigung zeigt in der
  Oberfläche „Abgewiesen. Abhängigkeiten verhindern die Änderung.“ und ändert nichts; kein Produktfehler. Das Löschen im Test
  zuerst ohne Entziehen zu erwarten war ein Testfehler (erster roter Lauf).

## 2026-12-13: Echtlauf Indizes läuft auf dem gemeinsamen Harness gegen alle vier Systeme

- **Entscheidung:** `scripts/test-real-indexes.py` nutzt `real_wave4.py` (SQLite, PostgreSQL, MySQL 8.4, MariaDB 12.3,
  TLS verify-full) statt eines eigenen SQLite-Aufbaus; `tests/real/indexes.spec.ts` läuft je System. Verglichen werden
  nur die Zeilen der Antwort, nicht die ganze Antwort (`duration_ms` unterscheidet sich zwischen zwei gleichen Abfragen).
- **Ergänzung (13.12.):** Ebenso `test-real-search.py` (Suche und Ersetzen) und `test-real-programs.py` (Views anlegen, ersetzen,
  löschen); beide gegen Backend `5a85370` auf allen vier Systemen im ersten Lauf 4/4 grün, kein Produktfehler. Die
  Schaltflächen der Seitenleiste werden über `^(\S+\.)?<Name>$` gefunden, weil die Beschriftung je System mit oder ohne Schema erscheint.
- **Grund:** Keine zweite Lösung neben dem Harness der Wellen-4-Läufe. Erster Lauf am 13.12. (Backend `5a85370`): SQLite grün,
  die anderen drei nur im Antwortvergleich rot; mit Zeilenvergleich 4/4 grün, kein Produktfehler.

## 2026-12-13: Echtlauf-Vergleich maskiert Zeilenumbrüche je System selbst

- **Entscheidung:** `scripts/test-real-export.py` vergleicht die zurückgespielten Zeilen über eine
  Abfrage je System; Zeilenumbrüche werden in der Abfrage durch `~LF~` ersetzt (PostgreSQL und MySQL/MariaDB
  gleich). Quelle und Rückspiel laufen durch dieselbe Abfrage.
- **Grund:** MySQL-`QUOTE()` maskiert Backslash und Anführungszeichen, aber nicht den Zeilenumbruch. Der Batch-Client
  (`--raw`) gab ihn roh aus, das Skript zerlegte die Zeile, und der Vergleich schlug fehl, obwohl Dump und Daten
  gleich waren (Echtlauf Exportwizard MySQL/MariaDB am 13.12., Backend `5a85370`: Playwright 4/4 grün, nur dieser
  Vergleich rot; mit Fix alle vier Systeme grün).

## 2026-12-04: Laufzeittests messen relativ, nicht gegen eine feste Wanduhr

- **Entscheidung:** Unit-Tests, die Laufzeit absichern, vergleichen Messungen auf derselben
  Maschine statt gegen feste Millisekunden (Helfer `src/lib/testing/timing.ts`: aufgewärmt, abwechselnd
  gemessen, bestes von 5; die 35 Fälle à 1 MiB in `pin6.differential.test.ts` bestes von 2, damit die Suite schnell bleibt):
  - Ausreißer bei bestimmten Eingaben: gegen eine harmlose Eingabe gleicher Länge (`costRatio`, höchstens 5-fach).
  - Allgemein überlineares Verhalten: 4-fache gegen einfache Eingabegröße (`growthRatio`, höchstens 8-fach;
    linear etwa 4, quadratisch etwa 16).
  - Browsertests (Playwright) sind nicht gemeint: Deren Zeitgrenzen sind Wartezeiten, keine Laufzeitmessung.
- **Grund:** Die feste 1-s-Grenze schlug am 3.12. auf einem ausgelasteten CI-Runner fehl
  (1685 ms). Der Vergleich hebt die Last auf. Gegen die alten, quadratischen Stände sind die Tests
  rot: Formatierer vor b864929 11- bis 17-fach, Formatierer 72b4da0 16-fach, DSN-Regel vor
  807d890 14- bis 15-fach. Ein Vergleich gleicher Länge allein reicht nicht: Ist der Code für jede Eingabe
  quadratisch, wird auch die harmlose Eingabe langsam. Commits e647638, 3835204, b18384e und 343f963.

## 25.12.2026 – Fehlerursache und abgelehnter Zugangsschlüssel (Karte 530F7261)

- Der Server nennt die Ursache eines `database_error` im Antwortheader `X-Error-Cause`; die Oberfläche wählt daraus einen Text.
  Unbekannte Werte werden ignoriert, der Fehlerkörper bleibt unverändert.
- Ein abgelehnter Zugangsschlüssel wird als Hinweis auf der Seite gemeldet, nicht durch erneutes Öffnen des Dialogs.
  Grund: Der Dialog schließt wie bisher; die Ablauftests des Serverrepos und die Sitzungsleerung bleiben unverändert.

## 25.12.2026 – Alltagssprache in Löschdialog, Export und Indizes (Karte 402986A6)

- **Entscheidung:** Fertige Hinweissätze des Servers, die Fachwörter enthalten, ersetzt die Oberfläche (`src/lib/plain.ts`,
  nur bei wörtlicher Übereinstimmung); unbekannte Sätze bleiben wie gesendet. Die Plankennung steht in Löschdialog und
  Indizes hinter den Aktionen. Die Spaltenaktionen stehen nur am Handy (bis 600 px) direkt nach dem Namen, sonst wie vor
  PR 8 am Ende.
- **Grund:** Der Auftrag erlaubt nur Wortwahl und ändert das Serverrepo nicht (nur Web-Pin). Ändert der Server einen Satz,
  erscheint er wieder unverändert; dann die Liste nachziehen.

## 25.12.2026: CI läuft je Push einmal

- **Entscheidung:** `push` löst nur auf `main` aus, Zweige werden über `pull_request` geprüft. Ältere Läufe desselben Workflows und
  Refs werden abgebrochen, auf `main` nicht.
- **Grund:** Jeder Push an einem PR-Zweig startete jeden Workflow doppelt, alte Läufe blieben in der Warteschlange. Folge: Ein Zweig
  ohne PR und ein Tag haben keine CI. Branchschutz und Skripte brauchen die Zweig-`push`-Läufe nicht.

## 29.12.2026: Kleine Fenster — Verbinden-Dialog, Menü im Querformat, Suche und Spalten (Karte 402986A6)

- **Entscheidung:** Bis 540 px stehen die Datenbanksysteme im Verbinden-Dialog untereinander. Ist ein Auswahlmenü
  abgeschnitten, sagt eine feste Zeile darunter „Weitere Einträge“ (am Ende „Weitere Einträge darüber“); das Menü ist
  mindestens 10rem (höchstens 40 % der Fensterhöhe) hoch und klappt sonst nach oben auf. In Suche, Ersetzen und Spalten
  stehen Grenzen und Eigenheiten der Datenbank eingeklappt unter „Hinweise und Grenzen“, wie beim SQL-Stapel.
- **Grund:** Abnahme f-d4ca665c: Drei Spalten trennten Wörter („Serververbindun-g“), im Querformat war nicht erkennbar,
  dass das Menü weitergeht, und lange Fachtexte standen vor der Bedienung. Die Scroll-Knöpfe von bits-ui messen vor der
  Höhenbegrenzung und erscheinen deshalb nicht.
