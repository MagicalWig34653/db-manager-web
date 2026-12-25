// SPDX-License-Identifier: AGPL-3.0-only
// The server sends some notes as finished German sentences full of database jargon.
// Known sentences are shown in plain wording (and in the UI language); unknown ones stay as sent.
import { t } from '$lib/i18n';

export const serverSentences: Record<string, string> = {
  'Trigger und Kaskaden können weitere Wirkungen haben. ABA wird nicht erkannt; nach unbekanntem Commit nicht automatisch wiederholen.':
    'serverText.rowsBulk',
  'DB-Rechte gelten; Sperren und lange Laufzeiten möglich. Kein CASCADE, kein automatischer Retry.':
    'serverText.indexSupport',
  'Für diesen Treiber nicht unterstützt; SQLite ohne Tabellenneuaufbau nur CREATE/DROP INDEX.':
    'serverText.indexUnsupported',
  'Schlüsseländerungen können die Tabelle sperren und lange dauern; vollständige Scans und Indexaufbau benötigen Zeit und Speicher.':
    'serverText.planLocks',
  'Entfernen oder Ersetzen verliert Indexstrukturen und Integritätsregeln, keine Tabellenzeilen; neue Eindeutigkeit kann an vorhandenen Daten scheitern.':
    'serverText.planRemoval',
  'Kein CASCADE. Trigger, externe Verweise und gleichnamig ersetzte Objekte sind nicht vollständig erfasst; Plan-Hash ist kein Replay- oder ABA-Schutz. Nach Abschluss oder unbekanntem Ausgang neu planen und bestätigen.':
    'serverText.planScope',
  'MySQL/MariaDB bauen die Tabelle bei Primärschlüsseländerungen möglicherweise neu auf (je nach Engine und Version inplace oder copy); Schreibzugriffe können währenddessen blockiert sein.':
    'serverText.planRebuild',
  'Der Indexaufbau liest die ganze Tabelle; je nach Version ist gleichzeitiges Schreiben eingeschränkt.':
    'serverText.planBuildMysql',
  'PostgreSQL sperrt Schreibzugriffe auf die Tabelle, solange der Index aufgebaut wird (kein CONCURRENTLY).':
    'serverText.planBuildPostgres',
  'SQLite sperrt die Datenbank für Schreibzugriffe während der Änderung.':
    'serverText.planLockSqlite',
  'Referenzschlüssel, Kollation, Operatorverträglichkeit und vorhandene Daten prüft die Engine. CASCADE/SET NULL/SET DEFAULT können bei späteren Datenänderungen Zeilen ändern oder löschen.':
    'serverText.planForeignData',
  'Exklusive lokale Transaktion; Viewmaterialisierung ohne Typaffinität; keine Trigger/Routinen/Events.':
    'serverText.exportSqlite',
  'Tabellen nur InnoDB; Views nur lesender Best-Effort ohne Garantie über zugrunde liegende Engines. Keine DEFINER-Objektdefinitionen, Trigger/Routinen/Events.':
    'serverText.exportMysql',
  'Viewmaterialisierung nur feste Typteilmenge; externe Viewquellen nur Best-Effort. Keine Eigentümer/Sequenzen/Trigger/Routinen/Events.':
    'serverText.exportPostgres',
  'Exklusive lokale Transaktion; Viewmaterialisierung ohne Typaffinität. Objekte: Sichten und Trigger aus dem Katalogtext, keine Routinen oder Events.':
    'serverText.exportSqliteObjects',
  'Tabellen nur InnoDB; Views nur lesender Best-Effort ohne Garantie über zugrunde liegende Engines. Objekte aus SHOW CREATE ohne Snapshotzusage; DEFINER standardmäßig weggelassen, Wiederherstellung von Sichten nur in gleichnamiger Datenbank.':
    'serverText.exportMysqlObjects',
  'Viewmaterialisierung nur feste Typteilmenge; externe Viewquellen nur Best-Effort. Objekte (Sichten, Funktionen, Prozeduren, Trigger) aus dem Katalog im Snapshot; keine Eigentümer, Rechte, Sequenzen, Typen, Regeln, Aggregate oder Events.':
    'serverText.exportPostgresObjects',
  // Wording of servers since 25.12.2026; the older sentences above stay for older servers.
  'Automatische Folgeaktionen der Datenbank (Trigger, Kaskaden) können weitere Daten ändern. Ändert jemand gleichzeitig dieselben Zeilen und stellt sie wieder her, fällt das nicht auf. Bleibt das Ergebnis unklar, prüfe die Daten, bevor du es erneut versuchst.':
    'serverText.rowsBulk',
  'Es gelten deine Rechte in der Datenbank. Die Tabelle kann während der Änderung gesperrt sein, und es kann lange dauern. Abhängige Objekte werden nicht mitgelöscht, und nichts wird automatisch wiederholt.':
    'serverText.indexSupport',
  'Bei dieser Datenbank nicht möglich. SQLite kann nur Indizes anlegen und löschen.':
    'serverText.indexUnsupported',
  'Die Datei wird während des Exports gesperrt gelesen. Sichten werden als Tabellen ohne feste Spaltentypen ausgegeben. Trigger, Routinen und Events fehlen.':
    'serverText.exportSqlite',
  'Die Datei wird während des Exports gesperrt gelesen. Sichten werden als Tabellen ohne feste Spaltentypen ausgegeben. Als Objekte gehen Sichten und Trigger mit, keine Routinen oder Events.':
    'serverText.exportSqliteObjects',
  'Tabellen nur mit InnoDB. Bei Sichten ist nicht sicher, dass alle Daten denselben Stand haben. Trigger, Routinen, Events und Angaben zum Ersteller (DEFINER) fehlen.':
    'serverText.exportMysql',
  'Tabellen nur mit InnoDB. Bei Sichten und Objekten ist nicht sicher, dass alles denselben Stand hat. Der Ersteller (DEFINER) wird normalerweise weggelassen; Sichten lassen sich nur in eine Datenbank mit gleichem Namen zurückspielen.':
    'serverText.exportMysqlObjects',
  'Sichten gehen nur mit üblichen Spaltentypen; bei Quellen außerhalb der Datenbank ist der Stand nicht gesichert. Eigentümer, Sequenzen, Trigger, Routinen und Events fehlen.':
    'serverText.exportPostgres',
  'Sichten gehen nur mit üblichen Spaltentypen; bei Quellen außerhalb der Datenbank ist der Stand nicht gesichert. Sichten, Funktionen, Prozeduren und Trigger gehen mit; Eigentümer, Rechte, Sequenzen, Typen, Regeln, Aggregate und Events fehlen.':
    'serverText.exportPostgresObjects',
};

const foreignKey = /^Fremdschlüssel betroffen: (.+); Entfernen benötigter Schlüssel/;

export function plainServerText(text: string): string {
  if (Object.hasOwn(serverSentences, text)) return t(serverSentences[text]);
  const name = foreignKey.exec(text)?.[1];
  return name ? t('serverText.foreignKey', { name }) : text;
}
