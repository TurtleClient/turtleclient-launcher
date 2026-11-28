# An Turtle Launcher mitarbeiten

Dieses Repository enthält ausschließlich Launcher und Installer. Spieländerungen
gehören nach `TurtleClient/TurtleClient-Mod`, Backend-Änderungen nach
`TurtleClient/Ocean-Rest`, Website-Änderungen nach `TurtleClient/turtleclient-website`.
Keine Kopien dieser Anwendungen hier aufnehmen.

## Einrichten

Bun, Rust stable und die plattformspezifischen Tauri-Werkzeuge verwenden.
Windows benötigt die C++ Build Tools und WebView2. Die vollständige übernommene
Anleitung liegt unter [docs/upstream/BUILDING.md](docs/upstream/BUILDING.md).

```sh
bun install --frozen-lockfile
pwsh -NoProfile -File scripts/prepare-account-provider.ps1
bun run tauri dev
```

## Prüfen

```sh
bun run typecheck
bun test
bun run build:web
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets --all-features -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml
```

Bei Änderungen an der Oberfläche Screenshots beifügen. Testläufe verwenden
frische Launcher-/Spieldatenverzeichnisse und deaktivieren automatische Updates.
Produktive Konten, Tokens und Welten weder überschreiben noch committen.

Auf einem temporären `codex/<thema>`-Branch arbeiten und einen PR öffnen.
Commits mit `Co-Authored-By: Codex <noreply@openai.com>` kennzeichnen, wenn ein
Agent sie schreibt. Für Backend-Änderungen den Ocean-Quellstand abgleichen und
einen separaten Ocean-PR verwenden. Dienste werden nicht mehr hier entwickelt.

Die übernommene ausführliche Stil- und Beitragsrichtlinie bleibt unter
[docs/upstream/CONTRIBUTING.md](docs/upstream/CONTRIBUTING.md) erhalten.
Aktuelle Turtle-Zuständigkeiten aus diesem Dokument haben Vorrang vor alten
Upstream-Pfaden. Lizenz- und Herkunftshinweise erhalten.
