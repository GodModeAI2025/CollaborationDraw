# Prüfung der Canvas-Vorschläge

18. Dezember 2026 · [Ausgangsstand c69b3d6](https://github.com/GodModeAI2025/CollaborationDraw/commit/c69b3d6c65bf217c14934bc0ac55e06cc6a304a8) · [Vorschlag](README.md) · [Technischer Entwurf](TECHNIK.md)

Geprüft wurden die lokale Vorschau, die sechs Beispieldateien und die vorhandene Anwendung. Die Prüffälle für künftige Funktionen in der [Funktionsliste](UMFANG.md) sind Abnahmeziele. Der damalige Konzeptstand änderte ausschließlich Dateien unter `docs/canvas/`. Für die anschließenden Änderungen am Editor gelten die [Prüfungen zur Umsetzung](UMSETZUNG.md).

## Was die Beispiele zeigen

| Prüfung | Beobachtung |
|---|---|
| [Vorschau](Vorschlag.html) | Alle 30 Einträge entsprechen der Funktionsliste. Filter nach Schritt und Umfang, Suche, Auswahl, Rücksetzen und Markdown-Download funktionierten. Beim lokalen Benutzen der Vorschau gab es keine HTTP-Anfragen. |
| Layout | In allen 21 Kombinationen aus drei Ansichten und sieben Breiten von 320 bis 1.366 Pixeln blieben die 13 vorgegebenen Texte innerhalb ihrer Karten. Keine Karten überlappten sich. |
| Dateien | Jede Ausrichtung jeder Ansicht enthält 13 Themen und 12 Verbindungen. Kennungen, Texte und Endpunktbezüge sind gleich. Das Umbenennen mit Sonderzeichen blieb beim Ansichtswechsel und beim Herunterladen erhalten. |
| [Editorprüfung](pruefen.mjs) | Alle sechs Dateien ließen sich in Chromium, Chrome, Edge, Firefox und WebKit öffnen, wieder speichern, als PNG ausgeben, umgestalten, doppelt hinzufügen und zurücknehmen. Nach dem Neuladen stimmten die Projektdaten mit dem Ausgangszustand überein. Die drei Chromium-Varianten verwenden dieselbe Browsertechnik. |
| Grafik | In Chromium erzeugten Three.js und der erzwungene 2D-Ausweichbetrieb für jede der sechs Dateien denselben PNG-Export. Dieser Vergleich betrifft die Bilddatei, nicht die gesamte Bildschirmdarstellung. |
| [Gemeinsame Sitzung](sitzung.mjs) | Chrome als Host und direkter WebRTC-Gast sowie WebKit mit Touchsimulation als Relay-Gast. Zeiger, Textänderung, alle 36 Verbindungen aus drei Vorlagen, Import der beiden Quellformate und Rücknahme funktionierten. Alle drei gespeicherten Projekte mit 80 Objekten stimmten überein. Die Stiländerung des Gastes und deren Rücknahme kamen bei allen an. Der lokale Gastspeicher blieb leer. |

## Was vom bisherigen Editor erneut geprüft wurde

| Bereich | Ergebnis im lokalen Produktionsbuild |
|---|---|
| Modell und Build | 26 von 26 Node-Tests bestanden. Alle 15 Dateien des Builds stimmten bytegenau mit dem lokalen Build des Ausgangsstands überein. |
| Browser | Alle sechs vorhandenen Oberflächenprüfungen in Chromium bestanden. Dazu gehörten 28 Fenstergrößen, Touch, Stile, Zeichnen, Dateien, Importfehler, Speicherung und Ausweichdarstellung. |
| Einladungen und Sitzung | Link und QR-Code, direktes und vermitteltes Bearbeiten, automatischer Ausweichweg, abgebrochener und erneuter Beitritt, Gastkopie und Sitzungsende bestanden. Acht Browserprofile kamen auf denselben Stand. Eine neunte Person konnte nach Freigabe eines Platzes beitreten. |
| Gedrosselte Übertragung | Bei 512 kbit/s und 150 ms simulierter Latenz am Gast gelang der erste Relay-Beitritt nach rund 24 Sekunden. Eine absichtlich über mindestens 52 Sekunden verteilte WebRTC-Übertragung des Bildprojekts endete nach rund 53 Sekunden mit identischen Projektdaten. Beides sind Einzelmessungen. |
| Dateireferenzen | Der Abgleich mit den [externen Zeichnungsbeispielen](../TESTS.md#abgleich-mit-den-originalformaten) bestand in Chromium. Geprüft wurden eingebettete draw.io- und Excalidraw-Zeichnungen sowie eine Excalidraw-Szene. |

## Prüfungen wiederholen

Im Projektordner mit Node.js 24 ausführen. Die lokale Vorschau lässt sich auch unabhängig vom Editor mit `node docs/canvas/pruefen.mjs` prüfen.

```sh
npm ci --ignore-scripts
npx playwright install chromium webkit
npm test
npm run build
npm run preview
```

In einem zweiten Terminal im selben Projektordner folgen die Browserprüfungen. Standard ist `http://127.0.0.1:4173/`. Bei einem anderen Port die Variable `BOARD_URL` anpassen.

```sh
npm run test:browser
node docs/canvas/pruefen.mjs --editor
BROWSER=webkit node docs/canvas/pruefen.mjs --editor
```

Für die übrigen Browser `BROWSER` auf `firefox`, `chrome` oder `msedge` setzen. Hierfür muss der jeweilige Browser installiert sein. Nur bei beabsichtigter Aktualisierung der Beispiele `node docs/canvas/pruefen.mjs --aktualisieren` verwenden. Dieser Aufruf überträgt die Tabelle aus `UMFANG.md` in die HTML-Datei und schreibt das Vorschaubild und die sechs Projekte neu.

Die folgenden optionalen Prüfungen verwenden externe Verbindungsdienste und temporäre Räume mit Beispieldaten. Der erste Aufruf verwendet standardmäßig Chromium für Gastgeber und direkten Gast. Für den geprüften Chrome-Durchlauf zusätzlich `BROWSER=chrome` setzen.

```sh
GUEST_BROWSER=webkit node docs/canvas/sitzung.mjs
npm run test:live
npm run test:join
npm run test:capacity
npm run test:slow
```

Die Referenzdateien und der Befehl für `test:reference` stehen in der [bestehenden Testanleitung](../TESTS.md#wiederholen). Der folgende Vergleich prüft, dass der ursprüngliche Konzept-Commit ausschließlich Vorschlagsdateien änderte.

```sh
git diff --exit-code c69b3d6 cbbd851 -- . ':(exclude)docs/canvas/**'
```

## Was am echten Gerät offen bleibt

Die Browser liefen in getrennten Profilen auf einem Rechner. Für die Abnahme in getrennten Netzen würde ich den Host im WLAN aktiv lassen, den QR-Code mit einem Telefon im Mobilfunk öffnen und den angezeigten Verbindungsweg festhalten. Anschließend auf beiden Geräten eine Karte umbenennen, eine Form verschieben, die Zeiger prüfen und die Projekte vergleichen. Nach Bildschirmsperre und erneutem Beitritt muss der Gast wieder den aktuellen Stand bekommen. WebKit mit Touchsimulation ersetzt diese Prüfung auf iOS und Android nicht.
