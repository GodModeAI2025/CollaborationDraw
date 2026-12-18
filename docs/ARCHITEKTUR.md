# Datenfluss

| Ordner | Aufgabe |
| --- | --- |
| `src/importers/` | draw.io-XML einschließlich Raw DEFLATE, Excalidraw-JSON und Projektdaten lesen |
| `src/model/` | Objekte normalisieren, Begrenzungen prüfen, Verbindungen berechnen, Änderungen anwenden |
| `src/editor/` | Maus, Stift, Touch, Auswahl, Text, lokale Undo-Historie und Vorschau |
| `src/render/` | Orthografische Three.js-Szene, Canvas-Texturen, Rough.js, Canvas-Fallback und PNG |
| `src/collaboration/` | Raum, Einladungen, WebRTC-Kanäle, Teilnehmer und Live-Zeiger |
| `public/examples/` | Zwei kleine Eingabedateien, die sich gemeinsam laden lassen |
| `tests/` | Node-Tests und Playwright-Szenarien |
| `.github/workflows/` | Build, Modelltests und Veröffentlichung auf GitHub Pages |

## Projektdatei

Ein Board trägt die Kennung `CollaborationDraw`, Version 1, einen Titel und eine geordnete Liste von Objekten. Objektpositionen und Zeiger verwenden Weltkoordinaten. Zoom und Ausschnitt bleiben lokal. Pfadpunkte sind relativ zur linken oberen Ecke. Die Felder `from` und `to` verweisen auf die IDs verbundener Objekte. Beim Import bekommen alle Elemente neue IDs und Verweise werden innerhalb des Imports angepasst. So lässt sich dieselbe Datei mehrfach hinzufügen.

## Sitzungsablauf

1. Der Host erzeugt eine zufällige Raumkennung und einen separaten Zugangswert. Beide stehen im URL-Fragment. Der statische Webhost erhält das Fragment beim Abruf der Seite nicht.
2. Der Host registriert die Raumkennung bei PeerJS. Der Gast verbindet sich über einen zuverlässigen WebRTC-Datenkanal und sendet den Zugangswert im ersten Datenpaket. Erst nach Prüfung sendet der Host eine Projektkopie und die Teilnehmerliste. Der Zugangswert ist kein Identitätsnachweis.
3. Die Gäste zeigen lokale Änderungen sofort. Der Host verarbeitet Änderungen in Empfangsreihenfolge und verteilt die bestätigten Objektänderungen einschließlich der eigenen an alle Gäste. Gäste wenden offene lokale Änderungen erneut auf den bestätigten Stand an.
4. Jeder Browser führt seine eigene Rückgängig-Liste. Eine Rücknahme überspringt Objekte, die sich seit der betreffenden Änderung bereits wieder geändert haben. Das Verfahren bietet keine zeichenweise Zusammenführung von gleichzeitig bearbeitetem Text.
5. Zeiger und Bewegungsvorschauen sind flüchtig. Sie erscheinen weder in der Projektdatei noch im Bildexport. Beim Schließen eines Tabs meldet sich der Browser ab. Wenn die Abmeldung ausbleibt, erkennen die anderen Browser ausgefallene Verbindungen über regelmäßige Nachrichten. Das Ende der Host-Sitzung schließt die Kanäle. Der Raum wird nicht auf einem Server gespeichert.

## Betrieb und Grenzen

Die Website liefert HTML, JavaScript, Icons, Schriften und Beispiele statisch aus. Das lokale Zeichnen benötigt nach dem Laden keine Verbindung zu PeerJS. Beim Starten einer Sitzung werden die Signalisierung und STUN genutzt. Die beteiligten Dienste und Peers können dabei Netzwerkmetadaten wie IP-Adressen erfahren. Große Bilder, viele Objekte und zahlreiche gleichzeitige Verbindungen belasten insbesondere das Gerät des Gastgebers.

Das Repository veröffentlicht beim Push auf `main` nur den Inhalt aus `dist/` über GitHub Pages. Weder Arbeitsentwürfe noch Einladungen werden in Git gespeichert.
