# CollaborationDraw auf dem Canvas-Branch

Der [Vorschlag](README.md) und die [Funktionsliste](UMFANG.md) beschreiben den Ausgangspunkt. Hier steht, was auf diesem Branch tatsächlich umgesetzt wurde. Die GitHub-Pages-Veröffentlichung bleibt an `main` gebunden.

## 1 · Workshop

Über **Whiteboard** in der Kopfzeile oder die Taste **W** öffnet sich der Arbeitsbereich. Auf dem Telefon zeigt ihn das violette Seitenleistensymbol. Die bisherige Werkzeugleiste und die Stilwahl bleiben erreichbar.

- **Zeigen und markieren.** Der Laser verschwindet nach kurzer Zeit. Der gelbe Textmarker zeichnet einen halbtransparenten Strich, der im Projekt bleibt. Esc oder die eingeblendete Schaltfläche beendet das Werkzeug. Die Minikarte mit **M** einblenden und durch Tippen zum gewünschten Ausschnitt springen.
- **Moderieren.** Im gemeinsamen Raum kann der Host einen Timer starten, pausieren, fortsetzen und beenden. Neu Beigetretene erhalten die aktuelle Restzeit. Wenn der Host seinen Ausschnitt zeigt, können Gäste freiwillig folgen. Eigenes Zoomen, Verschieben oder Esc verlässt das Folgen.
- **Still sammeln.** Ideen bleiben bis zum Veröffentlichen in diesem Tab. Zum Teilen einzelne Ideen anhaken. Unveröffentlichte Texte werden beim Schließen verworfen.
- **Abstimmen.** Der Host startet eine Runde über die ausgewählten Formen, sonst über die Notizen oder die übrigen Formen. Es gelten höchstens 100 Ziele und 1 bis 20 Punkte pro zugelassenem Platz. Ein Gast, der über „Erneut versuchen“ im selben Tab zurückkehrt, behält das restliche Budget. Neue Plätze erfordern die Freigabe des Hosts. Die Ergebnisse sind sichtbar. Das Verfahren prüft keine persönlichen Identitäten und ist keine geheime Wahl. Nur eine ausdrücklich gespeicherte Ergebnisnotiz gehört zur Zeichnung.
- **Vorlagen und Bedienung.** Drei Vorlagen in Hoch- und Querformat nutzen den vorhandenen Mehrfachimport. Eigene Teamvorlagen lassen sich als Projektdateien weitergeben. Die durchsuchbare Objektliste führt zur Auswahl und zeigt einen Kontrasthinweis. Mit den Pfeiltasten die gewählte Form verschieben, mit Eingabe beschriften.

Der Workshop verwendet zusätzliche, getrennt geprüfte Nachrichten auf den bestehenden Verbindungen. Ältere Teilnehmer erhalten weiterhin nur die bisherigen Nachrichtentypen. Es gibt keinen zusätzlichen Server für Moderationsdaten.

**Geprüft.** 29 Modell- und Sitzungstests, Produktionsbuild, bisherige Browserprüfungen einschließlich der 28 Fenstergrößen, Referenzimporte, sechs Vorlagen, direkte und per Relay vermittelte Sitzungen, Beitritt, acht Plätze, Wiederbeitritt und gedrosselter Transfer. Ein verzögerter Import wird nur noch bei einer inhaltlichen Änderung des Projekts verworfen. Die neuen Abläufe laufen mit `npm run test:workspace` und dem optionalen Netztest `npm run test:team`. Die Tests verwenden isolierte Browserprofile und neutrale Daten. Physische Geräte in getrennten Netzen und manuelle Screenreader-Prüfungen bleiben eigene Abnahmen.

## 2 · Struktur und Team

- **Struktur.** Auswahl ausrichten, horizontal oder vertikal verteilen und mit einem aufgenommenen Stil versehen. Gruppieren, Gruppe lösen, Position oder gesamte Bearbeitung sperren. Ebenen lassen sich anlegen, umbenennen, bestücken, anordnen und auflösen. Das Ausblenden gilt lokal und stellt keinen Zugriffsschutz dar.
- **Folien.** Eine Auswahl wird zum benannten Abschnitt. Reihenfolge, Startansicht und Rahmen steuern die Präsentation. Ein neuer Import mehrerer draw.io-Seiten oder von Excalidraw-Frames legt passende Abschnitte an. Die äußere sichtbare Gruppe bleibt beim Import als gemeinsame Gruppe erhalten.
- **Team.** Kommentare hängen an Objekten oder Boardpositionen. Die Diskussion bleibt erhalten, wenn ein Objekt entfällt. Antworten sind eigenständige Einträge. Erwähnungen beziehen sich auf die aktuelle Platzkennung. Neue Chatnachrichten sieht nur, wer im Raum ist. Das Plus übernimmt eine Nachricht ins Projekt. Die letzten 80 Nachrichten bleiben bis zum Verlassen im Arbeitsspeicher.
- **Dateien und Zusammenarbeit.** Nur Projekte mit zusätzlicher Struktur benötigen Version 2. Die Browserablage hält den erweiterten Entwurf separat von Version 1. Im Projektmenü lässt sich eine vereinfachte Kopie für ältere Editoren herunterladen. Unveränderte Version-1-Projekte bleiben kompatibel. Ein alter Client kann keinen Raum mit erweiterten Daten betreten und verhindert, solange er mitarbeitet, die Umstellung des Raums. Der Host prüft Sperren und erkennt konkurrierende Gaständerungen am selben Objekt. Die Zeichnung bleibt das führende Dokument.

**Prüfumfang.** Das Modell prüft zusätzlich Verweise beim Mehrfachimport, Konflikte, Sperren, ältere Clients, Chatgrenzen und Rücknahme. Die Browserprüfung deckt die Bedienelemente, das Neuladen und die vereinfachte Kopie ab. Im Sitzungstest antworten ein direkter Gast und ein Relay-Gast gleichzeitig, ein Gast nimmt seine Antwort zurück und ein später Gast erhält alle gespeicherten Einträge ohne früheren Raumchat.

**Ergebnis der zweiten Stufe.** 38 Node-Tests, Build, Browser- und Referenzprüfungen, die neuen Strukturabläufe in Chromium, Firefox und WebKit, Live-Bearbeitung, Beitritt, acht Plätze, Wiederbeitritt, langsame Übertragung und beide gemischten Sitzungen bestanden. Für den Beitrittsdialog wurde die Browserprüfung auf dessen eigenes Formular eingegrenzt. Der neue Chat hat ein weiteres Formular.
