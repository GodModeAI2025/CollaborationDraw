# Datenfluss

| Ordner | Aufgabe |
| --- | --- |
| `src/importers/` | draw.io-XML einschließlich Raw DEFLATE, Excalidraw-JSON, Projektdaten, Rasterbilder und eingebettete Zeichnungen lesen |
| `src/model/` | Objekte normalisieren, Begrenzungen prüfen, Verbindungen berechnen, Änderungen anwenden |
| `src/editor/` | Maus, Stift, Touch, Auswahl, Text, lokale Undo-Historie und Vorschau |
| `src/render/` | Orthografische Three.js-Szene, Canvas-Texturen, Rough.js, Canvas-Fallback und PNG |
| `src/collaboration/` | Raum, Einladungen, WebRTC, optionales iroh-Relay, Teilnehmer und Live-Zeiger |
| `public/examples/` | Zwei kleine Eingabedateien, die sich gemeinsam laden lassen |
| `tests/` | Node-Tests und Playwright-Szenarien |
| `.github/workflows/` | Modelltests, Build, Browserprüfung und Veröffentlichung auf GitHub Pages |

## Projektdatei

Ein Board trägt die Kennung `CollaborationDraw`, Version 1, einen Titel und eine geordnete Liste von Objekten. Objektpositionen und Zeiger verwenden Weltkoordinaten. Zoom und Ausschnitt bleiben lokal. Pfadpunkte sind relativ zur linken oberen Ecke. Die Felder `from` und `to` verweisen auf die IDs verbundener Objekte. Beim Import bekommen alle Elemente neue IDs und Verweise werden innerhalb des Imports angepasst. So lässt sich dieselbe Datei mehrfach hinzufügen.

Das optionale Feld `sketch` speichert den Board-Standard. Ältere Dateien ohne diesen Wert bleiben lesbar. Die Darstellung einzelner Objekte wird über `rough` und `hand` festgelegt. Eine Umstellung von Board oder Auswahl ist eine einzelne Änderung und lässt sich rückgängig machen. Eine Werkzeugvorgabe für neue Objekte bleibt lokal, bis ein Objekt gezeichnet wird.

Mehrere Dateien werden zusammen geprüft und dann in einem Schritt hinzugefügt. Bei einem Fehler in einer Datei bleibt der vorherige Stand erhalten. Der Import überspringt in draw.io ausgeblendete Zellen und deren Kinder. Aus SVG liest er ausschließlich eingebettete Zeichnungsdaten. Für PNG werden bekannte Textblöcke geprüft. Die Datei eines eingelesenen Diagramms kann selbst eingebettete Bilder enthalten. Vor einer Freigabe sollte das Ergebnis deshalb kontrolliert werden.

## Sitzungsablauf

1. Der Host erzeugt eine zufällige Raumkennung und einen separaten Zugangswert. Beide stehen im URL-Fragment. Der statische Webhost erhält das Fragment beim Abruf der Seite nicht.
2. Der Host registriert die Raumkennung bei PeerJS. Im automatischen Modus lädt er zusätzlich iroh als WebAssembly und richtet einen temporären Endpunkt ein. Dessen öffentliche Kennung kommt in das URL-Fragment. Der Gast versucht eine WebRTC-Verbindung und wechselt bei einem Verbindungsfehler oder nach rund vier Sekunden beim Öffnen des Datenkanals zum Relay. Die vorherige Vermittlung, das Laden des Moduls und die Übertragung des Boards benötigen zusätzliche Zeit. Ohne WebRTC oder auf ausdrückliche Wahl startet der Gast direkt über das Relay. Erst nach Prüfung des Zugangswerts sendet der Host eine Projektkopie und die Teilnehmerliste. Der Zugangswert ist kein Identitätsnachweis.
3. Die Gäste zeigen lokale Änderungen sofort. Der Host verarbeitet Änderungen in Empfangsreihenfolge und verteilt die bestätigten Objektänderungen einschließlich der eigenen an alle Gäste. Gäste wenden offene lokale Änderungen erneut auf den bestätigten Stand an.
4. Jeder Browser führt seine eigene Rückgängig-Liste. Eine Rücknahme überspringt Objekte, die sich seit der betreffenden Änderung bereits wieder geändert haben. Das Verfahren bietet keine zeichenweise Zusammenführung von gleichzeitig bearbeitetem Text.
5. Zeiger und Bewegungsvorschauen sind flüchtig. Sie erscheinen weder in der Projektdatei noch im Bildexport. Beim Schließen eines Tabs meldet sich der Browser ab. Wenn die Abmeldung ausbleibt, erkennen die anderen Browser ausgefallene Verbindungen über regelmäßige Nachrichten. Das Ende der Host-Sitzung schließt die Kanäle. Der Raum wird nicht auf einem Server gespeichert.

Für den ersten Download und die Initialisierung des WebAssembly-Moduls stehen 60 Sekunden zur Verfügung. Erst danach beginnt die Frist für das Anmelden beim Relay oder den Aufbau der Verbindung. Während das Board noch geladen wird, sendet auch der Gast regelmäßig kurze Nachrichten. Eingehende Teile eines Projekts zählen bereits vor dem Zusammensetzen als Aktivität. So bleibt eine langsame Übertragung von einem ausgefallenen Tab unterscheidbar.

## Betrieb und Grenzen

Die Website liefert HTML, JavaScript, Icons, Schriften und Beispiele statisch aus. Das lokale Zeichnen benötigt nach dem Laden keine Verbindung zu PeerJS. Beim Starten einer Sitzung werden die Signalisierung und STUN genutzt. Die beteiligten Dienste und Peers können dabei Netzwerkmetadaten wie IP-Adressen erfahren. Große Bilder, viele Objekte und zahlreiche gleichzeitige Verbindungen belasten insbesondere das Gerät des Gastgebers.

Über das [iroh-Relay](https://docs.iroh.computer/concepts/relays) läuft ein verschlüsselter, bidirektionaler QUIC-Stream. Vier Bytes am Anfang jeder Nachricht geben die UTF-8-Länge an. Die App akzeptiert keine Serveradressen aus Einladungen. Der Build legt das Relay fest. Standard ist ein europäischer öffentlicher Testendpunkt von n0. Bei einem eigenen kompatiblen Relay setzt der Betreiber `VITE_IROH_RELAY_URL` auf dessen öffentliche HTTPS-URL, baut die App neu und verteilt denselben Build an alle Teilnehmenden. Diese Variable ist öffentlich. Zugangsdaten gehören nicht in den statischen Build. Die öffentliche Testinfrastruktur hat Kapazitätsgrenzen und eignet sich nicht für garantierten Dauerbetrieb.

Das Repository veröffentlicht beim Push auf `main` nur den Inhalt aus `dist/` über GitHub Pages. Weder Arbeitsentwürfe noch Einladungen werden in Git gespeichert.
