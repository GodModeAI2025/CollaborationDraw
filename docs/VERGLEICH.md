# Funktionsvergleich für den Canvas-Branch

Stand 18. Dezember 2026 · [Veröffentlichte Version auf main](https://godmodeai2025.github.io/CollaborationDraw/) · [Stand des Branches](canvas/UMSETZUNG.md) · [Bedienung](../README.md) · [Prüfprotokoll](TESTS.md)

Die Stärke von CollaborationDraw ist der gemeinsame Arbeitsablauf. Ein Team kann eine Prozesszeichnung aus draw.io und eine Skizze aus Excalidraw zusammenführen, einzelne Objekte weiterbearbeiten und per Link gemeinsam daran arbeiten. Der Canvas-Branch kann Grundformen, ihre Beschriftungen und gebundene Pfeile wieder als bearbeitbare Dateien für beide Quellprogramme ausgeben.

## Was wird verglichen?

Von 30 Vergleichsaufgaben deckt dieser Zweig 6 im beschriebenen Umfang ab, 21 teilweise und 3 bisher gar nicht. Diese Gegenüberstellung verwendet andere Kategorien als der [Canvas-Vorschlag](canvas/UMFANG.md). Die Bewertung bezieht sich auf den Browsereditor dieses Branches. Die Spalten zu den Quellprogrammen beruhen auf dem ursprünglichen Vergleich.

- Bei **draw.io** unterscheiden sich der [veröffentlichte Quellcode](https://github.com/jgraph/drawio#scope) und die [angebotenen Integrationen](https://www.drawio.com/docs/features/). Die Online-Zusammenarbeit hängt unter anderem vom Speicheranbieter ab.
- **Excalidraw** hat einen [einbettbaren Editor und eine eigene Web-App](https://github.com/excalidraw/excalidraw#features). Funktionen des kostenpflichtigen [Excalidraw+](https://plus.excalidraw.com/pricing) sind separat markiert.
- **CollaborationDraw** verwendet eigene Adapter und ein gemeinsames Objektmodell. „Teilweise“ weist auf eine konkrete Einschränkung hin. „Fehlt“ bezieht sich auf den geprüften Funktionsumfang von CollaborationDraw. Die Vergleichsspalten nennen relevante Funktionen der beiden Vorbilder. Sie beruhen auf deren Dokumentation. Getestet wurde CollaborationDraw.

## Zeichnen und Bearbeiten

| Aufgabe | draw.io | Excalidraw | CollaborationDraw |
|---|---|---|---|
| Fläche navigieren | Große Fläche, Seitenansicht, Raster, Lineale | Freie Fläche mit Minikarte | **Teilweise** · Zoomen, verschieben, einpassen und Minikarte mit Sprung zur gewählten Position. Lineale fehlen. |
| Grundformen | Viele Formen, Vorlagen und Fachbibliotheken | Rechteck, Ellipse, Raute und weitere Werkzeuge | **Vorhanden** · Rechteck, Ellipse und Raute per Ziehen oder Tippen. |
| Skizzieren | [Skizzenstil](https://www.drawio.com/docs/manual/styles/rough-style/) und Freihand | Handgezeichnete Linien, Formen und Schriften | **Vorhanden** · Präzise und Skizze für Board, Auswahl oder neue Objekte. Auch Text, Pfeile und Freihandlinien reagieren. |
| Stifte und Radierer | Freihandformen | Stift, Radierer und Laser | **Teilweise** · Stift, gelber Marker, flüchtiger Laser und Objektradierer mit Rücknahme. Keine druckabhängige Linienbreite. |
| Auswählen und verschieben | Rahmen, Mehrfachauswahl, Gruppen | Mehrfachauswahl und Gruppen | **Vorhanden** · Rahmen und Umschaltklick, dauerhafte Gruppen, Bewegung, Duplizieren, Löschen und Sperren. |
| Größe und Drehung | Skalieren, drehen, numerische Maße | Griffe zum Skalieren und Drehen | **Teilweise** · Größenanfasser und bearbeitbare Linienpunkte. Drehwinkel aus Dateien werden dargestellt. Drehgriff und Maßfelder fehlen. |
| Beschriften | Formatierter Text, HTML und Formeln | Stile, Schriften und gebundene Texte | **Teilweise** · Mehrzeilige Texte, Notizen, Objekt- und Pfeilbeschriftungen. Berechnungen in Tabellen, keine Rich-Text-Bearbeitung oder Formelsatz. |
| Farbe und Linie | Mehrere Paletten, Verläufe und Muster | Farben und mehrere Füllstile | **Teilweise** · Formatpinsel, Farbpalette, Füllung, Linienstärken, Strichelung und Schriftgrößen. Muster und Verläufe fehlen. |
| Bilder | Bildeinbettung, Formen und eigene Bibliotheken | Bilder einsetzen, zuschneiden, wiederverwenden | **Teilweise** · Rasterbilder und ausgewählte PDF-Seiten, verschieben und skalieren. Kein Zuschneiden. |
| Suchen und steuern | Formensuche und Tastenkürzel | Textsuche, Befehlspalette und Tastaturabläufe | **Teilweise** · Objektliste mit Suche in Beschriftungen und nach Formtyp, dazu Tastaturaktionen. Keine Befehlspalette. |
| Einbettungen | Verlinkte Inhalte, Tooltips und Aktionen | Eingebettete Webinhalte | **Fehlt** · Importierte Links und aktive Webinhalte werden nicht ausgeführt. |
| Oberfläche | Hell, dunkel, verschiedene Layouts und Sprachen | Hell und dunkel, Übersetzungen | **Teilweise** · Helles, deutschsprachiges Layout für Maus und Touch. |

Quellen für die Werkzeugauswahl sind die [Funktionsübersicht von draw.io](https://www.drawio.com/docs/features/), das [Handbuch zur schnelleren Bearbeitung](https://www.drawio.com/docs/tutorials/draw-faster-diagrams/) und die [Werkzeugliste von Excalidraw](https://github.com/excalidraw/excalidraw#features).

## Diagramme und Struktur

| Aufgabe | draw.io | Excalidraw | CollaborationDraw |
|---|---|---|---|
| Knoten verbinden | Anker, Wegpunkte, Routentypen | Gebundene, beschriftete und rechtwinklige Pfeile | **Vorhanden** · Linien und Pfeile heften an Formen, folgen Verschiebungen und lassen sich an ihren Enden lösen oder neu verbinden. |
| Wege konstruieren | Automatische Umleitung, manuelle Punkte | Knickpfeile und Punkte | **Teilweise** · Seitliche Anschlüsse, rechtwinklige Führung, Wegpunkte und Kurven. Kein allgemeines Ausweichen vor Hindernissen. |
| Ausrichten | Hilfslinien, Raster, verteilen | Raster und Ausrichtungswerkzeuge | **Vorhanden** · Raster, Hilfslinien und Einrasten im Diagramm, Ausrichten und Verteilen über die Strukturwerkzeuge. |
| Automatisch anordnen | [Layouts für Flüsse und Bäume](https://www.drawio.com/docs/manual/editor/menus/arrange-layout-menu/) | Folgeknoten per Tastatur | **Teilweise** · Radial, Liste, Organigramm und nach rechts für bestätigte Mindmap-Äste. Die Vorschau lässt sich abbrechen. Keine allgemeine Prozessanordnung. |
| Bereiche strukturieren | [Seiten](https://www.drawio.com/docs/manual/pages/), [Ebenen](https://www.drawio.com/docs/manual/layers/), Container, Tags | Frames und Gruppen | **Teilweise** · Gruppen, Ebenen und Abschnitte mit Startansicht und Präsentation. Neue Importe übernehmen mehrere draw.io-Seiten und Excalidraw-Frames als Abschnitte. Komplexe Hierarchien werden vereinfacht. |
| Technische Modelle | UML, ER, Netzwerke, Tabellen und Swimlanes | Persönliche und öffentliche Formenbibliotheken | **Teilweise** · 30 eigene Symbole für Abläufe, UML, ER, Cloud und BPMN sowie bearbeitbare Tabellen. Fremdschablonen werden vereinfacht. |
| Daten und Code | Mermaid, CSV, SQL und Metadaten | Mermaid, Tabellenwerte als Diagramm | **Teilweise** · CSV, TSV, Änderungsprüfung, Zellbindungen, Farbregeln und Grundrechenarten. Eigener Mermaid-Teilumfang für Flussdiagramme. Keine SQL- oder KI-Eingaben. |

Für Struktur und Diagrammerstellung siehe [draw.io](https://www.drawio.com/docs/features/), [Excalidraw](https://github.com/excalidraw/excalidraw#features) und die [Aktionen des Excalidraw-Editors](https://github.com/excalidraw/excalidraw/blob/master/packages/excalidraw/actions/index.ts).

## Dateien und Zusammenarbeit

| Aufgabe | draw.io | Excalidraw | CollaborationDraw |
|---|---|---|---|
| Originaldateien öffnen | [draw.io, XML, Visio und weitere Quellen](https://www.drawio.com/docs/manual/import/import-formats/) | [Szenen-JSON](https://plus.excalidraw.com/docs/sdk/codebase/json-schema) | **Teilweise** · draw.io-XML mit offenen oder komprimierten Seiten, Excalidraw-JSON und Projektdateien zusammen auf einem Board. Hinzu kommen Mindmap-Formate, BPMN mit Koordinaten und experimentelle Gliffy- und VSDX-Importe. |
| Zeichnung aus Bild laden | Diagrammdaten in PNG oder SVG | Eingebettete Szenen in [PNG](https://github.com/excalidraw/excalidraw/blob/master/packages/excalidraw/data/image.ts) und [SVG](https://github.com/excalidraw/excalidraw/blob/master/packages/excalidraw/scene/export.ts) | **Teilweise** · Unterstützte eingebettete Daten werden zu Objekten, gewöhnliche PNGs zu Bildern. Reine SVG-Grafiken werden abgewiesen. |
| Ausgabe | [Projektformate, PNG, SVG, JPEG und PDF](https://www.drawio.com/docs/manual/export/export-diagram/) | PNG, SVG, Szene und Zwischenablage. **Plus** auch PDF und PPTX | **Teilweise** · Projektdatei, PNG, SVG, PDF, Markdown, FreeMind, XMind und Rückexport bearbeitbarer Grundformen in beide Quellformate. Formatabhängige Hinweise vor dem Speichern. |
| Entwürfe | Lokale Dateien und Cloudspeicher | Lokales Autosave. **Plus** mit Sammlungen | **Teilweise** · Ein lokaler Entwurf je Browserprofil und Ursprung, dazu beliebig viele heruntergeladene Projektdateien. Kein Versionsverlauf über Sitzungen hinweg. |
| Offline | Lokale und installierbare Varianten | Web-App mit Offline-Unterstützung | **Teilweise** · Eine bereits geladene Seite kann offline zeichnen und speichern. Kein garantierter Kaltstart ohne Internet. |
| Einladen und gleichzeitig zeichnen | [Cloudbasierte Zusammenarbeit](https://www.drawio.com/docs/manual/collaboration/share-diagrams/) mit unterstützten Anbietern | Gemeinsame Sitzung mit verschlüsselter Übertragung | **Vorhanden** · Link, QR-Code, Namen, Live-Zeiger, Bearbeitungen, geteilte Stile und eigene Ansicht für bis zu acht Personen inklusive Host. |
| Netzgrenzen | Abhängig vom gemeinsamen Speicherdienst | Vermittelte Websitzung | **Teilweise** · WebRTC und optionaler verschlüsselter [Test-Relaydienst](https://docs.iroh.computer/concepts/relays). Host muss aktiv bleiben. Kein dauerhaft garantierter Dienst. |
| Konflikte | Gemeinsames Dokument über Speicheranbieter | Gemeinsame Szene | **Teilweise** · Der Host ordnet bestätigte Änderungen und weist veraltete Gastbearbeitungen am selben Objekt zurück. Die Rücknahme schützt spätere Änderungen anderer. Kein zeichenweises Zusammenführen. |
| Zugriffsrechte | Speicherfreigaben und Ansichtslinks | Leselinks, **Plus** mit Teamrechten | **Fehlt** · Alle mit aktivem Einladungslink dürfen bearbeiten und speichern. Keine Rollen oder bestätigten Identitäten. |
| Moderation | Gemeinsame Ansicht je Integration | Laser und [Person folgen](https://github.com/excalidraw/excalidraw/blob/master/packages/excalidraw/components/UserList.tsx), **Plus** mit Kommentaren, Präsentation, Sprache und Bildschirmfreigabe | **Teilweise** · Laser, freiwilliges Folgen, Timer, stille Ideen, Punktvergabe, Präsentation, Kommentarverläufe und Chat. Keine Medienkonferenz. |
| Schnittstellen | Einbettung, Erweiterungen, Plattformintegration | React-Komponente, **Plus** mit REST und MCP | **Fehlt** · Statische Website mit lokalem Projektformat, ohne öffentliches SDK. |

Die Unterschiede zwischen freier App und Teamangebot erläutern die [Excalidraw-Projektseite](https://github.com/excalidraw/excalidraw#excalidrawcom) und der [Tarifvergleich](https://plus.excalidraw.com/pricing).

## Grenzen des aktuellen Stands

- **Verbindungen.** Der Wiederbeitritt und die lokale Sicherung sind geprüft. Unterbrechungen durch Funkwechsel und Hintergrundsperren bleiben auf echten Geräten zu testen. Das öffentliche Relay bietet keine garantierte Verfügbarkeit.
- **Dateitreue.** Die Zielprogramme konnten die geprüften Grundformen einlesen. Fremdschablonen, komplexe Gruppen, Schriften, Linienführung und eingebettete Sonderinhalte brauchen je nach Quelldatei weitere Prüfungen. Die Projektdatei bleibt für die Weiterarbeit maßgeblich.
- **Organisation.** Der Browserraum hat weder geprüfte Identitäten noch eine zentrale Rechteverwaltung. Konten, dauerhaftes Speichern auf Servern und kostenpflichtige Dienste erfordern eigene Produktentscheidungen.
