# Datenfluss

| Ordner | Aufgabe |
| --- | --- |
| `src/importers/` | draw.io-XML einschließlich Raw DEFLATE, Excalidraw-JSON, Projektdaten, Rasterbilder und eingebettete Zeichnungen lesen |
| `src/exporters/` | Sichtbaren Inhalt eingrenzen und nach PNG, SVG, PDF, Markdown, FreeMind, XMind, draw.io oder Excalidraw ausgeben. PNG nutzt die bestehende Renderfunktion. |
| `src/model/` | Objekte normalisieren, Begrenzungen prüfen, Verbindungen berechnen, Änderungen anwenden |
| `src/editor/` | Maus, Stift, Touch, Auswahl, Text, lokale Undo-Historie und Vorschau |
| `src/render/` | Orthografische Three.js-Szene, Canvas-Texturen, Rough.js, Canvas-Fallback und PNG |
| `src/collaboration/` | Raum, Einladungen, WebRTC, optionales iroh-Relay, Teilnehmer und Live-Zeiger |
| `public/examples/` | Kombinierbare Eingabedateien für draw.io, Excalidraw, Mermaid und BPMN |
| `docs/canvas/beispiele/` | Vorlagen im Hoch- und Querformat, beim Bauen lokal eingebunden |
| `scripts/` | Produktionsprüfung, Lizenztexte und lokale Dateien für den PDF-Leser |
| `tests/` | Node-Tests und Playwright-Szenarien |
| `.github/workflows/` | Modelltests, Build, Browserprüfung und Veröffentlichung auf GitHub Pages |

## Projektdatei

Ein Board trägt die Kennung `CollaborationDraw`, eine Versionsnummer, einen Titel und eine geordnete Liste von Objekten. Objektpositionen und Zeiger verwenden Weltkoordinaten. Zoom und Ausschnitt bleiben lokal. Pfadpunkte sind relativ zur linken oberen Ecke. Die Felder `from` und `to` verweisen auf die IDs verbundener Objekte. Beim Import bekommen alle Elemente neue IDs und Verweise werden innerhalb des Imports angepasst. So lässt sich dieselbe Datei mehrfach hinzufügen.

Das optionale Feld `sketch` speichert den Board-Standard. Ältere Dateien ohne diesen Wert bleiben lesbar. Die Darstellung einzelner Objekte wird über `rough` und `hand` festgelegt. Eine Umstellung von Board oder Auswahl ist eine einzelne Änderung und lässt sich rückgängig machen. Eine Werkzeugvorgabe für neue Objekte bleibt lokal, bis ein Objekt gezeichnet wird.

Mehrere Dateien werden zusammen geprüft und dann in einem Schritt hinzugefügt. Bei einem Fehler in einer Datei bleibt der vorherige Stand erhalten. Der Import überspringt in draw.io ausgeblendete Zellen und deren Kinder. Aus SVG liest er ausschließlich eingebettete Zeichnungsdaten. Für PNG werden bekannte Textblöcke geprüft. Die Datei eines eingelesenen Diagramms kann selbst eingebettete Bilder enthalten. Vor einer Freigabe sollte das Ergebnis deshalb kontrolliert werden.

### Erweiterte Projekte

Das [Modell](../src/model/board.js) bleibt für einfache Zeichnungen bei Version 1. Gruppen, Sperren, Ebenenzuordnung, Themen, Fachsymbole, Anschlüsse, Tabellen und Regeln sind optionale Eigenschaften der vorhandenen Objekte. Mit diesen Feldern oder zusätzlichen Einträgen steigt die Dateiversion auf 2. `records` speichert Ebenen, Abschnitte, Diskussionen und Antworten mit eigenen IDs. Die Projektprüfung validiert auch die Baum- und Tabellenbeziehungen. Beim Import mehrerer Dateien werden Abschnitte in der jeweiligen Reihenfolge angehängt. Eine vereinfachte Kopie für Version 1 erfordert die Bestätigung des Verlusthinweises.

Ein lokaler [Arbeitsbereich](../src/editor/workspace.js) hält Modus, Minikarte, Auswahl, ausgeblendete Ebenen und Zweigfokus getrennt vom Projekt. Der [Layout-Worker](../src/model/layout.worker.js) liefert Positionsvorschläge für einen Ast. Nur die bestätigte Änderung wird synchronisiert. Die [Verbindungen](../src/model/routing.js) folgen beiden Formen beim Verschieben. [Formeln](../src/model/calculation.js) werden aus einer begrenzten Grammatik ausgewertet. Das Einlesen einer Tabelle führt keine Formeln aus.

### Import und Ausgabe

Der [PDF-Leser](../src/editor/pdf-import.js) wird beim Import nachgeladen. Der Worker, seine Schriften, Zeichentabellen, Farbprofile und Decoder liegen im statischen Build. Zur Übertragung gelangen nur die bestätigten Seitenbilder und Abschnittsdaten. Das Dateiformat und die Grenzen der Adapter stehen im [Bedien- und Prüfbericht](canvas/UMSETZUNG.md).

Die [Exportauswahl](../src/exporters/scope.js) nimmt die sichtbare Zeichnung aus der lokalen Ansicht. Sie kann eine Auswahl, einen Abschnitt oder alle Präsentationsabschnitte eingrenzen. Bei einer zwischenzeitlichen gemeinsamen Änderung verlangt die Oberfläche eine erneute Prüfung. Vollständige Projektdateien enthalten auch die ausgeblendeten Objekte und die gespeicherten Diskussionsbeiträge.

## Sitzungsablauf

1. Der Host erzeugt eine zufällige Raumkennung und einen separaten Zugangswert. Beide stehen im URL-Fragment. Der statische Webhost erhält das Fragment beim Abruf der Seite nicht.
2. Der Host registriert die Raumkennung bei PeerJS. Im automatischen Modus lädt er zusätzlich iroh als WebAssembly und richtet einen temporären Endpunkt ein. Dessen öffentliche Kennung kommt in das URL-Fragment. Der Gast versucht eine WebRTC-Verbindung und wechselt bei einem Verbindungsfehler oder nach rund vier Sekunden beim Öffnen des Datenkanals zum Relay. Die vorherige Vermittlung, das Laden des Moduls und die Übertragung des Boards benötigen zusätzliche Zeit. Ohne WebRTC oder auf ausdrückliche Wahl startet der Gast direkt über das Relay. Erst nach Prüfung des Zugangswerts sendet der Host eine Projektkopie und die Teilnehmerliste. Der Zugangswert ist kein Identitätsnachweis.
3. Die Gäste zeigen lokale Änderungen sofort. Der Host verarbeitet Änderungen in Empfangsreihenfolge und verteilt die bestätigten Objektänderungen einschließlich der eigenen an alle Gäste. Gäste wenden offene lokale Änderungen erneut auf den bestätigten Stand an.
4. Jeder Browser führt seine eigene Rückgängig-Liste. Eine Rücknahme überspringt Objekte, die sich seit der betreffenden Änderung bereits wieder geändert haben. Das Verfahren bietet keine zeichenweise Zusammenführung von gleichzeitig bearbeitetem Text.
5. Zeiger und Bewegungsvorschauen sind flüchtig. Sie erscheinen weder in der Projektdatei noch im Bildexport. Beim Schließen eines Tabs meldet sich der Browser ab. Wenn die Abmeldung ausbleibt, erkennen die anderen Browser ausgefallene Verbindungen über regelmäßige Nachrichten. Das Ende der Host-Sitzung schließt die Kanäle. Der Raum wird nicht auf einem Server gespeichert.

Ein Teilnehmer teilt beim Beitritt mit, welche Projektstruktur er verarbeiten kann. Ältere Clients dürfen an einem einfachen Board mitarbeiten. Sobald eine Erweiterung benötigt wird, müssen alle aktiven Browser diese auch verarbeiten können. Änderungen umfassen neben Objekten auch Einträge, Löschungen und bei Vorschauen die geprüften Abhängigkeiten. Der Host hält eine begrenzte Liste zuletzt geänderter IDs. Damit erkennt er veraltete Gastbearbeitungen. Ein neu eingefügtes gesperrtes Objekt darf der einfügende Gast rückgängig machen, solange es unverändert ist.

Der [Workshop](../src/collaboration/workshop.js) überträgt Timer, Abstimmung, Moderationsausschnitt, Laser und Raumchat über dieselben Kanäle. Der Aufnahmevorgang ordnet die Absender dem jeweiligen Platz zu. Diese Daten werden weder als Projekt gespeichert noch mit der Zeichnung exportiert. Die Freigabe privater Ideen sowie das Speichern von Ergebnissen oder Chatbeiträgen sind ausdrückliche Bearbeitungen.

Für den ersten Download und die Initialisierung des WebAssembly-Moduls stehen 60 Sekunden zur Verfügung. Erst danach beginnt die Frist für das Anmelden beim Relay oder den Aufbau der Verbindung. Während das Board noch geladen wird, sendet auch der Gast regelmäßig kurze Nachrichten. Eingehende Teile eines Projekts zählen bereits vor dem Zusammensetzen als Aktivität. So bleibt eine langsame Übertragung von einem ausgefallenen Tab unterscheidbar.

## Betrieb und Grenzen

Die Website liefert HTML, JavaScript, Icons, Schriften und Beispiele statisch aus. Das lokale Zeichnen benötigt nach dem Laden keine Verbindung zu PeerJS. Beim Starten einer Sitzung werden die Signalisierung und STUN genutzt. Die beteiligten Dienste und Peers können dabei Netzwerkmetadaten wie IP-Adressen erfahren. Große Bilder, viele Objekte und zahlreiche gleichzeitige Verbindungen belasten insbesondere das Gerät des Gastgebers.

Über das [iroh-Relay](https://docs.iroh.computer/concepts/relays) läuft ein verschlüsselter, bidirektionaler QUIC-Stream. Vier Bytes am Anfang jeder Nachricht geben die UTF-8-Länge an. Die App akzeptiert keine Serveradressen aus Einladungen. Der Build legt das Relay fest. Standard ist ein europäischer öffentlicher Testendpunkt von n0. Bei einem eigenen kompatiblen Relay setzt der Betreiber `VITE_IROH_RELAY_URL` auf dessen öffentliche HTTPS-URL, baut die App neu und verteilt denselben Build an alle Teilnehmenden. Diese Variable ist öffentlich. Zugangsdaten gehören nicht in den statischen Build. Die öffentliche Testinfrastruktur hat Kapazitätsgrenzen und eignet sich nicht für garantierten Dauerbetrieb.

Das Repository veröffentlicht beim Push auf `main` nur den Inhalt aus `dist/` über GitHub Pages. Weder Arbeitsentwürfe noch Einladungen werden in Git gespeichert.
