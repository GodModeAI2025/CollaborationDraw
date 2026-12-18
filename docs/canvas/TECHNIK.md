# Integration in die vorhandene Architektur

[Gegenstand des Vorschlags](README.md) · [30 Bereiche](UMFANG.md) · [Heutige Architektur](../ARCHITEKTUR.md)

## Was erhalten bleibt

Alle Erweiterungen setzen am [geprüften Ausgangsstand](https://github.com/GodModeAI2025/CollaborationDraw/commit/c69b3d6c65bf217c14934bc0ac55e06cc6a304a8) an. Dieser Branch fügt Dokumentation, eine lokale Entscheidungshilfe, Beispiele und zugehörige Prüfungen hinzu. Die im Folgenden beschriebenen Änderungen an der App sind Vorschläge.

| Bestehender Baustein | Ergänzung | Bedingung für die Übernahme |
|---|---|---|
| [Node.js und Vite](../../package.json), [GitHub Pages](../../.github/workflows/pages.yml) | Nur bei Bedarf geladene Module für Layout, PDF oder zusätzliche Formate | Statischer Build und relative Pfade bleiben erhalten. Zeichnen, Öffnen und Sichern benötigen weiterhin weder Anmeldung noch eigenen Anwendungsserver. |
| [Three.js und 2D-Ausweichdarstellung](../../src/render/scene.js) | Übersicht, Fokus und Präsentationsausschnitt verwenden dieselbe Kamera und dieselben Weltkoordinaten. | Anklicken, Zeichnen und PNG verwenden dieselbe Geometrie. Das Board bleibt bei deaktiviertem WebGL bedienbar. |
| [Editor](../../src/editor/editor.js), [Stilregeln](../../src/model/style.js) | Persönlicher Arbeitsmodus und kontextbezogene Aktionen | Alle elf Werkzeuge, Touch, Tastenkürzel, Präzise und Skizze bleiben erreichbar. Ein Moduswechsel ändert weder Stil noch Inhalt. |
| [Objekte](../../src/model/board.js), [Änderungen](../../src/model/changes.js) | Kommandos für Ausrichten, Anordnen und Umhängen erzeugen je eine geprüfte Transaktion. | Stabile IDs, eindeutige Bindungen und bedingtes Rückgängigmachen bleiben erhalten. Eine Aktion erzeugt einen Rücknahmeschritt. |
| [Import](../../src/importers/index.js), [Projektmenü](../../src/main.js) | Weitere Adapter liefern weiterhin Objekte und Hinweise. | Öffnen fragt vor dem Ersetzen eines eigenen befüllten Entwurfs nach. Importieren ergänzt ihn. Das unveränderte Startbeispiel darf direkt weichen. Fehler lassen das vorige Board intakt. |
| [Sitzung](../../src/collaboration/room.js), [Relay](../../src/collaboration/relay.js) | Optionale Nachrichtentypen für Moderation innerhalb derselben Sitzung | Ein Link, ein QR-Code und bis zu acht Personen einschließlich Host. Beitritt, Zeiger, langsame Übertragungen, Wiederbeitritt und Gastkopie funktionieren weiterhin über beide Wege. |

## Welche Daten wohin gehören

| Gültigkeit | Beispiele | Behandlung |
|---|---|---|
| Nur bei mir | Kamera, Auswahl, Arbeitsmodus, Fokus, eingeklappte Äste, Layoutvorschau | Kein Projekteintrag. Die eigene Ansicht wird ausschließlich beim aktiv angebotenen Folgen geteilt. |
| Privat bis zur Freigabe | Noch unveröffentlichte Ideen | Eigene lokale Ablage im Arbeitsspeicher. Keine Aufnahme in Board, Zwischenstände, Zeigervorschau, Chat, Verlauf, Export oder Beitrittsdaten. Vor dem Verlassen auf ungeteilte Entwürfe hinweisen. |
| Für den laufenden Raum | Teilnehmer, Zeiger, Laser, Timer, Abstimmung und Chat | Flüchtige, nach Typ und Größe geprüfte Nachrichten. Der Host hält den aktuellen Rundenstand. Später Beitretende bekommen die für sie zulässige Zusammenfassung. |
| Im gemeinsamen Projekt | Formen, Texte, Verbindungen und künftig Abschnitte, Themenstruktur und Diskussionen | Der Host prüft und ordnet Änderungen. Nur ausdrücklich übernommene Beschlüsse oder Abstimmungsergebnisse werden Teil der Datei. |
| Auf dem Gerät | Lokaler Entwurf, optionale Sicherungspunkte, heruntergeladene Kopien | Gastarbeit darf den eigenen lokalen Entwurf nicht ersetzen. Bei Speicherfehlern bleibt der Download möglich. |

Das Modell hält alle Personen auf derselben Zeichenfläche. Auch eine Person in der Gliederung kann sich auf ein Objekt beziehen. Ist es im eigenen Fokus verborgen, führt „Objekt zeigen“ zu seinem Ort. In der Layoutvorschau bleiben die freigegebenen Positionen maßgeblich. Zeiger auf einer privaten Vorschau werden unterdrückt. Die Vorschau lässt sich jederzeit abbrechen.

## Erster Schritt ohne Änderung des Dateiformats

1. **Minikarte und Vorlagen.** Eine verkleinerte Übersicht aus den sichtbaren Objektgrenzen und den vier Ecken des Kamerabereichs berechnen. Änderungen der Kamera lösen keine Projektänderung aus. Vorlagen gehen über den geprüften Mehrfachimport in das Board. Dabei werden auch die Verweise der Verbinder neu vergeben.
2. **Timer.** Beim Start gibt der Host eine Rundenkennung, eine fortlaufende Änderungsnummer und die Restdauer aus. Browser zählen lokal mit einer monotonen Uhr herunter. Bei Pause, Fortsetzung, Wiederbeitritt oder Rückkehr aus dem Hintergrund gleicht der Host die Restzeit ab. Veraltete Nachrichten werden verworfen. Ein Folgealarm darf pro Runde nur einmal ausgelöst werden.
3. **Folgen und Laser.** Die Moderation überträgt Mittelpunkt und sichtbaren Weltbereich. Jedes Gerät passt diesen an sein Seitenverhältnis an. Schwenken, Zoom oder Esc beendet das Folgen sofort. Laserimpulse erhalten eine kurze Lebensdauer. Bei langsamer Verbindung dürfen sie entfallen, Projektänderungen behalten Vorrang.
4. **Kompatibilität.** Die bestehenden Nachrichten für Beitritt und Begrüßung um optionale Fähigkeitsangaben ergänzen. Fehlen diese, bleibt die bisherige Bearbeitung verfügbar. Nur kompatible Teilnehmer empfangen neue Nachrichten. Der Host ordnet den Absender über den verbundenen Kanal zu. Ein Anzeigename allein erteilt keine Rechte.

## Abstimmen und privat sammeln

Eine Abstimmung erhält eine feste Liste von Objekt-IDs, ein Budget und einen Zustand wie „offen“ oder „beendet“. Der Host prüft Ziel, Restbudget und eine eindeutige Vorgangskennung. Beim Wiederbeitritt braucht der Gast eine gesonderte, vom Host zugeordnete Rückkehrkennung für seinen Platz. Die heutige neu erzeugte Teilnehmer-ID reicht dafür nicht. Ohne gültige Zuordnung bleibt das Abstimmen bis zur erneuten Zulassung gesperrt. Der Raumlink allein soll kein neues Stimmenkontingent auslösen.

Vor dem Aufdecken bleiben Ideen lokal. „Veröffentlichen“ sendet nur die ausgewählten Notizen in einem normalen Bearbeitungsschritt. Ein Test muss auch den tatsächlichen Nachrichteninhalt auf beiden Wegen prüfen. Verborgene Autoren, geheime Stimmabgabe und eine verifizierte Stimme je Mensch sind unterschiedliche Zusagen. Für diesen Entwurf gilt ausschließlich ein Budget pro zugelassenem Platz und Runde. Der Host kann Zuordnungen sehen.

## Struktur, Mindmap und Diagramm im selben Modell

**Ansichten.** Die Wahl der Werkzeugleiste und der Gliederung gehört zum lokalen Editorzustand. Für „Als Mindmap anordnen“ wählt die Person einen Startknoten und bestätigt die zugehörigen Äste. An freien Pfeilen lässt sich keine eindeutige Hierarchie ablesen. Ein Thema hat höchstens ein übergeordnetes Thema und darf niemals sein eigener Vorfahr sein. Querverbindungen bleiben normale Kanten. Mehrere Wurzeln und unverbundene Zeichnungen dürfen neben der Map bestehen.

**Bedienung.** Im ausgewählten Baum erzeugt eine Aktion ein Unterthema, eine zweite ein gleichrangiges Thema. In einem ausdrücklich aktivierten Schnellmodus können Tab und Eingabe diese Aktionen auslösen. Esc verlässt ihn. Außerhalb davon bleiben Tab für den Fokus und Eingabe für die Beschriftung erhalten. F bleibt „Alles anzeigen“ und D die Raute. Die Aktionen sind zusätzlich sichtbar und mit Touch erreichbar. Die Objektliste orientiert sich am [W3C-Muster für Baumansichten](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/). Der [Kontrastleitfaden](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) liefert Prüfkriterien für Text. Eine manuelle Prüfung mit Screenreader und Tastatur bleibt erforderlich.

**Layout.** Ein lokaler Worker erhält nur die betroffenen IDs, Maße, Anker und Kanten. Er berechnet Positionen außerhalb der Zeichenroutine. Für Prozesse mit rechtwinkligen Leitungen ist [ELK Layered](https://eclipse.dev/elk/reference/algorithms/org-eclipse-elk-layered.html) ein Kandidat für einen Vergleich mit einem einfachen eigenen Baumlayout. Ein gezeichneter Wegpunkt bleibt erhalten, solange die Person kein Neurouting anfordert. Gesperrte Objekte sind feste Hindernisse.

**Gleichzeitigkeit.** Eine Vorschau merkt sich den Ausgangsstand ihrer betroffenen Objekte. Kommt parallel ein umbenannter oder verschobener Knoten hinzu, prüft der Host beim Übernehmen, ob alle Voraussetzungen noch gelten. Bei Überschneidungen wird neu berechnet. Andere Änderungen bleiben erhalten. Erst der bestätigte Satz neuer Positionen und Wegpunkte geht an alle. Das vermeidet unterschiedliche Ergebnisse bei abweichenden Schriftmaßen und Bildschirmgrößen. Eine spätere Rücknahme respektiert zwischenzeitliche Änderungen anderer.

## Dateien ohne stillen Datenverlust erweitern

Das heutige Modell normalisiert zulässige Felder. Zusätzliche Eigenschaften würden durch einen alten Lese- oder Bearbeitungspfad verloren gehen. Deshalb genügen frei angehängte Felder an einer Datei der Version 1 nicht.

- **Heute nutzbar.** Vorlagen, Stilübertragung und Anordnung können als bestehende Formen, Beschriftungen und gebundene Linien in Version 1 ausgegeben werden. Die drei Beispiele nutzen diese Möglichkeit. Eine exportierte Anordnung speichert keine eigenständige Baumlogik.
- **Erst bei dauerhaften Zusatzdaten.** Ein neues versionsgeprüftes Format erweitert dieselbe Objektliste um Beziehungen für Gruppen, Ebenen, Abschnitte, Themen und Kommentare. Ein Thema verweist etwa auf die vorhandene Objekt-ID, die übergeordnete ID und die Position unter seinen Geschwistern. Eine eigene Kopie des Textes ist überflüssig.
- **Gemeinsame Umstellung.** Lesen, Validierung, Kopieren, Löschen, Zusammenführen, Zwischenablage, lokaler Entwurf, Begrüßungsdaten, Änderungen und Rücknahme müssen dieselben Beziehungen verstehen. Version 1 bleibt lesbar. Neue Daten werden erst nach ausdrücklichem Speichern in der neuen Version geschrieben. Eine kompatible Kopie nennt die entfallenden Eigenschaften vor dem Download.
- **Gemischte Clients.** Vor dem Übertragen muss feststehen, dass beide Seiten die benötigte Projektversion verstehen. Ältere Clients dürfen vorhandene Version-1-Räume weiter nutzen. Ein Raum mit inkompatiblen Inhalten fordert zum Aktualisieren auf. Erweiterte Struktur darf erst aktiviert werden, wenn alle Beteiligten kompatibel sind.

## Adapter und technische Grenzen

- **Zeichnungen.** Die bisherigen Importe für [draw.io](../../src/importers/drawio.js) und [Excalidraw](../../src/importers/excalidraw.js) bleiben eigene Adapter. Bereits aufgelöste Ebenen und Frames sind aus älteren Projektkopien oft nicht mehr rekonstruierbar. Für vollständigeres Einlesen braucht es die Originaldatei. Pro Zielprogramm zuerst Grundformen, dann Pfeile und Texte mit Öffnen im Originaleditor testen.
- **Dokumente.** [PDF.js](https://mozilla.github.io/pdf.js/examples/) kann einzelne Seiten im Browser auf einer Zeichenfläche darstellen. Die vorgeschlagene erste Stufe übernimmt nur ausgewählte Seiten als Bilder. Durchsuchbarer Text und PDF-Export sind eigene Aufgaben. Die aktuellen Grenzen von 3.000 Objekten und 8 MiB je Projekt gelten auch nach dem Zusammenführen und Einbetten von Bildern.
- **Code und Bibliotheken.** Für [Mermaid-Flussdiagramme](https://mermaid.js.org/syntax/flowchart.html) zunächst Namen, Grundformen und Verbindungen aus einem klar begrenzten Wortschatz abbilden. Unbekannte Direktiven, Skripte und fremde Einbettungen bleiben außen vor. Die bestehende Beschränkung auf eingebettete Zeichnungsdaten bei SVG bleibt für den Dateiimport bestehen.
- **Konflikte.** Heute entscheidet die Reihenfolge am Host bei konkurrierenden Änderungen desselben Objekts. Für gleichzeitiges Bearbeiten längerer Texte wäre ein isolierter Versuch mit [Yjs](https://docs.yjs.dev/) sinnvoll. Voraussetzung wäre ein messbarer Vorteil bei Konflikten, Speicherbedarf und Rücknahme. [Präsenzdaten](https://docs.yjs.dev/getting-started/adding-awareness) bleiben von dauerhaften Inhalten getrennt. Es wird kein zweites Synchronisationssystem vorausgesetzt.
- **Betrieb.** Die Live-Sitzung benötigt den aktiven Host und externe Vermittlung. Das [öffentliche iroh-Relay](https://docs.iroh.computer/concepts/relays) ist der bestehende Ausweichweg. Für einen garantierten Betrieb wären Verfügbarkeit, Kapazität und Verantwortung gesondert zu klären. Ein Relay allein ersetzt weder Host noch Projektablage. Dauerhafte Räume, geprüfte Identitäten und zentraler Zugriff bleiben eigene Entscheidungen.
- **Medien.** Eine spätere [Bildschirmfreigabe](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Capture_API/Using_Screen_Capture) muss vom Teilnehmenden aktiv gestartet werden. Ein Scheitern oder Ablehnen darf keine Zeichensitzung unterbrechen. Der vorhandene Datenkanal wird nicht als Videodienst eingeplant.

## Freigabekriterium für jede Ausbaustufe

Vor einer späteren Aufnahme in die Anwendung die [bestehenden Prüfungen](../TESTS.md) sowie den [Beispieltest](pruefen.mjs) und den [gemeinsamen Test](sitzung.mjs) ausführen. Neue Befehle brauchen zusätzlich je einen Test mit gleichzeitigem Gastzugriff, Rücknahme, Verbindungsabbruch und anschließendem Speichern. Bei Änderungen am Dateimodell alte und neue Dateien, gemischte Clients und einen kontrollierten Abbruch ohne Datenverlust prüfen. Bei Änderungen an Touch oder Transport zusätzlich an zwei echten Geräten in verschiedenen Netzen abnehmen.
