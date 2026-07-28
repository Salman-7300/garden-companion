# Garden Companion V1.1 – Regressionstestplan

## Automatisch

- `npm run lint`
- `npm test`
- `npm run build`
- `python scripts/browser-smoke.py` gegen den lokalen Produktionsserver

## Manuelle Smartphone-Abnahme

1. App auf iOS Safari und Android Chrome öffnen.
2. Als PWA installieren und einmal neu starten.
3. Eine Pflanze aus dem Katalog hinzufügen und Profilwerte prüfen.
4. Eigene Pflanze hinzufügen und Kategorie-Startwerte prüfen.
5. Wasseraufgabe erledigen und den neuen Folgetermin kontrollieren.
6. Fotoanalyse mit echter API ausführen; Ergebnis im Journal speichern.
7. Kurzvideo bis zehn Sekunden analysieren und Originalvideo-Verhalten prüfen.
8. Nachprüfung in sieben Tagen anlegen und im Kalender öffnen.
9. Backup exportieren, Daten löschen und Backup wieder importieren.
10. Netzwerk deaktivieren; lokale Pflanzen und Journal müssen weiter sichtbar
    sein, Wetter und KI müssen verständlich als offline erkennbar sein.
11. Datenschutz, Impressum und Feedback auf kleinen Displays öffnen.
12. Browser-Speicher für die Website löschen und das erwartete leere Ergebnis
    bestätigen.

## Bewusste Grenzen

- Keine Anmeldung und keine Cloud-Synchronisierung
- Keine Push-Benachrichtigungen
- Keine automatische medizinische, toxikologische oder botanisch sichere Diagnose
- Kein verteilter Rate-Limiter über mehrere Serverinstanzen
