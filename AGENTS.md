# Turtle Launcher

- Vor Änderungen README.md und CONTRIBUTING.md lesen.
- Dieses Repository enthält nur Tauri-/React-Launcher, Installer, Assets und zugehörige Werkzeuge. Spielcode liegt in TurtleClient-Mod, Servercode ausschließlich in Ocean-Rest, Website-Oberfläche in turtleclient-website.
- services/friends ist nach Ocean-Rest/services/friends verschoben. Backend-Änderungen dort prüfen, committen und pushen; keine Kopie hier anlegen.
- Launcher-/Client-Updates bleiben signiert. Bestehende Schlüssel und Nutzerkonfiguration nicht ersetzen. Ein Source-Push ist kein VPS-Deployment.
- Tests und gestartete Launcher/Spiele erhalten frische Datenverzeichnisse; automatische Updates und Audio für diese Testläufe abschalten. Keine echten Konten, Welten oder Einstellungen verändern.
- Aktuelle parallele Pushes vor Änderungen und vor einem Merge fetchen und abgleichen. Temporäre codex/<thema>-Branches nach Prüfung in main zusammenführen.
- Agent-Commits mit Co-Authored-By: Codex <noreply@openai.com> kennzeichnen. GPL-3.0-only und mitgelieferte Komponenten-Lizenzen erhalten.
