# Funktionsprüfung von CollaborationDraw

Stand 18. Dezember 2026 · [App](https://godmodeai2025.github.io/CollaborationDraw/) · [Funktionen und Lücken](VERGLEICH.md) · [Testquellcode](../tests/)

## Prüfung der drei Arbeitsweisen

Der Produktionsbuild lief in Chromium, Chrome, Edge, Firefox und WebKit durch alle Bedien- und Referenzprüfungen. In jeder Browservariante meldete axe-core für 33 Ansichten keine Verstöße gegen die geprüften Regeln. Der zusätzliche [Beispieltest](../tests/example.test.js) öffnet das [Sommerfest](../public/examples/sommerfest.cdraw) mit 66 Objekten und prüft Themen, Anschlüsse und berechnete Mengen. Das Beispiel wurde auch als Projektdatei und als PDF mit drei Seiten ausgegeben.

Der [Bericht der fünf Schritte](canvas/UMSETZUNG.md) beschreibt den zusätzlichen Prüfumfang und die Grenzen. `npm run test:preview` führt nach dem Build die bisherigen Browserprogramme, den Arbeitsbereich und die automatischen Prüfungen mit axe-core auf einem temporären lokalen Port aus. Hier wird keine Sitzung gestartet. Auf einem eigenen Vorschauport lassen sich die Gruppen auch einzeln mit `test:browser`, `test:workspace` und `test:accessibility` ausführen.

Der zusätzliche Netztest `npm run test:team` verbindet einen Host mit einem direkten Gast und einem Gast über das Relay. Er prüft das gemeinsame Projekt nach jedem Funktionsbereich bis zur Sicherung nach der Trennung. `GUEST_BROWSER=webkit` wählt WebKit für das schmale Touchprofil. `node docs/canvas/pruefen.mjs --editor` prüft die sechs Vorlagen. `node docs/canvas/sitzung.mjs` kombiniert sie in einem weiteren Raum mit beiden Ausgangsformaten.

### Prüfung der veröffentlichten Anwendung mit allen drei Ansichten

Der [Pages-Lauf vom 18. Dezember 2026](https://github.com/GodModeAI2025/CollaborationDraw/actions/runs/50344944799) baute [den integrierten Editor](https://github.com/GodModeAI2025/CollaborationDraw/commit/7e2664a277e4a361daa947980a21f5de61522e94). Alle 232 ausgelieferten Dateien stimmten bytegenau mit dem lokal gebauten Stand überein. Das schließt die Startseite unter `/CollaborationDraw/`, den PDF-Worker und das [Teambeispiel](https://godmodeai2025.github.io/CollaborationDraw/examples/sommerfest.cdraw) ein.

- Ein Chromium-Raum mit direktem und vermitteltem Gast bestätigte QR-Code, Zeiger, Änderungen in beiden Richtungen, Stile, Gastimport und Rücknahme. Bei der erweiterten Zusammenarbeit sicherten beide Gäste nach Sitzungsende den gleichen Stand mit 86 Objekten.
- Bei ausgeschlossener Direktverbindung wechselten Chrome und WebKit mit 74 Objekten in beiden Richtungen in rund 5,4 Sekunden zum Relay. In einem zweiten Durchlauf lud Chrome das öffentliche Sommerfest-Beispiel und WebKit trat in einer schmalen Touchansicht bei. Der Gast konnte über drei Ideen abstimmen, die Bechermenge von 72 auf 96 ändern und die Änderung zurücknehmen. Das PDF hatte drei Seiten. Die Gastkopie enthielt anschließend wieder die ursprünglichen 66 Objekte.
- Diese Messungen stammen aus isolierten Browserprofilen auf einem Rechner. Eine Abnahme auf physischen Geräten in zwei verschiedenen Netzen bleibt offen.

### Bisherigen und neuen Editor gemeinsam prüfen

Für diese optionale Prüfung zwei getrennte Vorschauen mit den gebauten Dateien starten. Auf Port 4173 läuft der aktuelle Editor und auf Port 4174 der Ausgangsstand `c69b3d6`. Der Test verwendet zwei temporäre WebRTC-Räume mit Beispieldaten. Beide Versionen übernehmen je einmal die Gastgeberrolle.

```sh
BOARD_URL=http://127.0.0.1:4173/ PREVIOUS_BOARD_URL=http://127.0.0.1:4174/ npm run test:versions
```

Der Gast dupliziert 37 Objekte. Beide Downloads müssen übereinstimmen. Der neue Editor verweigert den Wechsel zum erweiterten Format, solange die frühere Version im Raum ist. Wenn der ältere Gast gegangen ist, ergänzt der aktuelle Host zwei Themen und einen Pfeil. Der frühere Gast erhält beim erneuten Versuch keine Projektdaten. Ein neuer Gast erhält alle 77 Objekte. Die frühere Oberfläche kennt den neuen Ablehnungsgrund noch nicht und kann deshalb einen allgemeinen Linkfehler anzeigen.

## Ergebnis und Reichweite des Ausgangsstands `c69b3d6`

Der lokale Produktionsbuild wurde mit Playwright in getrennten Profilen geprüft. Die sechs Prüfprogramme für die Oberfläche bestanden in Chromium, Google Chrome, Microsoft Edge, Firefox und WebKit. Drei dieser Browser verwenden dieselbe Chromium-Technik. Die Tests für die Oberfläche verwenden lokale Testdaten. Die vier separaten Sitzungstests verwenden vorübergehende Räume mit Beispieldaten.

| Bereich | Geprüftes Verhalten | Ergebnis |
|---|---|---|
| Objektmodell | Geometrie, Bindungen, Zeichenreihenfolge, bedingtes Rückgängigmachen, Dateigrenzen, Stil, Einladungsformat, Aufnahme in den Raum und Nachrichtentransport | 26 Node-Tests bestanden |
| Zeichenwerkzeuge | Auswahl, Hand, Rechteck, Raute, Ellipse, Pfeil, Linie, Freihand, Text, Notiz, Radierer. Prüfung per Tastatur, Maus und für ausgewählte Abläufe per Touch | Bestanden |
| Auswahl | Rahmen, Umschaltklick, alles auswählen, verschieben, Größe ändern, duplizieren, löschen und wiederherstellen | Bestanden |
| Verbindungen | An beiden Formen verankern, Endpunkt lösen und an eine andere Form heften, Beschriftung, Folgen beim Verschieben, Löschen mit Knoten und Wiederherstellen | Bestanden |
| Stil | Board, Auswahl und Werkzeugvorgabe, gemischte Darstellung, Farben, Füllung, Linienstärke, Strichelung und Textgröße | Bestanden. PNG ändert sich beim Umschalten. Nach Rückkehr zu Präzise ist die Testgrafik bytegleich. |
| Bearbeitungsverlauf | Rücknahme und Wiederholung per Taste oder Schaltfläche, Esc während einer Radierbewegung, mehrere Objekte mit einem Radierstrich, Schutz späterer Änderungen anderer | Bestanden |
| Texteingabe | Doppelklick, Doppeltipp, Eingabetaste, Zeilenumbruch, Abbruch, leeres Textobjekt und Sonderzeichen im Dateinamen | Bestanden |
| Zwischenablage | Auswahl kopieren, ausschneiden, einfügen, Text und beide Diagrammformate einsetzen, Einladungslink erkennen | Bestanden mit simulierten Zwischenablageereignissen. Die Systemzwischenablage blieb unberührt. |
| Dateien | Beispiel, neues Board, Abbruch, Sicherungskopie, umbenennen, öffnen, hinzufügen, wiederöffnen, Download als Projekt oder PNG | Bestanden |
| Import | Beide Quellen zusammen, mehrere und komprimierte draw.io-Seiten, Gruppenpositionen, ausgeblendete Ebenen, Beschriftungen, eingebettete Bilder und Wegpunkte, Drag-and-drop, fehlerhafte Eingaben | Bestanden. Ein fehlerhafter Stapel ließ das Board unberührt. Externe Testbilder wurden nicht abgerufen. |
| Speicherung | Neuladen, einzelner lokaler Entwurf, Speicherausfall, Sicherung trotz Speicherausfall, Gastentwurf kehrt nach dem Verlassen zurück | Bestanden. Volle Ablage wurde durch einen ausgelösten Speicherfehler simuliert. |
| Darstellung | Three.js und erzwungene 2D-Ausweichdarstellung, Mausrad, Hand, mittlere Maustaste, Leertaste, Einpassen, manuelle Vergrößerung und Ausrichtungswechsel | Bestanden |
| Oberflächen | 28 Fenstergrößen zwischen 320 und 1.440 Pixel Breite, jeweils Beispiel, Auswahl und nachgestellte Teilnehmerleiste mit acht Personen. Kurze Fenster, Hochformat, Querformat, Dialoge und Touch-Eingaben | Bestanden. Zwei-Finger-Zoom wurde über Chromium-Toucheingaben geprüft. |
| Einladungen | QR-Code aus dem angezeigten Canvas zurückgelesen und mit dem vollständigen Link verglichen. Kopieren und verweigerter Zugriff simuliert. Annahme per Link und per Einfügen, Abbruch und Wiederholung | Bestanden |
| Live-Bearbeitung | Drei isolierte Browserkontexte mit direkter Verbindung und Relay. Gleichzeitige Ergänzungen, Gastimport, Zeiger in beiden Richtungen, gemeinsame Stiländerung, Rücknahme und identische Projektstände | Bestanden |
| Netzgrenzen | Direktverbindung technisch ausgeschlossen. Automatischer Wechsel auf das echte Relay mit 74 Objekten, Gegenprobe über direktes WebRTC und Test ohne WebRTC auf beiden Seiten | Bestanden unter Testbedingungen |
| Schwacher Empfang | Erstmaliger Download des Relay-Moduls im Gast- oder Gastgeberprofil mit 512 kbit/s und 150 ms simulierter Latenz. Die Direktverbindung war ausgeschlossen. | Bestanden. Mit gedrosseltem Gast kam der Beitritt in einem lokalen Durchlauf nach rund 24 Sekunden zustande. |
| Langsamer Projekttransfer | Die WebRTC-Daten des Gastgebers wurden über mindestens 52 Sekunden verteilt. Das Projekt enthielt einen PNG-Export des Beispielboards. | Bestanden. Der Download beim Gast stimmte vollständig mit der Quelle überein. Eine anschließende Bearbeitung kam beim Host an. |
| Volle Sitzung | Acht getrennte Chromium-Profile auf einem Rechner, sieben direkte WebRTC-Verbindungen, acht Farben und gleichzeitiges Zeichnen. Beim neunten Beitrittsversuch erschien die Meldung über den vollen Raum. Nach Schließen eines Gast-Tabs konnte die wartende Person beitreten. | Bestanden. Alle acht heruntergeladenen Projekte waren inhaltlich identisch. |
| Wiederbeitritt | WebRTC-Verbindung eines Gastes gezielt getrennt, letzten Stand gesichert und am Host weitergezeichnet. Über „Erneut versuchen“ kam der Gast zurück und erhielt die neue Änderung. | Bestanden. Die Kopie entsprach dem Stand vor der Trennung. |
| Störungen | Fehlerhafter und abgelaufener Link, falscher Zugangswert, Gast schließt den Tab, Host beendet die Sitzung, letzten Stand sichern und danach offline lokal arbeiten | Bestanden. Beim Beenden der vollen Sitzung erhielten alle sieben Gäste eine Meldung. |

## Frühere Gegenprüfung auf GitHub Pages

Am 18. Dezember wurden [die öffentliche Seite](https://godmodeai2025.github.io/CollaborationDraw/) und der [lokal gebaute Editor](https://github.com/GodModeAI2025/CollaborationDraw/commit/c6a22183602955fddad99a0963143a838131e851) verglichen. Alle 15 ausgelieferten Dateien stimmten bytegenau überein. Die sechs Oberflächenprüfungen in Chromium, der Abgleich der Originalformate und eine Live-Sitzung mit direktem und vermitteltem Gast bestanden auch auf der öffentlichen Seite. In einem weiteren Durchlauf war die direkte Verbindung absichtlich ausgeschlossen. Von Chrome zu WebKit mit mobiler Ansicht dauerte der automatische Beitritt einschließlich der Übernahme von 74 Objekten rund 5,6 Sekunden. In der Gegenrichtung von WebKit zu Chrome waren es rund 5,4 Sekunden. Beides sind Einzelmessungen im Testnetz.

## Abgleich mit den Originalformaten

Der Abgleich bestand in allen fünf genannten Browservarianten mit denselben Quelldateien. Die externen Testgrafiken bleiben außerhalb des Repositorys.

- **draw.io** · Die lokale Desktop-Anwendung exportierte [den Beispielprozess](../public/examples/ablauf.drawio) mit eingebetteten Diagrammdaten als PNG und SVG. Beide lieferten zwei bearbeitbare Formen, den richtigen Text und einen Pfeil mit korrektem Start und Ziel.
- **Excalidraw** · Die [Originalszene](https://github.com/excalidraw/excalidraw/blob/69172518099dde53f96febec45971759576f4c3a/.github/assets/banner/scene.excalidraw) enthält 31 Einträge. 12 Beschriftungen gehören zu anderen Objekten. Nach dem Import blieben 19 bearbeitbare Objekte erhalten, darunter zwei beschriftete Haftnotizen und sieben beidseitig gebundene Pfeile. Alle Texte waren vorhanden. Neuladen und PNG-Export gelangen.
- **Excalidraw-Bildformate** · Die [Original-Testdateien](https://github.com/excalidraw/excalidraw/tree/69172518099dde53f96febec45971759576f4c3a/packages/excalidraw/tests/fixtures) der Generationen 1 und 2 lieferten je Version denselben bearbeitbaren Text aus PNG und SVG.

## Wiederholen

Mit Node.js 24 im Projektordner ausführen.

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm test
npm run build
npm run test:preview
```

Der [Pages-Workflow](../.github/workflows/pages.yml) prüft vor der Veröffentlichung das Modell und den gebauten Editor in Chromium. Für andere Browser zuerst die passende Playwright-Engine installieren oder den lokal vorhandenen Chrome- oder Edge-Kanal wählen. `BROWSER` akzeptiert `chromium`, `webkit`, `firefox`, `chrome` und `msedge`.

Für die Sitzungstests eine Vorschau mit `npm run preview` starten. In einem zweiten Terminal ausführen.

```sh
npm run test:live
npm run test:team
npm run test:join
npm run test:capacity
npm run test:slow
```

Der optionale Kapazitätstest öffnet bis zu neun isolierte Chromium-Profile und verwendet die 2D-Darstellung, um die Grafiklast zu begrenzen. `BOARD_URL` wählt eine andere Testseite. Mit `GUEST_BROWSER` kann der Gast beim Beitrittstest separat gewählt werden. `JOIN_SMOKE=1` beschränkt diesen Test auf den Beitritt bei ausgeschlossener Direktverbindung, Änderungen, lokale Sicherung und Verlassen.

Der optionale Test `test:slow` begrenzt in Chromium den Download für den Gast. `SLOW_HOST=1 npm run test:slow` begrenzt ihn stattdessen für den Gastgeber. Anschließend drosselt der Test in einem zweiten Raum gezielt die ausgehenden WebRTC-Pakete des Gastgebers. Die Prüfungen der Oberfläche verwenden für die lange Wartezeit zusätzlich eine simulierte Uhr und zurückgehaltene Moduldaten. So werden Abbruch und Fehlermeldung unabhängig von der Erreichbarkeit externer Dienste geprüft.

Der optionale Test `REFERENCE_DIR=/pfad/zur/probe npm run test:reference` liest aus diesem Verzeichnis die beiden draw.io-Exporte `ablauf.drawio.png` und `ablauf.drawio.svg`, die Excalidraw-Datei `scene.excalidraw` sowie `test_embedded_v1` und `smiley_embedded_v2` jeweils als PNG und SVG. Die Dateien werden nur im lokalen Prüfprofil geöffnet.

## Was offen bleibt

- Physische Geräte in getrennten WLAN- und Mobilfunknetzen, Safari auf iOS und Chrome auf Android wurden nicht abgenommen. Playwright-WebKit und Touch-Simulation decken diese Bedingungen nur teilweise ab. Für die Abnahme den Gastgeber aktiv lassen, den QR-Code mit einem Telefon im Mobilfunk scannen und nach dem Beitritt in beiden Richtungen Objekte und Zeiger prüfen.
- Der Test schließt direkte ICE-Kandidaten aus. Er simuliert weder Funklöcher noch Netzwechsel, Hintergrundsperren, sämtliche Firewalls oder die Last einer dauerhaft voll besetzten Sitzung. [Der öffentliche Relaydienst](https://docs.iroh.computer/concepts/relays) ist für Tests vorgesehen und kann ausgelastet sein.
- Die Prüfung belegt konkrete Abläufe. Sie ist keine Garantie für jede Quelldatei, vollständige visuelle Übereinstimmung, verlustfreien Rückexport, Barrierefreiheit, Datensicherheit oder Langzeitverfügbarkeit. Originaldateien und separate Projektkopien bleiben wichtig.
