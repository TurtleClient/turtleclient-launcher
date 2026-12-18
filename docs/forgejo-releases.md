# Launcher releases on Forgejo

GitHub remains the primary push destination. Forgejo pulls its branches and
tags every 15 minutes. GitHub Actions are disabled. One manual workflow under
`.forgejo/workflows/launcher-release.yml` builds the Windows launcher, tests the
updater and runtime settings, and signs the bootstrap and installer. Its default
is a build check without publication. The check uses the version in the checked
out source and retains the signed installers as workflow artifacts for seven
days.

Create the increasing `vVERSION` tag on GitHub, let Forgejo synchronize it and
start the workflow with the same version on that source commit and disable
`dry_run`. A matching
source tag is required because a pull mirror removes tags absent from GitHub.

The same signed files are also uploaded to the existing GitHub Releases
endpoint. Installed launchers and bootstrap versions validate that download
origin. This compatibility copy uses one Forgejo build and preserves the
existing signing identity. No GitHub build runs are needed.

The trusted Windows runner `Turtle-Windows-B` is labeled `windows-latest`.
It loads `B:/Turtle-Runners/Initialize-TurtleRunner.ps1` for portable MSVC,
Windows SDK, Rust, Bun and PowerShell, with caches and temporary data on B.
Existing Python, Git and the Tauri Windows prerequisites are required. The
computer must be running to execute jobs. The existing
`TAURI_SIGNING_PRIVATE_KEY` has been securely transferred to Forgejo.
`UPDATER_COMPAT_TOKEN` provides access to the compatibility release in
`TurtleClient/turtleclient-launcher` and is exposed to the helper as
`GITHUB_RELEASE_TOKEN` only during publication.

Forgejo stores uploaded files in a draft before publication. Source versions
must exceed the published launcher version and fit Windows version fields.
The native client package and its signed VPS channel remain in the client
repository.
