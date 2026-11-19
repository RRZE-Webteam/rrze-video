# RRZE Video 6.0.0

## Referenzstand und Zuständigkeiten

Ausgangspunkt ist 5.0.18 (Commit `0d1d73d`). Zielplattform sind WordPress ab 6.6 und PHP ab 7.4. Die lokale Hauptabnahme erfolgt auf der Multisite mit WordPress 7.1.4.

| Arbeitspaket | Verantwortung | Abnahme |
| --- | --- | --- |
| Toolchain | npm-Lockfile, TypeScript, Webpack, Lint | Frischer Build und eigenständige Typprüfung |
| WordPress | Sichtbarkeit, FAU-Renderer, REST, PHPUnit | Öffentliche und geschützte Quellen, keine Entwürfe im Frontend |
| Player | Video.js-HTML-Komponenten, Wiedergabe, FAU-Stil | Clip/Loop/Replay, adaptive HLS-Qualität, Tastatur, Kapitel |
| Gutenberg | Vorschau und Kapitelbearbeitung | Bestehende Blöcke öffnen, bearbeiten und erneut laden |
| Integration | Browser, Sprachen, ZIP und Versionsangaben | Tatsächlich ausgelieferte Assets lokal prüfen |

## Referenzfälle

Die FAU-oEmbed-Schnittstelle liefert für [65085](https://www.fau.tv/clip/id/65085) und [25676](https://www.fau.tv/clip/id/25676) Videos mit deutschem VTT und mehreren MP4-Qualitäten. Der veröffentlichte lokale Beitrag 431 auf Site 1 enthält einen bestehenden Block mit dem Ausschnitt 10–15 Sekunden. In den untersuchten Beiträgen ist kein Altblock mit Clipstart und Kapiteln zusammen gespeichert. Der NAT-Entwurf 176990 kombiniert Clipstart 10, Clipende 20, Loop und zwei Kapitel im alten Speicherformat. Die Kapitel liegen bei 12–14 und 15–19 Quellsekunden. Der dritte Block verwendet die geschützte Clip-ID 64757.

Gespeicherte Kapitel werden wie im bisherigen Frontend als Zeitpunkte in der Quelldatei gelesen. Der Editor nutzt dieselben Quellsekunden beim Anlegen und Ändern. Die sichtbare Clip-Zeitleiste beginnt bei null. Ein Sprung zum Kapitel bei Quellsekunde 12 ergibt im Ausschnitt 10–15 die Anzeige 0:02. Eine vorhandene Kapitel-ID oder Zeit wird beim bloßen Öffnen nicht neu geschrieben.

## Vertrag zwischen den Komponenten

Der PHP-Renderer und die Gutenberg-Vorschau erzeugen pro Medium einen Host mit `data-rrze-player`. Dessen JSON enthält Titel, Medientyp, Quellen und optionale Untertitel, Poster, Seitenverhältnis, Kapitel, Start, Clipgrenzen und Schleife. Öffentliche FAU-REST-Antworten liefern die Basis als `player`. Der Editor ergänzt die Blockeinstellungen. Ein Player meldet Quellposition und Quelldauer über `rrze-video-time` am eigenen Host. Geschützte Videos werden ausschließlich serverseitig für das Frontend aufgelöst.

## Bedienung

Die Kapitel stehen dem Video.js-Skin als Textspur zur Verfügung. Der Skin zeigt die Segmente in der Zeitleiste. Die Kapitelbearbeitung erfolgt im Gutenberg-Block. Adaptive HLS-Qualitäten hängen von den vom Stream angebotenen Stufen ab. Bei progressivem MP4 startet die Hauptdatei des Portals. Beide Ansichten verwenden die Wiedergabetaste des Skins.

## Entwicklung und Abnahme

- Die unterstützten Node-Versionen stehen in `package.json`. `npm ci` installiert den festgeschriebenen Paketstand. `npm run typecheck` verwendet TypeScript 7.0.2. Der Lint-Parser von WordPress Scripts 37 benötigt zusätzlich TypeScript 6.
- Vor dem Paketbau `npm run lint:js`, `npm run lint:css` und `npm run build` ausführen. Mit `npm run plugin-zip` entsteht das installierbare Archiv. Es enthält die dynamisch geladenen Player-, Sprach- und HLS-Dateien unter `build/`.
- Der Browsertest unter `tests/player.test.cjs` erzeugt mit FFmpeg ein kurzes Video und prüft das gebaute Plugin. Mit vorhandenem Chrome nach dem Build `RRZE_TEST_BROWSER_CHANNEL=chrome node --test tests/player.test.cjs` ausführen. Mit installiertem Playwright-Chromium genügt `node --test tests/player.test.cjs`.
- Für PHP-Tests `composer install` ausführen. `WP_CORE_DIR` auf den zu prüfenden Core und `WP_TESTS_DB_NAME` auf eine separate Testdatenbank setzen. `composer test` und `WP_MULTISITE=1 composer test` prüfen beide Betriebsarten. Die CI-Datei ordnet die WordPress-Testbibliothek der jeweiligen Core-Version zu.

| Prüfung | Befund am 19.11.2026 |
| --- | --- |
| WordPress 6.6 mit PHP 7.4.33 und WordPress 7.1.4 mit PHP 8.3.36 | In Single- und Multisite jeweils 9 Tests und 70 Assertions bestanden. Die Tests decken unter anderem beide Shortcodes, Widget, Block, REST, Sichtbarkeit, iFrames und simulierte Portalantworten ab. |
| Öffentliche FAU-Clips im Firefox-Frontend der NAT-Site | Beide Videos abgespielt. Der erste Player blieb pausiert, während der zweite weiterlief. Quellsekunde 12 entsprach 2 Sekunden im 10-Sekunden-Ausschnitt. |
| Firefox-Editor auf der NAT-Site | Erstes Kapitel auf „Kapitel A · Firefox“ umbenannt und den Entwurf gespeichert. Nach erneutem Öffnen blieben Beschriftung, beide Kapitel-IDs und die Zeiten 12–14 sowie 15–19 erhalten. Die Frontend-Vorschau zeigte die Änderung. |
| Geschützter Clip 64757 | Die API der NAT-Site lieferte die Metadaten. Der Medienserver antwortete beim Laden der HLS-Wiedergabeliste in Firefox mit HTTP 403. In der Seitenvorschau erschien daraufhin der Link zum Clip im FAU-Videoportal. Eine erfolgreiche Wiedergabe dieses echten Clips bleibt unter einem vom Medienserver zugelassenen Zugang zu bestätigen. |
| Lokaler Browsertest mit erzeugten MP4-, Audio-, VTT- und HLS-Dateien | Chromium, Firefox und WebKit bestanden Wiedergabe, Clipende, Replay, Schleife, Kapitel und Untertitel. Chromium und Firefox schalteten im eingebauten HLS-Menü von automatischer Wahl auf 90p. WebKit spielte die HLS-Quelle im automatischen Modus. |
| Installationspaket | Das ZIP mit 108 Dateien wurde auf einem separaten WordPress 6.6 mit PHP 7.4.33 installiert und aktiviert. Blockregistrierung, Shortcode und Player-Assets wurden aus dieser Installation geprüft. |
| npm-Audit | Keine Meldung in Laufzeitpaketen. In Entwicklungswerkzeugen bleiben zehn Meldungen, davon eine hohe. Die von npm vorgeschlagenen Änderungen überschreiten die Versionsvorgaben der WordPress-Werkzeuge. |

Für die nächste Browserabnahme denselben Entwurf in Firefox öffnen, die Grenzen des Ausschnitts mit der Tastatur prüfen und eine Änderung an der Kapitelbeschriftung speichern. Die lokale Vorschau ist nur für Benutzer mit Zugriff auf den Entwurf verfügbar. [Testentwurf auf der NAT-Site](https://nat.multisite.localhost:8890/wp-admin/post.php?post=176990&action=edit)
