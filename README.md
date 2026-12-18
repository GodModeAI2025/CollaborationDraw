# CollaborationDraw

**[Zeichenfläche öffnen](https://godmodeai2025.github.io/CollaborationDraw/)** · [Beispiele](public/examples/) · [Mobilansicht](docs/mobile.png) · [Technik](docs/ARCHITEKTUR.md)

Importiere eine Prozesszeichnung aus draw.io und eine Skizze aus Excalidraw auf dasselbe Board. Verbinde die Formen mit Pfeilen, ergänze Notizen und lade andere per Link oder QR-Code ein. Alle sehen die Änderungen und die farbigen Mauszeiger der anderen. Die App läuft ohne Anmeldung direkt im Browser.

[![Bearbeitbares Beispielboard in CollaborationDraw](docs/board.png)](https://godmodeai2025.github.io/CollaborationDraw/)

## In einer Minute ausprobieren

1. **[CollaborationDraw starten](https://godmodeai2025.github.io/CollaborationDraw/)**. Das Beispiel lässt sich sofort bearbeiten. Mit **Leer starten** beginnst du auf einer leeren Fläche.
2. **Importieren** öffnet die Dateiauswahl. Wähle eine oder mehrere Zeichnungen oder ziehe sie auf das Board. Zum Ausprobieren gibt es [einen Ablauf](https://godmodeai2025.github.io/CollaborationDraw/examples/ablauf.drawio) und [eine Skizze](https://godmodeai2025.github.io/CollaborationDraw/examples/skizze.excalidraw). Der erste Import ersetzt das unveränderte Beispiel. Weitere Dateien erscheinen daneben.
3. **Präzise** und **Skizze** ändern den Zeichenstil der Auswahl oder neuer Formen. Beschrifte Objekte per Doppelklick oder Doppeltipp. Ziehe einen Pfeil von einer Form zur anderen. Verschiebe anschließend die Form.
4. **Einladen → Sitzung starten** erzeugt einen Link und einen QR-Code. Teile sie nur mit Personen, die das ganze Board lesen, verändern und speichern dürfen. Die Gäste geben einen Anzeigenamen ein und wählen **Beitreten**.
5. Lass den Gastgeber-Tab geöffnet. **Einladen bzw. Live → Sitzung beenden** schließt den Raum. Sichere das Projekt über das Menü beim Boardnamen als `.cdraw`. Später kannst du es wieder öffnen und mit einem neuen Link teilen.

## Was wird übernommen?

| Eingabe | Bearbeitbare Inhalte |
| --- | --- |
| draw.io / diagrams.net | `.drawio`, XML, mxGraphModel, komprimierte und offene Seiten, Grundformen, Beschriftungen, Farben, Verbindungen und Wegpunkte |
| Excalidraw | `.excalidraw` und Szenen-JSON, Formen, gebundene Texte, Freihandlinien, Pfeile, Verknüpfungen und eingebettete Rasterbilder |
| CollaborationDraw | `.cdraw` enthält die gemeinsamen Objekte, ihre Darstellung und Verbindungen. Öffnen ersetzt den Entwurf. Importieren fügt die Inhalte hinzu. |

Die Konvertierung ist eine Annäherung. Mehrere Seiten liegen nebeneinander, Gruppen und Ebenen werden aufgelöst. Spezielle Schablonen, komplexe Kantenverläufe, HTML-Formatierung, Schriftarten und Schraffuren können abweichen. Externe Bilder und SVG werden nicht geladen. Unbekannte Objekte können entfallen. Behalte die Quelldateien. Als Ausgabe stehen das gemeinsame Projekt und PNG zur Verfügung. Pro Projekt gelten 3.000 Objekte und 8 MB als Obergrenzen.

## Gemeinsam arbeiten

- Ein Raum fasst bis zu acht Personen einschließlich Gastgeber. Jeder Browser steuert seine Ansicht selbst. Mit **F** oder der Taste neben dem Zoom passt das gesamte Board ins Bild.
- Das lokale Board bleibt als einzelner Entwurf im Browserspeicher, soweit Platz vorhanden ist. Bei mehreren offenen Arbeitstabs kann der letzte Schreibvorgang gewinnen. Für dauerhafte Kopien nutze **Projekt speichern**. In der Gastansicht wird kein lokaler Entwurf überschrieben.
- Beim Starten und Beitreten vermittelt PeerJS Cloud den Kontakt. Google STUN hilft bei der Netzwerkerkennung. Zeichenobjekte, Anzeigenamen und Zeigerpositionen laufen über WebRTC zwischen den verbundenen Browsern. Der Gastgeber verteilt Änderungen an die anderen. Es gibt keinen eigenen Projektserver, keine Konten und keine Hintergrundsynchronisation.
- Direktverbindungen können an Firewalls oder Mobilfunknetzen scheitern. Es ist kein TURN-Relay eingerichtet. Ein Neuladen oder Schließen des Gastgeber-Tabs beendet den Raum. Bei Verbindungsverlust können Gäste eine Kopie sichern und über einen noch gültigen Link erneut beitreten.
- Der Link gewährt Schreibzugriff. Verwende ihn in einem vertrauenswürdigen Kreis. Anzeigenamen sind frei wählbar. Bei gleichzeitigen Änderungen am selben Objekt gewinnt der zuletzt vom Gastgeber verarbeitete Stand.

## Steuerung

| Aktion | Eingabe |
|---|---|
| Auswählen, verschieben, Größe ändern | V, Ziehen, Eckpunkte |
| Mehrfachauswahl | Rahmen aufziehen oder Umschalttaste + Klick |
| Ansicht bewegen | H, Leertaste + Ziehen oder zwei Finger |
| Zoomen | Mausrad, Pinch oder + / − |
| Rechteck, Raute, Ellipse | R, D, O |
| Verbindung, Linie, Freihand | A, L, P |
| Text, Notiz, Radierer | T, N, E |
| Beschriften / Zeilenumbruch | Eingabe / Umschalt + Eingabe |
| Speichern, Öffnen, Duplizieren | Strg bzw. ⌘ + S, O, D |
| Rückgängig, Wiederholen | Strg bzw. ⌘ + Z, Umschalt + Z |

## Lokal entwickeln

Mit Node.js 24 und npm im Projektordner ausführen.

```sh
npm ci
npm run dev
```

Der Produktionsbuild entsteht mit `npm run build` in `dist/`. Ein statischer Webserver genügt. Node.js wird für Entwicklung, Tests und Build verwendet. Für Einladungen über Gerätegrenzen hinweg muss die URL für alle erreichbar sein. Die öffentliche GitHub-Pages-Adresse eignet sich dafür.

```sh
npm test
npm run build
npx playwright install chromium
npm run preview
```

In einem zweiten Terminal gegen die Vorschau auf Port 4173 ausführen.

```sh
npm run test:browser
npm run test:live
```

Der Live-Test öffnet mit den Beispieldaten eine echte, vorübergehende WebRTC-Sitzung über die öffentlichen Vermittlungsdienste. Mit `BOARD_URL` können beide Browsertests dieselben Abläufe auf einem veröffentlichten Build prüfen.

## Lizenz

[Apache License 2.0](LICENSE) für den eigenen Code. [Hinweise zu Abhängigkeiten](THIRD_PARTY_NOTICES.md) und [vollständige Lizenztexte](public/licenses.txt). Unabhängiges Projekt mit eigenen Importern für die Formate von [draw.io](https://github.com/jgraph/drawio) und [Excalidraw](https://github.com/excalidraw/excalidraw).
