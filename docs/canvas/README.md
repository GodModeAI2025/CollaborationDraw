# Ein Projekt, drei Arbeitsweisen

**Integrationsvorschlag für CollaborationDraw** · 18. Dezember 2026

[Interaktives Beispiel](Vorschlag.html) · [30 Bereiche mit Prüffällen](UMFANG.md) · [Technischer Entwurf](TECHNIK.md) · [Bestehenden Editor öffnen](https://godmodeai2025.github.io/CollaborationDraw/)

**Empfehlung.** Zuerst Workshops im bestehenden Raum erleichtern. Anschließend die gemeinsame Struktur aufbauen, die Abschnitte, Mindmaps und Diagramme brauchen. Ein Moduswechsel soll niemandem die Zeichnung verschieben. Das Team entscheidet ausdrücklich, wann es ein neues Layout übernimmt.

**[Stand der Umsetzung und Tests](UMSETZUNG.md)** · Die folgende Empfehlung beschreibt das ursprüngliche Konzept. Die Vorschau zeigt den damaligen Entwurf. Im [Editor](https://godmodeai2025.github.io/CollaborationDraw/) lässt sich das [gemeinsame Teamprojekt](../../public/examples/sommerfest.cdraw) mit drei Abschnitten öffnen und bearbeiten.

**Was jede Erweiterung erhalten muss.** Ein gemeinsames Projekt im Browser, Three.js mit 2D-Ausweichdarstellung, beide Importwege und der statische Build mit Node.js und Vite. Einladungen über Link und QR-Code, gleichzeitiges Bearbeiten mit eigenen Zeigern, WebRTC und Relay bleiben Teil desselben Raums. Für die ersten Workshop-Funktionen reicht das bestehende Dateiformat.

## So würde das Team arbeiten

| Arbeitsweise | Beispiel Sommerfest | Wichtigste Bedienung |
|---|---|---|
| **Whiteboard** | Ideen für Programm, Ort, Verpflegung und Einladungen sammeln. Erst still, dann gemeinsam. | Haftnotizen, Timer, freiwilliges Folgen, Laser und später Punktabstimmung. |
| **Mindmap** | „Band buchen“ unter „Programm“ einordnen. Weitere Aufgaben über die Gliederung ergänzen. | Unterthema und Nachbarthema anlegen, Zweige ein- und ausklappen, einen Ast fokussieren. |
| **Diagramm** | Die Zuständigkeiten übersichtlich anordnen. Für einen Ablauf eigene Prozesspfeile ergänzen. | Ausrichten, Einrasten, Anschlussstellen, rechtwinklige Verbindungen und anschließend Fachsymbole. |

Bleibt „Band buchen“ dasselbe Objekt, können Kommentare, Zuständigkeiten und Verbindungen beim Umordnen erhalten bleiben. Ein Pfeil kann allerdings eine Abfolge, eine Abhängigkeit oder eine Zugehörigkeit beschreiben. Beim Überführen eines vorhandenen Diagramms in eine Mindmap muss die Person deshalb die Wurzel und die gewünschten Äste bestätigen.

[![Die Mindmap-Ansicht im lokalen Vorschlag mit vier Ästen und acht Aufgaben](Vorschau.png)](Vorschlag.html)

## Direkt ausprobieren

1. [Vorschlag.html](Vorschlag.html) über „Download raw file“ herunterladen und lokal im Browser öffnen. Eine Karte umbenennen und alle drei Ansichten vergleichen. Der Text folgt derselben Objekt-ID. Weiter unten lassen sich die 30 Bereiche filtern, auswählen und als Markdown für die Planung sichern.
2. Die gewünschte Ansicht als `.cdraw` herunterladen. Die Vorschau wählt für schmale Bildschirme ein Hochformat. Die Anordnung der gespeicherten Datei bleibt anschließend für alle gleich.
3. Im [heutigen Editor](https://godmodeai2025.github.io/CollaborationDraw/) einen vorhandenen Entwurf zuerst sichern. Über **Projekt öffnen** die Beispieldatei laden. **Einladen → Automatisch verbinden → Sitzung starten** erstellt Link und QR-Code. Den Gastgeber-Tab aktiv lassen.
4. Eine zweite Person kann eine Karte beschriften, eine Form verschieben oder ihre eigene Zeichnung importieren. Auch auf einem Board mit draw.io- und Excalidraw-Inhalten bleiben die Beispiele bearbeitbar.

| Beispiel | Querformat | Hochformat |
|---|---|---|
| Ideen sammeln | [Whiteboard](beispiele/Whiteboard.cdraw) | [Whiteboard für schmale Bildschirme](beispiele/Whiteboard-hoch.cdraw) |
| Zuständigkeiten ordnen | [Diagramm](beispiele/Diagramm.cdraw) | [Diagramm für schmale Bildschirme](beispiele/Diagramm-hoch.cdraw) |
| Aufgaben gliedern | [Mindmap](beispiele/Mindmap.cdraw) | [Mindmap für schmale Bildschirme](beispiele/Mindmap-hoch.cdraw) |

Jede Datei ist eine eigenständige Momentaufnahme mit 13 Themen und 12 gebundenen Verbindungen. Wer mehrere Dateien importiert, erhält getrennte Kopien mit neuen IDs. Im Editor wechselt die Arbeitsweise für dieselben Objekte. In der Konzeptvorschau wechselt zusätzlich die Anordnung. Eine dort geänderte Beschriftung wird erst durch den Dateiexport übernommen.

## Was zum Kern gehört

Die [30 Bereiche](UMFANG.md) umfassen **15 Kernthemen**, **10 Ausbauthemen**, **4 gesonderte Entscheidungen** und **den mobilen Webzugang**. Die Einordnung beschreibt das Ziel. Der Umsetzungsschritt berücksichtigt zusätzlich, worauf eine Funktion technisch aufbaut. So gehört der PDF-Export zum Kern, braucht für mehrere Seiten aber zunächst Abschnitte und eine Reihenfolge.

Für das erste nutzbare Paket würde ich eine Sitzung mit Timer und freiwilligem Folgen wählen. Die Moderation zeigt einen Ausschnitt, jemand tritt mit dem Telefon bei und sieht die verbleibende Zeit. Nach einem eigenen Schwenk kann der Gast unabhängig weiterarbeiten. So lässt sich zuerst prüfen, ob alle dieselbe Restzeit sehen und die eigene Ansicht jederzeit zurückbekommen. Abstimmung und private Ideen folgen danach.

## Reihenfolge und Aufwand

Die Einstufung beschreibt den relativen Entwicklungs- und Prüfaufwand. Sie ist keine Terminzusage. Die erste Stufe lässt sich ohne neue Projektversion erproben.

| Schritt | Als Erstes umsetzen | Aufwand und Abhängigkeit | Wann das Ergebnis überzeugt |
|---|---|---|---|
| 1 · Workshop | Start mit einem gemeinsamen Timer, Laser und freiwilligem Folgen. Minikarte, Vorlagen und zugängliche Bedienwege ergänzen. | Mittel. Nutzt die vorhandene Sitzung und eine lokale Übersicht. | Eine Person tritt später bei, sieht die Restzeit und verlässt das Folgen selbstständig. Der Projektexport bleibt gleich. |
| 2 · Struktur | Ausrichten, Verteilen und Formatpinsel. Danach Gruppen, Sperren, Ebenen, Abschnitte mit Präsentationsfolge, Kommentare und flüchtiger Textchat. | Hoch. Dauerhafte Beziehungen brauchen eine geprüfte Erweiterung des Datenmodells. | Eine Gruppe lässt sich inklusive ihrer Anschlüsse bewegen und wiederherstellen. Kommentare bleiben am richtigen Objekt. |
| 3 · Mindmap | Gliederung und Tastaturaktionen, Zweigfokus, danach radiale Anordnung, Liste und Organigramm. Eingerückten Text und FreeMind zuerst einlesen. | Hoch. Baut auf den stabilen Beziehungen aus Schritt 2 auf. | Eine Person strukturiert einen Ast, während die andere außerhalb des Astes weiterzeichnet. Beide Änderungen bleiben erhalten. |
| 4 · Diagramm | Einrasten und rechtwinklige Verbinder vor neuen Symbolen. Dann Prozessbibliothek, Tabellen, CSV, ein Mermaid-Teilumfang und BPMN-Beispiele. | Hoch. Geometrie, Auswahl, Import und Ausgabe müssen übereinstimmen. | Der verschobene Knoten behält seine Verbindungen. Aus Code erzeugte Formen sind einzeln editierbar. |
| 5 · Austausch | PNG für Auswahl, PDF je Abschnitt, SVG und Markdown. Rückexport nach draw.io und Excalidraw zunächst für Grundformen untersuchen. | Mittel bis hoch. Abschnitts- und Baumexport nutzen die früheren Schritte. | Eine freigegebene Auswahl lässt sich ohne private Ideen, Zeiger oder Chat versenden. Verluste beim Formatwechsel werden nachvollziehbar angezeigt. |

**Später entscheiden.** Aufgabenkarten und lokale Versionen sind plausible Erweiterungen. Medienübertragung würde ich erst nach eigenen Lasttests einplanen. Konten, zentrale Rechte und Provisionierung, Bürodateikonvertierung, Unternehmensintegrationen und KI gehören in eine gesonderte Betriebsentscheidung. Eine temporäre Browser-Sitzung ersetzt keine zentral verwaltete Plattform.

## Was die Beispiele bereits belegen

Die [Prüfung der Vorschau](pruefen.mjs) vergleicht Texte und Bindungen aller drei Ansichten, überprüft die 30 Bereiche gegen die Tabelle und kontrolliert 21 Kombinationen aus Ansicht und Fensterbreite. Mit dem Editor werden die Dateien geöffnet, als PNG ausgegeben, im Stil umgestellt, zweimal eingefügt und wiederhergestellt.

Der [Sitzungstest](sitzung.mjs) kombiniert die drei Beispiele mit den vorhandenen draw.io- und Excalidraw-Dateien. Der Host und zwei Gäste über WebRTC und Relay müssen nach Änderungen denselben Stand mit 80 Objekten erreichen. Die Prüfung deckt das bestehende gemeinsame Bearbeiten der Beispieldateien ab. Für die vorgeschlagenen neuen Funktionen enthält die [Funktionsliste](UMFANG.md) eigene Abnahmekriterien.

[Prüfergebnisse und Befehle](PRUEFUNG.md) · [Bestehende Testabdeckung](../TESTS.md)
