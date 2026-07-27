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
- Kurzvideo-Scan für Videos bis 10 Sekunden und 40 MB; lokal werden sechs
  verkleinerte Einzelbilder extrahiert, das Originalvideo wird nicht übertragen
- Dark- und Light-Mode
- Foto-KI über eine serverseitige Netlify-/Next.js-Route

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

`gpt-5.6-luna` ist fest für kostensensitive Bildanalysen eingestellt. Ein
API-Key allein reicht trotzdem nicht aus: Die OpenAI-API-Abrechnung ist
getrennt von ChatGPT. Wenn die API „quota“ oder „billing“ meldet, müssen im
API-Konto Zahlungsdaten bzw. Guthaben und die Projektlimits geprüft werden.

Optional kann zusätzlich eine eigene Origin-Liste gesetzt werden, falls du die
App unter einer weiteren Domain veröffentlichst:

```text
GARDEN_ALLOWED_ORIGINS=https://deine-domain.example
```

Danach einmal neu deployen. Den API-Key niemals in den Chat, in den Browsercode
oder in diese ZIP-Datei eintragen.

## Daten

Diese Netlify-Version speichert Pflanzen, Aufgaben und Journal lokal im Browser.
Die Textdaten werden versioniert und validiert; Fotos werden nach Möglichkeit in
IndexedDB abgelegt, damit der kleinere localStorage nicht so schnell vollläuft.
Nutze in den Einstellungen den Export, um regelmäßig eine JSON-Sicherung zu
erstellen. Eine geräteübergreifende Cloud-Synchronisierung bleibt der bisherigen
ForgeCode-/Sites-Version vorbehalten.

Die Analyse-Route begrenzt Herkunft, Request-Größe, Medienformat, Häufigkeit
und Laufzeit. Fotoanalysen und Kurzvideo-Scans haben getrennte Kostenlimits;
ein Kurzvideo darf pro Client höchstens dreimal im Zeitfenster analysiert
werden. Die Route gibt keine Provider-Fehler, Bilder oder Schlüssel zurück. Der
eingebaute Rate-Limiter gilt pro laufender Server-Instanz; für eine stark
öffentliche Nutzung sollte zusätzlich ein Netlify-/Edge-Limit vorgeschaltet
werden.

## Technischer Hinweis

Die automatische Medienverarbeitung nimmt große Handyfotos und kurze Videos
an, verarbeitet sie im Browser und überträgt nur komprimierte Bilder an die
Pflanzenanalyse. Beim Video sind das sechs repräsentative Frames; dadurch
bleibt der eigentliche Request unter dem Limit der Netlify-Funktion.
