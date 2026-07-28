# Garden Companion V1.1 für Netlify

Garden Companion ist eine eigenständige, lokal speichernde Pflanzen-App im
Design „Cozy Plant Journal“. Diese Variante enthält bewusst **keine Anmeldung
und keine Cloud-Synchronisierung**. Persönliche Gartendaten bleiben im
verwendeten Browser; nur ausdrücklich gestartete Online-Funktionen übertragen
die dafür benötigten Daten.

## Was V1.1 enthält

- Pflanzenübersicht für Gemüse, Obst, Kräuter, Zimmer- und Zierpflanzen
- 73 kuratierte, pflanzenspezifische Pflegeprofile
- automatische Startwerte für Licht, Gießen und Düngen
- Standort-, Winter-, Problem- und Pflegehinweise in jeder Pflanzenakte
- automatische Wasser- und Düngeaufgaben
- Kalender, Wetter-/Frostbereich und Garten-Tipps
- Foto-Journal und eigener Diagnoseverlauf
- Foto-KI und Kurzvideo-Scan über eine geschützte serverseitige Route
- „Im Journal speichern“ nach einer Analyse
- eigene Beobachtung, Symptome, KI-Einschätzung und repräsentatives Bild im Verlauf
- „In 7 Tagen erneut prüfen“ mit passender Aufgabe
- Filter nach Momenten, Diagnosen und Pflanzen
- lokaler Export, Import und vollständiges Löschen
- PWA-/Offline-Grundfunktion, Light- und Dark-Mode
- integrierte Datenschutz-, Impressums- und Feedbackansicht

## Warum die Daten lokal bleiben

Für eine persönliche Garten-App ist lokaler Speicher der beste V1-Start:

1. Es ist kein Konto notwendig.
2. Pflanzen, Journal und Bilder werden nicht automatisch in eine Datenbank
   übertragen.
3. Die laufenden Infrastrukturkosten bleiben klein.
4. Der Nutzer behält mit Export, Import und Löschen die Kontrolle.

Der Nachteil ist wichtig: Ohne Export gibt es keine zweite Kopie und keinen
automatischen Gerätewechsel. Deshalb sollte regelmäßig ein JSON-Backup erstellt
werden.

## Netlify-Deployment

1. ZIP-Datei entpacken.
2. Den Projektordner in ein Git-Repository übernehmen oder über Netlify
   importieren.
3. Build-Befehl: `npm run build`
4. Veröffentlichungsordner: `.next`
5. Node-Version: `22.13.0`

Die Datei `netlify.toml` enthält diese Werte bereits.

## OpenAI-Variable

Für die Foto- und Videoanalyse in Netlify eintragen:

```text
OPENAI_API_KEY=dein OpenAI-API-Key
```

Optional kann ein anderes freigegebenes Vision-Modell gesetzt werden:

```text
OPENAI_VISION_MODEL=gpt-5.6-luna
```

Zusätzliche erlaubte Origins werden kommasepariert eingetragen:

```text
GARDEN_ALLOWED_ORIGINS=https://garden.forgecode.de,https://deine-domain.example
```

Den API-Key niemals in Browsercode, Git, Chatnachrichten oder die ZIP-Datei
schreiben. Nach einer Variablenänderung ist ein neuer Netlify-Deploy nötig.
ChatGPT-Abonnement und OpenAI-API-Abrechnung sind getrennte Produkte.

## Medienverarbeitung

### Foto

- Auswahl bis 25 MB
- Verkleinerung und Komprimierung im Browser
- Übertragung erst nach Klick auf „Foto-KI starten“
- keine automatische Aufnahme in das Journal

### Kurzvideo

- maximal 10 Sekunden und 40 MB
- lokale Extraktion von sechs verkleinerten Einzelbildern
- das Originalvideo wird nicht an die Analyse-Route übertragen
- beim freiwilligen Speichern bleibt nur ein repräsentatives Bild lokal im
  Diagnoseverlauf

## Lokaler Speicher und Migration

V1.1 verwendet Snapshot-Version 3:

- Textdaten und Einstellungen: Local Storage
- Bilder: nach Möglichkeit IndexedDB
- vorhandene V2-Snapshots werden beim ersten Start gelesen und automatisch als
  V3 gespeichert
- Importdateien werden typisiert, begrenzt und bereinigt
- maximal 300 Pflanzen, 1.200 Aufgaben und 500 Journal-Einträge
- Backup-Import bis 50 MB; große Fotobestände sollten regelmäßig bereinigt werden

## Sicherheitsgrenzen der Analyse-Route

Die Route prüft unter anderem:

- Herkunft der Anfrage
- Content-Type und Request-Größe
- erlaubte Bildformate
- Anzahl und Gesamtgröße der Videoframes
- Zeitlimit der Provideranfrage
- getrennte Foto- und Videolimits
- No-Store-Header und neutrale Fehlermeldungen

Der eingebaute Rate-Limiter arbeitet pro laufender Serverinstanz. Für eine stark
öffentliche oder kommerzielle Nutzung gehört zusätzlich ein verteiltes
Netlify-/Edge-Limit davor.

## Testbefehle

```bash
npm ci
npm run lint
npm test
npm run build
```

Der optionale echte Browser-Smoke-Test benötigt Python, Playwright und einen
lokal laufenden Produktionsserver:

```bash
npm run start -- --hostname 127.0.0.1 --port 3000
python scripts/browser-smoke.py
```

Der Smoke-Test prüft Desktop- und Mobilansicht, Pflegeprofile,
Diagnose→Journal→Nachprüfung, Backup, Rechtstexte, ungültige Dateien und die
Offline-Grundfunktion. Die KI-Antwort wird dabei absichtlich gemockt; dadurch
entstehen keine API-Kosten.


## Checkliste vor einer gewerblichen Veröffentlichung

- vollständige ladungsfähige Anbieteranschrift und Rechtstexte juristisch prüfen
- Netlify- und OpenAI-Auftragsverarbeitung sowie gewünschte API-Aufbewahrung klären
- passende Open-Meteo-Lizenz beziehungsweise Kunden-API für den Nutzungszweck einsetzen
- verteilten Rate-Limiter und ein festes monatliches OpenAI-Kostenlimit ergänzen
- echte Smartphone-Abnahme aus `TESTPLAN.md` durchführen

## Rechtstexte

Die integrierten Hinweise erklären die tatsächlichen Datenwege dieses
Projektstands. Vor einer breiten gewerblichen Veröffentlichung sollten
Anbieterangaben, Auftragsverarbeitung, Rechtsgrundlagen und die konkreten
Providerverträge juristisch geprüft werden.
