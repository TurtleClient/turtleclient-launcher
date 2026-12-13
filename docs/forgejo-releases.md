# Launcher releases on Forgejo

GitHub remains the primary push destination. Forgejo pulls its branches and
tags every 15 minutes. GitHub Actions are disabled. One manual workflow under
`.forgejo/workflows/launcher-release.yml` builds the Windows launcher, tests the
updater and runtime settings, signs the bootstrap and installer, and publishes
the release.

Create the increasing `vVERSION` tag on GitHub, let Forgejo synchronize it and
start the workflow with the same version on that source commit. A matching
source tag is required because a pull mirror removes tags absent from GitHub.

The same signed files are also uploaded to the existing GitHub Releases
endpoint. Installed launchers and bootstrap versions validate that download
origin. This compatibility copy uses one Forgejo build and preserves the
existing signing identity. No GitHub build runs are needed.

Register a trusted Windows runner labeled `windows-latest`, with Python, Git,
MSVC Build Tools and the Tauri Windows prerequisites. The workflow installs its
Rust and Bun toolchain. Configure the existing `TAURI_SIGNING_PRIVATE_KEY` in
the Forgejo repository. `GITHUB_RELEASE_TOKEN` provides access to the
compatibility release in `TurtleClient/turtleclient-launcher`.

Forgejo stores uploaded files in a draft before publication. Source versions
must exceed the published launcher version and fit Windows version fields.
The native client package and its signed VPS channel remain in the client
repository.
