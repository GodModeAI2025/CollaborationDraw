# CollaborationDraw auf dem Canvas-Branch

Der [Vorschlag](README.md) und die [Funktionsliste](UMFANG.md) beschreiben den Ausgangspunkt. Hier steht, was auf diesem Branch tatsächlich umgesetzt wurde. Die GitHub-Pages-Veröffentlichung bleibt an `main` gebunden.

## 1 · Workshop

Über **Whiteboard** in der Kopfzeile oder die Taste **W** öffnet sich der Arbeitsbereich. Auf dem Telefon zeigt ihn das violette Seitenleistensymbol. Die bisherige Werkzeugleiste und die Stilwahl bleiben erreichbar.

- **Zeigen und markieren.** Der Laser verschwindet nach kurzer Zeit. Der gelbe Textmarker zeichnet einen halbtransparenten Strich, der im Projekt bleibt. Esc oder die eingeblendete Schaltfläche beendet das Werkzeug. Die Minikarte mit **M** einblenden und durch Tippen zum gewünschten Ausschnitt springen.
- **Moderieren.** Im gemeinsamen Raum kann der Host einen Timer starten, pausieren, fortsetzen und beenden. Neu Beigetretene erhalten die aktuelle Restzeit. Wenn der Host seinen Ausschnitt zeigt, können Gäste freiwillig folgen. Eigenes Zoomen, Verschieben oder Esc verlässt das Folgen.
- **Still sammeln.** Ideen bleiben bis zum Veröffentlichen in diesem Tab. Zum Teilen einzelne Ideen anhaken. Unveröffentlichte Texte werden beim Schließen verworfen.
- **Abstimmen.** Der Host startet eine Runde über die ausgewählten Formen, sonst über die Notizen oder die übrigen Formen. Es gelten höchstens 100 Ziele und 1 bis 20 Punkte pro zugelassenem Platz. Ein Gast, der über „Erneut versuchen“ im selben Tab zurückkehrt, behält das restliche Budget. Neue Plätze erfordern die Freigabe des Hosts. Die Ergebnisse sind sichtbar. Das Verfahren prüft keine persönlichen Identitäten und ist keine geheime Wahl. Nur eine ausdrücklich gespeicherte Ergebnisnotiz gehört zur Zeichnung.
- **Vorlagen und Bedienung.** Drei Vorlagen in Hoch- und Querformat nutzen den vorhandenen Mehrfachimport. Eigene Teamvorlagen lassen sich als Projektdateien weitergeben. Die durchsuchbare Objektliste führt zur Auswahl und zeigt einen Kontrasthinweis. Mit den Pfeiltasten die gewählte Form verschieben, mit Eingabe beschriften.

Der Workshop verwendet zusätzliche, getrennt geprüfte Nachrichten auf den bestehenden Verbindungen. Ältere Teilnehmer erhalten weiterhin nur die bisherigen Nachrichtentypen. Es gibt keinen zusätzlichen Server für Moderationsdaten.

**Geprüft.** 29 Modell- und Sitzungstests, Produktionsbuild, bisherige Browserprüfungen einschließlich der 28 Fenstergrößen, Referenzimporte, sechs Vorlagen, direkte und per Relay vermittelte Sitzungen, Beitritt, acht Plätze, Wiederbeitritt und gedrosselter Transfer. Ein verzögerter Import wird nur noch bei einer inhaltlichen Änderung des Projekts verworfen. Die neuen Abläufe laufen mit `npm run test:workspace` und dem optionalen Netztest `npm run test:team`. Die Tests verwenden isolierte Browserprofile und neutrale Daten. Physische Geräte in getrennten Netzen und manuelle Screenreader-Prüfungen bleiben eigene Abnahmen.
