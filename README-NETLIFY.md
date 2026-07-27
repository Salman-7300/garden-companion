# Garden Companion für Netlify

Das ist die selbst hochladbare Netlify-Version von Garden Companion im Design
„Cozy Plant Journal“.

Enthalten sind:

- Pflanzenübersicht mit Gemüse, Obst, Kräutern, Zimmer- und Zierpflanzen
- automatische Wasser- und Düngeaufgaben
- Kalender, Wetter-/Frostbereich und Garten-Tipps
- Foto-Journal, Datenexport und Datenimport
- Galerie- und Kameraauswahl
- Fotos bis 25 MB auswählbar; vor der Foto-KI werden sie automatisch auf eine
  Netlify-taugliche Größe verkleinert
- Dark- und Light-Mode
- Foto-KI über eine serverseitige Netlify-/Next.js-Route

## Stabilitätsrunde

- Beschädigte oder zu große JSON-Backups werden abgefangen, ohne die App zu
  unterbrechen.
- Pflanzen, Aufgaben, Journalbilder und Texte werden vor dem Speichern begrenzt
  und normalisiert.
- Große Fotos werden weiterhin bis 25 MB angenommen, auf eine sichere Pixel- und
  Übertragungsgröße komprimiert und nur als JPEG an die Foto-KI gesendet.
- Wetter- und KI-Anfragen haben Timeouts und verständliche Fehlermeldungen; alte
  Wetterdaten werden beim Wechsel des Standorts nicht wiederhergestellt.
- Wiederkehrende Pflegeaufgaben planen nach verspäteter Erledigung den nächsten
  Termin korrekt und lassen sich ohne doppelte Termine zurücknehmen.
- Der Service Worker cached keine API- oder Anmeldeantworten mehr; zusätzliche
  Browser-Sicherheitsheader sind aktiviert.

## Hochladen

1. ZIP-Datei entpacken.
2. Den Ordner `garden-companion-netlify` in Netlify Drop ziehen.
3. Falls Netlify nach einem Build fragt, `npm run build` als Build-Befehl und
   `.next` als Veröffentlichungsordner verwenden. Die Datei `netlify.toml`
   enthält diese Werte bereits.

Für die Foto-KI danach in Netlify eintragen:

```text
Name: OPENAI_API_KEY
Wert: dein OpenAI-API-Key
Bereich: Functions / All scopes
```

Optional:

```text
OPENAI_VISION_MODEL=gpt-5.6-luna
```

`gpt-5.6-luna` ist für kostensensitive Bildanalysen ausgewählt. Ein API-Key
allein reicht trotzdem nicht aus: Die OpenAI-API-Abrechnung ist getrennt von
ChatGPT. Wenn die API „quota“ oder „billing“ meldet, müssen im API-Konto
Zahlungsdaten bzw. Guthaben und die Projektlimits geprüft werden.

Danach einmal neu deployen. Den API-Key niemals in den Chat, in den Browsercode
oder in diese ZIP-Datei eintragen.

## Daten

Diese Netlify-Version speichert Pflanzen, Aufgaben und Journal lokal im Browser.
Nutze in den Einstellungen den Export, um regelmäßig eine JSON-Sicherung zu
erstellen. Eine geräteübergreifende Cloud-Synchronisierung bleibt der bisherigen
ForgeCode-/Sites-Version vorbehalten.

## Technischer Hinweis

Die automatische Bildverarbeitung nimmt große Handyfotos an, verkleinert sie
im Browser und überträgt nur die komprimierte Version an die Foto-KI. Dadurch
bleibt der eigentliche Upload unter dem Limit der Netlify-Funktion.
