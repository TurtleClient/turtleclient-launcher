# Native Client-Updates

Der Launcher prüft vor dem Spielstart den in `native-client-release.json`
konfigurierten signierten Client-Kanal. Signatur, Paketgröße sowie Archiv- und
EXE-Prüfsumme müssen stimmen, bevor eine neue Version aktiviert wird. Die
vorhandene Ressourcen- und Spielkonfiguration bleibt vom Versionswechsel getrennt.

## Zuständigkeiten

- **TurtleClient-Mod:** Spiel bauen, Paket prüfen, native Update-Manifeste signieren
  und auf dem VPS veröffentlichen. Die offiziellen Workflows heißen
  [`turtle-release.yml`](https://github.com/TurtleClient/TurtleClient-Mod/blob/dev/.github/workflows/turtle-release.yml)
  und [`turtle-deploy.yml`](https://github.com/TurtleClient/TurtleClient-Mod/blob/dev/.github/workflows/turtle-deploy.yml).
- **Launcher:** signierte Pakete laden und prüfen, atomar aktivieren und starten.
  Bootstrap, Launcher-Selbstupdate und Installer bleiben in diesem Repository.
- **Ocean:** API-Dienste. Der Launcher-Freundesdienst liegt unter
  [`services/friends`](https://github.com/TurtleClient/Ocean-Rest/tree/master/services/friends).

Die veralteten manuellen Client-Uploader aus diesem Repository sind entfernt.
Für native Spielpakete ausschließlich die aktuelle Veröffentlichung im
Client-Repository verwenden. Die dortigen Werkzeuge prüfen den aktuellen
Quellstand und verhindern das Überschreiben eines neueren Builds.

## Launcher-Installer für die Website

`scripts/Deploy-TurtleLauncherDownload.py` veröffentlicht einen bereits gebauten
und anhand seiner SHA-256-Prüfsumme überprüften Launcher-Installer in der
geschützten Website-Downloadroute. Das Werkzeug wurde samt MIT-Lizenzhinweis aus
dem Client-Repository übernommen. Es baut und veröffentlicht keinen Spielclient.

Die bestehenden privaten Signierschlüssel bleiben in den konfigurierten
Release-Secrets. Weder eine neue Installation noch ein Repository-Umzug ersetzt
den vertrauenswürdigen öffentlichen Updater-Schlüssel.
