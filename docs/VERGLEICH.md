# Wo CollaborationDraw heute steht

Stand 18. Dezember 2026 · [App öffnen](https://godmodeai2025.github.io/CollaborationDraw/) · [Bedienung](../README.md) · [Prüfprotokoll](TESTS.md)

Die Stärke von CollaborationDraw ist der gemeinsame Arbeitsablauf. Ein Team kann eine Prozesszeichnung aus draw.io und eine Skizze aus Excalidraw zusammenführen, einzelne Objekte weiterbearbeiten und per Link gemeinsam daran arbeiten. Der größte noch offene Punkt ist der Rückweg in die beiden Quellprogramme.

## Was wird verglichen?

Von 30 Aufgabenbereichen deckt CollaborationDraw 4 im beschriebenen Umfang ab, 20 teilweise und 6 bisher gar nicht. Die Bereiche sind unterschiedlich groß. Ein fehlender Rückexport kann für ein Team wichtiger sein als mehrere verfügbare Zeichenwerkzeuge zusammen.

- Bei **draw.io** unterscheiden sich der [veröffentlichte Quellcode](https://github.com/jgraph/drawio#scope) und die [angebotenen Integrationen](https://www.drawio.com/docs/features/). Die Online-Zusammenarbeit hängt unter anderem vom Speicheranbieter ab.
- **Excalidraw** hat einen [einbettbaren Editor und eine eigene Web-App](https://github.com/excalidraw/excalidraw#features). Funktionen des kostenpflichtigen [Excalidraw+](https://plus.excalidraw.com/pricing) sind separat markiert.
- **CollaborationDraw** verwendet zwei eigene Importer und ein gemeinsames Objektmodell. „Teilweise“ weist auf eine konkrete Einschränkung hin. „Fehlt“ bezieht sich auf den geprüften Funktionsumfang von CollaborationDraw. Die Vergleichsspalten nennen relevante Funktionen der beiden Vorbilder. Sie beruhen auf deren Dokumentation. Getestet wurde CollaborationDraw.

## Zeichnen und Bearbeiten

| Aufgabe | draw.io | Excalidraw | CollaborationDraw |
|---|---|---|---|
| Fläche navigieren | Große Fläche, Seitenansicht, Raster, Lineale | Freie Fläche mit Minikarte | **Teilweise** · Zoomen, verschieben, einpassen und Punktraster. Minikarte und Lineale fehlen. |
| Grundformen | Viele Formen, Vorlagen und Fachbibliotheken | Rechteck, Ellipse, Raute und weitere Werkzeuge | **Vorhanden** · Rechteck, Ellipse und Raute per Ziehen oder Tippen. |
| Skizzieren | [Skizzenstil](https://www.drawio.com/docs/manual/styles/rough-style/) und Freihand | Handgezeichnete Linien, Formen und Schriften | **Vorhanden** · Präzise und Skizze für Board, Auswahl oder neue Objekte. Auch Text, Pfeile und Freihandlinien reagieren. |
| Stifte und Radierer | Freihandformen | Stift, Radierer und Laser | **Teilweise** · Stift und Objektradierer mit Rücknahme pro Strich. Kein Druckprofil und kein Laser. |
| Auswählen und verschieben | Rahmen, Mehrfachauswahl, Gruppen | Mehrfachauswahl und Gruppen | **Teilweise** · Rahmen und Umschaltklick, gemeinsam verschieben, duplizieren und löschen. Keine dauerhaften Gruppen. |
| Größe und Drehung | Skalieren, drehen, numerische Maße | Griffe zum Skalieren und Drehen | **Teilweise** · Größenanfasser und bearbeitbare Linienpunkte. Drehwinkel aus Dateien werden dargestellt. Drehgriff und Maßfelder fehlen. |
| Beschriften | Formatierter Text, HTML und Formeln | Stile, Schriften und gebundene Texte | **Teilweise** · Mehrzeilige Texte, Notizen, Objekt- und Pfeilbeschriftungen. Keine Rich-Text-Bearbeitung oder Formeln. |
| Farbe und Linie | Mehrere Paletten, Verläufe und Muster | Farben und mehrere Füllstile | **Teilweise** · Farbpalette, Füllung, Linienstärken, Strichelung und Schriftgrößen. Keine Muster- und Verlaufsauswahl. |
| Bilder | Bildeinbettung, Formen und eigene Bibliotheken | Bilder einsetzen, zuschneiden, wiederverwenden | **Teilweise** · Rasterbilder, verschieben und skalieren. Zuschneiden und Bibliotheken fehlen. |
| Suchen und steuern | Formensuche und Tastenkürzel | Textsuche, Befehlspalette und Tastaturabläufe | **Teilweise** · Werkzeuge und häufige Aktionen per Taste. Keine Befehlspalette oder Volltextsuche. |
| Einbettungen | Verlinkte Inhalte, Tooltips und Aktionen | Eingebettete Webinhalte | **Fehlt** · Importierte Links und aktive Webinhalte werden nicht ausgeführt. |
| Oberfläche | Hell, dunkel, verschiedene Layouts und Sprachen | Hell und dunkel, Übersetzungen | **Teilweise** · Helles, deutschsprachiges Layout für Maus und Touch. |

Quellen für die Werkzeugauswahl sind die [Funktionsübersicht von draw.io](https://www.drawio.com/docs/features/), das [Handbuch zur schnelleren Bearbeitung](https://www.drawio.com/docs/tutorials/draw-faster-diagrams/) und die [Werkzeugliste von Excalidraw](https://github.com/excalidraw/excalidraw#features).

## Diagramme und Struktur

| Aufgabe | draw.io | Excalidraw | CollaborationDraw |
|---|---|---|---|
| Knoten verbinden | Anker, Wegpunkte, Routentypen | Gebundene, beschriftete und rechtwinklige Pfeile | **Vorhanden** · Linien und Pfeile heften an Formen, folgen Verschiebungen und lassen sich an ihren Enden lösen oder neu verbinden. |
| Wege konstruieren | Automatische Umleitung, manuelle Punkte | Knickpfeile und Punkte | **Teilweise** · Wegpunkte und Kurven aus Dateien, manuelle Änderungen. Kein allgemeines Ausweichen vor Hindernissen. |
| Ausrichten | Hilfslinien, Raster, verteilen | Raster und Ausrichtungswerkzeuge | **Teilweise** · Quadratische Formen mit Umschalt. Das sichtbare Raster dient zur Orientierung. |
| Automatisch anordnen | [Layouts für Flüsse und Bäume](https://www.drawio.com/docs/manual/editor/menus/arrange-layout-menu/) | Folgeknoten per Tastatur | **Fehlt** · Der Bearbeiter ordnet die Knoten selbst an. |
| Bereiche strukturieren | [Seiten](https://www.drawio.com/docs/manual/pages/), [Ebenen](https://www.drawio.com/docs/manual/layers/), Container, Tags | Frames und Gruppen | **Teilweise** · Seiten liegen nebeneinander, Frames werden zu Rechtecken, sichtbare Gruppen werden aufgelöst. Ausgeblendete draw.io-Inhalte werden beim neuen Import ausgelassen. |
| Technische Modelle | UML, ER, Netzwerke, Tabellen und Swimlanes | Persönliche und öffentliche Formenbibliotheken | **Fehlt** · Spezialformen werden beim Import teilweise vereinfacht. |
| Daten und Code | Mermaid, CSV, SQL und Metadaten | Mermaid, Tabellenwerte als Diagramm | **Fehlt** · Kein Generator aus Tabellen, Code oder KI-Eingaben. |

Für Struktur und Diagrammerstellung siehe [draw.io](https://www.drawio.com/docs/features/), [Excalidraw](https://github.com/excalidraw/excalidraw#features) und die [Aktionen des Excalidraw-Editors](https://github.com/excalidraw/excalidraw/blob/master/packages/excalidraw/actions/index.ts).

## Dateien und Zusammenarbeit

| Aufgabe | draw.io | Excalidraw | CollaborationDraw |
|---|---|---|---|
| Originaldateien öffnen | [draw.io, XML, Visio und weitere Quellen](https://www.drawio.com/docs/manual/import/import-formats/) | [Szenen-JSON](https://plus.excalidraw.com/docs/sdk/codebase/json-schema) | **Teilweise** · draw.io-XML mit offenen oder komprimierten Seiten, Excalidraw-JSON und eigene Projektdateien zusammen auf einem Board. Kein Visio. |
| Zeichnung aus Bild laden | Diagrammdaten in PNG oder SVG | Eingebettete Szenen in [PNG](https://github.com/excalidraw/excalidraw/blob/master/packages/excalidraw/data/image.ts) und [SVG](https://github.com/excalidraw/excalidraw/blob/master/packages/excalidraw/scene/export.ts) | **Teilweise** · Unterstützte eingebettete Daten werden zu Objekten, gewöhnliche PNGs zu Bildern. Reine SVG-Grafiken werden abgewiesen. |
| Ausgabe | [Projektformate, PNG, SVG, JPEG und PDF](https://www.drawio.com/docs/manual/export/export-diagram/) | PNG, SVG, Szene und Zwischenablage. **Plus** auch PDF und PPTX | **Teilweise** · Bearbeitbares `.cdraw` und PNG. Kein Rückexport als `.drawio` oder `.excalidraw`. |
| Entwürfe | Lokale Dateien und Cloudspeicher | Lokales Autosave. **Plus** mit Sammlungen | **Teilweise** · Ein lokaler Entwurf je Browserprofil und Ursprung, dazu beliebig viele heruntergeladene Projektdateien. Kein Versionsverlauf über Sitzungen hinweg. |
| Offline | Lokale und installierbare Varianten | Web-App mit Offline-Unterstützung | **Teilweise** · Eine bereits geladene Seite kann offline zeichnen und speichern. Kein garantierter Kaltstart ohne Internet. |
| Einladen und gleichzeitig zeichnen | [Cloudbasierte Zusammenarbeit](https://www.drawio.com/docs/manual/collaboration/share-diagrams/) mit unterstützten Anbietern | Gemeinsame Sitzung mit verschlüsselter Übertragung | **Vorhanden** · Link, QR-Code, Namen, Live-Zeiger, Bearbeitungen, geteilte Stile und eigene Ansicht für bis zu acht Personen inklusive Host. |
| Netzgrenzen | Abhängig vom gemeinsamen Speicherdienst | Vermittelte Websitzung | **Teilweise** · WebRTC und optionaler verschlüsselter [Test-Relaydienst](https://docs.iroh.computer/concepts/relays). Host muss aktiv bleiben. Kein dauerhaft garantierter Dienst. |
| Konflikte | Gemeinsames Dokument über Speicheranbieter | Gemeinsame Szene | **Teilweise** · Der Host ordnet die Änderungen. Unterschiedliche Objekte bleiben erhalten. Am selben Objekt gewinnt der zuletzt verarbeitete Stand. Rücknahme schützt zwischenzeitliche Änderungen anderer. |
| Zugriffsrechte | Speicherfreigaben und Ansichtslinks | Leselinks, **Plus** mit Teamrechten | **Fehlt** · Alle mit aktivem Einladungslink dürfen bearbeiten und speichern. Keine Rollen oder bestätigten Identitäten. |
| Moderation | Gemeinsame Ansicht je Integration | Laser und [Person folgen](https://github.com/excalidraw/excalidraw/blob/master/packages/excalidraw/components/UserList.tsx), **Plus** mit Kommentaren, Präsentation, Sprache und Bildschirmfreigabe | **Teilweise** · Live-Zeiger und Notizzettel. Keine Kommentarverläufe, Präsentationssteuerung oder Medienkonferenz. |
| Schnittstellen | Einbettung, Erweiterungen, Plattformintegration | React-Komponente, **Plus** mit REST und MCP | **Fehlt** · Statische Website mit lokalem Projektformat, ohne öffentliches SDK. |

Die Unterschiede zwischen freier App und Teamangebot erläutern die [Excalidraw-Projektseite](https://github.com/excalidraw/excalidraw#excalidrawcom) und der [Tarifvergleich](https://plus.excalidraw.com/pricing).

## Empfohlene Reihenfolge

1. **Verbindlichkeit für Sitzungen.** Einen dauerhaft verfügbaren Relay-Betrieb wählen, eine Rückkehr nach Mobilfunkwechsel ermöglichen und Sitzungen mit echten iOS- und Android-Geräten abnehmen. Ein abgerissener Gast muss die eigene Kopie sichern können.
2. **Dateitreue.** Quellen in benannten Bereichen behalten, komplizierte Verbindungen und Gruppen erhalten. Beim Rückexport pro Zielprogramm vorab auf nicht abbildbare Elemente hinweisen. Zieltest ist das erneute Öffnen im jeweiligen Originaleditor.
3. **Präzision für Prozesse.** Einrasten, Verteilen und rechtwinklige Verbindungspfade. Eine verschobene Form soll ihre Verbindungen behalten und andere Knoten möglichst nicht überdecken.
4. **Gemeinsame Workshops.** Leserechte, Laser, „Person folgen“ und Kommentare an Objekten. Der Host soll Freigaben ändern können, ohne die Sitzung neu zu eröffnen.
5. **Größere Projekte.** Projektübersicht, Suche, Minikarte, wiederverwendbare Formen und PDF- oder SVG-Export ergänzen.

Die Reihenfolge priorisiert die gemeinsame Arbeit im Browser. Konten, dauerhaftes Speichern auf Servern und kostenpflichtige Dienste wären eigene Produktentscheidungen.
