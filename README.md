# TurtleClient Launcher

Eigenständiger Desktop-Launcher für Turtle Client: Minecraft-Anmeldung,
Client-Updates, Ressourcenaufbereitung und Spielstart. Entwickelt mit Tauri 2,
Rust und React auf Basis des [Millida Launchers](https://github.com/millida/launcher).
Turtle ist ein unabhängiger Fork; Herkunft und Lizenzen stehen in `UPSTREAM.md`,
`NOTICE`, `THIRD-PARTY.md` und `LICENSE`.

## Repository-Struktur

| Bereich | Ort |
| --- | --- |
| Launcher-Oberfläche, Styles und Zustand | `src/` |
| Native Launcher-Funktionen und IPC | `src-tauri/` |
| Turtle-Bootstrap und Installer | `installer/` |
| Build-, Signatur- und Download-Werkzeuge | `scripts/` |
| Launcher-Assets | `public/`, `media/` |
| Turtle-Anleitungen | `docs/` |
| Übernommene Upstream-Anleitungen und Übersetzungen | `docs/upstream/` |

Der Spielcode liegt in [TurtleClient-Mod](https://github.com/TurtleClient/TurtleClient-Mod),
die Oberfläche der Website in [turtleclient-website](https://github.com/TurtleClient/turtleclient-website).
Der eigenständige Freundesdienst wird ausschließlich in
[Ocean-Rest/services/friends](https://github.com/TurtleClient/Ocean-Rest/tree/master/services/friends)
gepflegt. Dieser Launcher enthält keine Server- oder Website-Kopie.

## Entwicklung

```sh
bun install --frozen-lockfile
pwsh -NoProfile -File scripts/prepare-account-provider.ps1
bun run dev
bun run typecheck
bun test
bun run build:web
bun run tauri dev
```

Voraussetzungen und vollständige Prüfungen: [CONTRIBUTING.md](CONTRIBUTING.md).
Die Anwendung bleibt GPL-3.0-only; mitgelieferte Komponenten behalten ihre
jeweiligen Lizenzen. Vorhandene Installer-/Updater-Verträge bleiben unverändert.

## Freiauswahl und Verlosungscodes

Ocean verwaltet alle Preise und Berechtigungen: Admins und Mods bekommen
Cosmetics kostenlos. Translator haben vier, Partner zwei freie neue Artikel pro
UTC-Kalendermonat. Diese bleiben dauerhaft; ungenutzte Plätze verfallen.
Jeder fehlende Bundle-Bestandteil zählt einzeln. Nach Verbrauch gelten normale
Preise, mit aktivem Plus 10 % Rabatt. Geschenke übertragen keine Freiplätze.

Partner können zusätzlich einen einmal einlösbaren Verlosungscode pro Monat
erstellen; Admins ohne Monatslimit. Der Code vergibt ein öffentliches
Einzel-Cosmetic an ein anderes Konto, unabhängig von persönlichen Freiplätzen.
Codes erstellen, kopieren und einlösen geht im Shop. Stale kostenlose Auswahlen
werden abgewiesen statt nachträglich kostenpflichtig zu werden.
Shells-Pakete bleiben eine Preisvorschau ohne Echtgeldkauf.
API-Vertrag und Regeln: [Ocean](https://github.com/TurtleClient/Ocean-Rest/blob/master/docs/discounts.md).
Die [Oberflächen-Vorschau](docs/screenshots/team-discounts.png) verwendet ein synthetisches Konto.

## Anmeldung, Start und Updates

Der Launcher liefert seinen Microsoft-Anmeldehelfer mit; ein separat installierter
Horizon Launcher ist nicht erforderlich. Die genaue Version und die Prüfsummen
stehen in `src-tauri/account-provider.json`. Die Microsoft-Zustimmungsseite kann
Horizon als Anbieter dieses mitgelieferten Helfers anzeigen. Die eigene direkte
Microsoft-Anmeldung ist unter [docs/microsoft-login.md](docs/microsoft-login.md) erklärt.

Build und Signierung laufen auf Forgejo. Die signierten Dateien werden dort und
als Kompatibilitätskopie in den GitHub Releases dieses Repositories veröffentlicht.
Die [Release-Anleitung](docs/forgejo-releases.md) beschreibt Runner und Schlüssel.
Vor dem Spielstart wird der signierte native Client-Kanal geprüft. Spiel-Build und
VPS-Veröffentlichung gehören ausschließlich zum Client-Repository:
[docs/native-client-updates.md](docs/native-client-updates.md).
Der Bootstrap und die Installer-Veröffentlichung bleiben hier.
