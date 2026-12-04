# Entscheidungen (kurz)

Kurze Einträge; ausführliche ADRs liegen unter [decisions/](decisions/).

## 2026-12-04: Laufzeittests messen relativ, nicht gegen eine feste Wanduhr

- **Entscheidung:** Tests, die Laufzeitgrenzen absichern (z. B. pathologische Eingaben im
  SQL-Formatierer), vergleichen gegen eine harmlose Eingabe gleicher Länge auf derselben
  Maschine (bestes von 3, Faktor höchstens 5) statt gegen eine feste Grenze in Millisekunden.
- **Grund:** Die feste 1-s-Grenze schlug am 3.12. auf einem ausgelasteten CI-Runner fehl
  (1685 ms). Der Vergleich hebt die Last auf und erkennt quadratisches Verhalten trotzdem
  (alter Formatierer 11,4-fach, neuer etwa 1-fach). Commit e647638.
