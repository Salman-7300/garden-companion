# Changelog

## 1.1.0 – 27. Juli 2026

### Neu

- Diagnoseergebnisse aus Foto- und Kurzvideoanalyse im Journal speichern
- eigenes Beobachtungsfeld, Symptome, KI-Einschätzung und repräsentatives Bild
- Nachprüfung in sieben Tagen als einmalige Pflegeaufgabe
- Diagnoseverlauf nach Eintragsart und Pflanze filtern
- frühere Diagnose als Ausgangspunkt für eine erneute Aufnahme übernehmen
- 73 kuratierte Pflegeprofile mit Licht-, Gieß-, Dünge-, Standort-, Winter-,
  Problem- und Pflegehinweisen
- automatische Profilwerte beim Hinzufügen bekannter Pflanzen
- integrierte Datenschutz-, Impressums- und Feedbackansicht
- wiederholbare API-Regressionstests und Desktop-/Mobil-Smoke-Test

### Verbessert

- lokales Datenformat von V2 auf V3 erweitert und automatisch migriert
- beschädigter Hauptsnapshot kann aus Backup oder V2-Kopie wiederhergestellt werden
- Backup-Importlimit auf 50 MB erhöht
- Initialisierung eines neuen Browsers stabilisiert
- Foto-/Videoanalyse mit JSON-, Origin-, Größen-, Format-, Zeit- und
  Ratenbegrenzungen gehärtet
- Service-Worker-Cache auf V5 angehoben

### Bewusste Grenzen

- keine Anmeldung und keine Cloud-Synchronisierung
- keine Push-Benachrichtigungen
- lokaler Rate-Limiter statt verteilter öffentlicher Schutzschicht
- Rechtstexte müssen vor breiter gewerblicher Veröffentlichung juristisch und
  mit vollständiger ladungsfähiger Anschrift geprüft werden
