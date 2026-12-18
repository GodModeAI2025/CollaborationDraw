# CollaborationDraw

**[Zeichenfläche öffnen](https://godmodeai2025.github.io/CollaborationDraw/)** · [Funktionsvergleich](docs/VERGLEICH.md) · [Prüfprotokoll](docs/TESTS.md) · [Beispiele](public/examples/) · [Mobilansicht](docs/mobile.png) · [Technik](docs/ARCHITEKTUR.md)

Importiere eine Prozesszeichnung aus draw.io und eine Skizze aus Excalidraw auf dasselbe Board. Verbinde die Formen mit Pfeilen, ergänze Notizen und lade andere per Link oder QR-Code ein. Alle sehen die Änderungen und die farbigen Mauszeiger der anderen. Die App läuft ohne Anmeldung direkt im Browser.

[![Bearbeitbares Beispielboard in CollaborationDraw](docs/board.png)](https://godmodeai2025.github.io/CollaborationDraw/)

## In einer Minute ausprobieren

1. **[CollaborationDraw starten](https://godmodeai2025.github.io/CollaborationDraw/)**. Das Beispiel lässt sich sofort bearbeiten. Mit **Leer starten** beginnst du auf einer leeren Fläche.
2. **Importieren** öffnet die Dateiauswahl. Wähle eine oder mehrere Zeichnungen oder ziehe sie auf das Board. Zum Ausprobieren gibt es [einen Ablauf](https://godmodeai2025.github.io/CollaborationDraw/examples/ablauf.drawio) und [eine Skizze](https://godmodeai2025.github.io/CollaborationDraw/examples/skizze.excalidraw). Der erste Import ersetzt das unveränderte Beispiel. Weitere Dateien erscheinen daneben.
3. **Präzise** und **Skizze** gelten für die **Auswahl**. Drücke **Esc** für das ganze **Board**. Mit aktivem Zeichenwerkzeug gilt die Änderung für **neue** Objekte. Fotos und Illustrationen behalten ihr Aussehen. Beschrifte Objekte per Doppelklick oder Doppeltipp. Ziehe einen Pfeil von einer Form zur anderen. Verschiebe anschließend die Form.
4. **Einladen → Automatisch verbinden → Sitzung starten** erzeugt einen Link und einen QR-Code. Teile sie nur mit Personen, die das ganze Board lesen, verändern und speichern dürfen. Die Gäste geben einen Anzeigenamen ein und wählen **Beitreten**.
5. Lass den Gastgeber-Tab geöffnet. **Einladen bzw. Live → Sitzung beenden** schließt den Raum. Sichere das Projekt über das Menü beim Boardnamen als `.cdraw`. Später kannst du es wieder öffnen und mit einem neuen Link teilen.

## Was wird übernommen?

| Eingabe | Bearbeitbare Inhalte |
| --- | --- |
| draw.io / diagrams.net | `.drawio`, XML, mxGraphModel, komprimierte und offene Seiten, Grundformen, Beschriftungen, Farben, Verbindungen und Wegpunkte |
| Excalidraw | `.excalidraw` und Szenen-JSON, Formen, Haftnotizen, gebundene Texte, Freihandlinien, Pfeile, Verbindungen und eingebettete Rasterbilder |
| PNG und SVG mit eingebetteter Zeichnung | Unterstützte draw.io- oder Excalidraw-Metadaten ergeben bearbeitbare Formen. Eine reine SVG-Grafik wird abgewiesen. |
| PNG, JPEG, WebP und GIF als Bild | Ein skalierbares Rasterbild, bei Animationen ein Standbild. Die längere Seite wird auf höchstens 3.072 Pixel begrenzt. |
| CollaborationDraw | `.cdraw` enthält die gemeinsamen Objekte, ihre Darstellung und Verbindungen. Öffnen ersetzt den Entwurf. Importieren fügt die Inhalte hinzu. |

Die Konvertierung ist eine Annäherung. Mehrere Seiten liegen nebeneinander, Gruppen und Ebenen werden aufgelöst. Spezielle Schablonen, komplexe Kantenverläufe, HTML-Formatierung, Schriftarten und Schraffuren können abweichen. Externe Bilder und eingebettete SVG-Grafiken werden durch Platzhalter ersetzt. Unbekannte Objekte können entfallen. Behalte die Quelldateien. Als Ausgabe stehen das gemeinsame Projekt und ein PNG ohne Projektdaten zur Verfügung. Pro Projekt gelten 3.000 Objekte und 8 MB als Obergrenzen.

**Vor dem Teilen prüfen** · Inhalte ausgeblendeter draw.io-Ebenen sowie Kinder eingeklappter Gruppen werden beim Import ausgelassen. Bei früher importierten Boards lässt sich ihre ursprüngliche Sichtbarkeit nicht rekonstruieren. Sichere bei Bedarf eine Kopie und importiere die Quelle in ein neues Board.

## Gemeinsam arbeiten

- Ein Raum fasst bis zu acht Personen einschließlich Gastgeber. Jeder Browser steuert seine Ansicht selbst. Mit **F** oder der Taste neben dem Zoom passt das gesamte Board ins Bild.
- Das lokale Board bleibt als einzelner Entwurf im Browserspeicher, soweit Platz vorhanden ist. Bei mehreren offenen Arbeitstabs kann der letzte Schreibvorgang gewinnen. Für dauerhafte Kopien nutze **Projekt speichern**. In der Gastansicht wird kein lokaler Entwurf überschrieben.
- Der Gastgeber verteilt Änderungen an die anderen. Es gibt keinen eigenen Projektserver, keine Konten und keine Hintergrundsynchronisation. Ein Neuladen oder Schließen des Gastgeber-Tabs beendet den Raum. Bei Verbindungsverlust können Gäste eine Kopie sichern und über einen noch gültigen Link erneut beitreten.
- **Direkt** verwendet WebRTC, PeerJS Cloud zur Vermittlung und Google STUN zur Netzwerkerkennung. Wer ausschließlich diesen Weg möchte, deaktiviert vor dem Start **Automatisch verbinden**. Direkte Verbindungen können an Firewalls und Mobilfunknetzen scheitern.
- **Automatisch (Beta)** bereitet beim Gastgeber zusätzlich einen Weg über ein öffentliches [iroh-Relay von n0](https://docs.iroh.computer/concepts/relays) vor. Der Gast nutzt es, wenn die direkte Verbindung scheitert oder er im Beitrittsdialog das Relay wählt. Die Übertragung über das Relay ist verschlüsselt. Beteiligte Dienste können Netzwerkdaten wie IP-Adressen sehen. Das öffentliche Relay ist ein kapazitätsbegrenzter Testdienst ohne Verfügbarkeitsgarantie. Für einen verlässlichen Dauerbetrieb ist ein eigenes oder dafür vorgesehenes Relay erforderlich.
- Der Link gewährt Schreibzugriff. Verwende ihn in einem vertrauenswürdigen Kreis. Anzeigenamen sind frei wählbar. Bei gleichzeitigen Änderungen am selben Objekt gewinnt der zuletzt vom Gastgeber verarbeitete Stand.

### Wenn der Beitritt zwischen WLAN und Mobilfunk scheitert

1. Sichere das Projekt. Lade die Seite beim Gastgeber neu, starte die Sitzung im automatischen Modus und warte, bis **Relay verfügbar** erscheint. Bleibt nur die Direktverbindung verfügbar, prüfe die Netzfreigaben und versuche es erneut.
2. Teile den **neuen** Link oder den QR-Code. Frühere Einladungen enthalten keinen Relay-Zugang. Alternativ kann der Gast über **Einladen → Einladungslink einfügen** den vollständigen Link einfügen.
3. Lass den Gastgeber-Tab aktiv. Beim ersten Beitritt kann der Download des Relay-Moduls bei schwachem Empfang einige Zeit dauern. Wähle auf dem anderen Gerät bei Bedarf **Direkt über das Relay beitreten**. Der Dialog schließt sich, sobald das Board angekommen ist. In der Teilnehmerliste steht der tatsächliche Verbindungsweg.
4. Falls der Host den Raum beendet hat, brauchst du einen neuen Link. Wenn das Netz sowohl WebRTC als auch den Zugriff auf das Relay sperrt, ist kein Beitritt möglich.

## Steuerung

| Aktion | Eingabe |
|---|---|
| Auswählen, verschieben, Größe ändern | V, Ziehen, Eckpunkte |
| Mehrfachauswahl | Rahmen aufziehen oder Umschalttaste + Klick |
| Auswahl versetzen | Pfeiltasten für 1 Einheit, mit Umschalttaste für 10 |
| Pfeil oder Linie anpassen | Auswählen und Endpunkt ziehen. Einen geraden Pfeil zwischen zwei Formen in der Mitte ziehen, um ihn zu knicken. |
| Ansicht bewegen | H, Leertaste + Ziehen oder zwei Finger |
| Zoomen | Mausrad, Pinch oder + / − |
| Rechteck, Raute, Ellipse | R, D, O |
| Verbindung, Linie, Freihand | A, L, P |
| Text, Notiz, Radierer | T, N, E |
| Beschriften / Zeilenumbruch | Eingabe / Umschalt + Eingabe |
| Speichern, Öffnen, Duplizieren | Strg bzw. ⌘ + S, O, D |
| Kopieren, Ausschneiden, Einfügen | Strg bzw. ⌘ + C, X, V. Auch Text, Szenen-JSON und draw.io-XML lassen sich einfügen. |
| Rückgängig, Wiederholen | Strg bzw. ⌘ + Z, Umschalt + Z |
| Abbrechen, Auswahl aufheben | Esc |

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
npm run test:preview
```

`test:preview` startet eine lokale Vorschau auf einem freien Port, prüft die Oberfläche und beendet den Server. Für die zusätzlichen Online-Tests starte zunächst die Vorschau.

```sh
npm run preview
```

In einem zweiten Terminal gegen die Vorschau auf Port 4173 ausführen.

```sh
npm run test:browser
npm run test:live
npm run test:join
npm run test:capacity
npm run test:slow
```

Die vier Sitzungstests verwenden ausschließlich Beispieldaten und öffnen vorübergehende Räume über die öffentlichen Dienste. Mit `BOARD_URL` prüfen die Browsertests einen veröffentlichten Build. Mit `BROWSER=webkit` oder `BROWSER=firefox` lässt sich nach Installation der jeweiligen Playwright-Browser die Engine wechseln. `GUEST_BROWSER` wählt beim Beitrittstest separat den Gastbrowser. Die optionalen Tests für Kapazität und langsame Verbindungen verwenden Chromium. Der erste öffnet kurzzeitig neun isolierte Browserprofile auf demselben Gerät. Der zweite simuliert einen langsamen Download und einen verzögerten Boardtransfer.

## Lizenz

[Apache License 2.0](LICENSE) für den eigenen Code. [Hinweise zu Abhängigkeiten](THIRD_PARTY_NOTICES.md) und [vollständige Lizenztexte](public/licenses.txt). Unabhängiges Projekt mit eigenen Importern für die Formate von [draw.io](https://github.com/jgraph/drawio) und [Excalidraw](https://github.com/excalidraw/excalidraw).
