"""Publish existing source tags and signed update files from Forgejo runners."""
import argparse
import base64
import datetime
import http.client
import json
import os
from pathlib import Path
import re
import subprocess
from urllib.error import HTTPError
from urllib.parse import quote, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

SERVER = "https://git.roguepawn.studio"


class SameHostRedirect(HTTPRedirectHandler):
    def redirect_request(self, request, response, code, message, headers, new_url):
        require(urlsplit(new_url).netloc == urlsplit(request.full_url).netloc,
                "Authenticated download redirected to another host")
        return super().redirect_request(request, response, code, message, headers, new_url)


def urlopen(request, timeout):
    return build_opener(SameHostRedirect()).open(request, timeout=timeout)


def require(condition, message):
    if not condition:
        raise ValueError(message)


def asset_name(file):
    # GitHub replaces spaces in NSIS filenames with dots. Use that spelling
    # for both uploads, the matching signature and the updater URL.
    return file.name.replace(" ", ".")


class ReleaseApi:
    def __init__(self, repository, github=False):
        require(re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repository), "Invalid repository")
        self.repository = repository
        self.github = github
        self.base = "https://api.github.com" if github else SERVER + "/api/v1"
        self.token = os.environ.get("GITHUB_RELEASE_TOKEN" if github else "FORGEJO_TOKEN", "")
        require(self.token, "Release API token is missing")
        require(not any(character.isspace() for character in self.token), "Release API token has invalid whitespace")

    def request(self, path, method="GET", data=None, optional=False):
        body = None if data is None else json.dumps(data).encode()
        headers = {"Authorization": ("Bearer " if self.github else "token ") + self.token,
                   "Accept": "application/json", "User-Agent": "Turtle-release", "Content-Type": "application/json"}
        try:
            with urlopen(Request(self.base + path, data=body, headers=headers, method=method), timeout=120) as response:
                raw = response.read()
                return json.loads(raw) if raw else None
        except HTTPError as error:
            if optional and error.code == 404:
                return None
            raise RuntimeError(f"Release API returned HTTP {error.code} for {method} {path}") from None

    def upload(self, release_id, file):
        require(file.is_file() and file.stat().st_size > 0, f"Missing or empty asset {file.name}")
        host = "uploads.github.com" if self.github else "git.roguepawn.studio"
        prefix = "/repos/" if self.github else "/api/v1/repos/"
        name = asset_name(file)
        path = f"{prefix}{self.repository}/releases/{release_id}/assets?name={quote(name, safe='')}"
        connection = http.client.HTTPSConnection(host, timeout=600)
        try:
            connection.putrequest("POST", path)
            connection.putheader("Authorization", ("Bearer " if self.github else "token ") + self.token)
            connection.putheader("Content-Type", "application/octet-stream")
            connection.putheader("Content-Length", str(file.stat().st_size))
            connection.putheader("User-Agent", "Turtle-release")
            connection.endheaders()
            with file.open("rb") as stream:
                while chunk := stream.read(1024 * 1024):
                    connection.send(chunk)
            response = connection.getresponse()
            raw = response.read()
            require(response.status == 201, f"Asset upload returned HTTP {response.status} for {file.name}")
            uploaded = json.loads(raw)
            require(uploaded.get("name") == name, f"Unexpected release asset name for {name}")
            require(uploaded["size"] == file.stat().st_size, f"Uploaded asset size differs for {file.name}")
        finally:
            connection.close()

    def tag(self, tag):
        if self.github:
            reference = self.request(f"/repos/{self.repository}/git/ref/tags/{quote(tag, safe='')}")["object"]
            while reference["type"] == "tag":
                reference = self.request(f"/repos/{self.repository}/git/tags/{reference['sha']}")["object"]
            require(reference["type"] == "commit", "Source tag does not point to a commit")
            return {"commit": {"id": reference["sha"]}}
        return self.request(f"/repos/{self.repository}/tags/{quote(tag, safe='')}")

    def publish(self, tag, title, files, notes, prerelease=False, hold=False):
        self.tag(tag)  # A pull mirror must never create a tag absent from GitHub.
        root = f"/repos/{self.repository}/releases"
        existing = self.request(root + "/tags/" + quote(tag, safe=""), optional=True)
        require(not existing or existing.get("draft"), "This release is already public and immutable")
        release = existing or self.request(root, "POST", dict(tag_name=tag, name=title, body=notes,
                                                             draft=True, prerelease=prerelease))
        names = [asset_name(file) for file in files]
        require(len(set(names)) == len(names), "Duplicate release asset names")
        existing_names = {asset["name"] for asset in release.get("assets", [])}
        for name in names:
            require(name not in existing_names, f"Draft already contains {name}, inspect it before rerunning")
        for file in files:
            self.upload(release["id"], file)
        self.request(root + f"/{release['id']}", "PATCH", dict(draft=hold, prerelease=prerelease))


def validate_tag(api, tag):
    require(tag and not tag.startswith("-"), "Select an existing GitHub source tag")
    commit = api.tag(tag)["commit"]
    tagged = commit.get("id") or commit.get("sha")
    head = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
    require(tagged == head, "The selected source tag does not match this checkout")


def update_manifest(version, installer, signature):
    require(re.fullmatch(r"\d+\.\d+\.\d+", version), "Invalid launcher version")
    require(all(int(part) <= 65535 for part in version.split(".")), "Launcher version exceeds Windows fields")
    require(installer.name.endswith(".exe") and installer.is_file(), "The signed NSIS installer is missing")
    try:
        decoded = base64.b64decode(signature, validate=True).decode()
    except (ValueError, UnicodeError):
        raise ValueError("Invalid updater signature encoding") from None
    require(decoded.startswith("untrusted comment:") and "\ntrusted comment:" in decoded, "Invalid updater signature format")
    # Existing bootstrap versions validate this exact GitHub origin. One build is
    # also uploaded there so installed launchers retain their update path.
    url = f"https://github.com/TurtleClient/turtleclient-launcher/releases/download/v{version}/{quote(asset_name(installer))}"
    return dict(version=version, notes="TurtleClient Launcher", critical=True,
                pub_date=datetime.datetime.now(datetime.timezone.utc).isoformat(),
                platforms={"windows-x86_64": dict(url=url, signature=signature)})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["check-tag", "check-head", "publish", "download", "prepare-launcher", "launcher"])
    parser.add_argument("--repository", default=os.environ.get("FORGEJO_REPOSITORY") or os.environ.get("GITHUB_REPOSITORY"))
    parser.add_argument("--tag")
    parser.add_argument("--version")
    parser.add_argument("--file", action="append", type=Path, default=[])
    parser.add_argument("--directory", type=Path, default=Path("dist"))
    parser.add_argument("--prerelease", action="store_true")
    parser.add_argument("--hold", action="store_true")
    args = parser.parse_args()
    api = ReleaseApi(args.repository)
    if args.command == "check-tag":
        validate_tag(api, args.tag)
    elif args.command == "check-head":
        branch = api.request(f"/repos/{api.repository}/branches/dev")
        head = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
        require(branch["commit"]["id"] == head, "Dev advanced after checkout")
    elif args.command == "publish":
        require(args.file, "No release assets selected")
        validate_tag(api, args.tag)
        api.publish(args.tag, args.tag, args.file, f"Source tag {args.tag}", args.prerelease, args.hold)
    elif args.command == "prepare-launcher":
        validate_tag(api, "v" + args.version)
        require(re.fullmatch(r"\d+\.\d+\.\d+", args.version), "Invalid launcher version")
        require(all(int(part) <= 65535 for part in args.version.split(".")), "Launcher version exceeds Windows fields")
        current = api.request(f"/repos/{api.repository}/releases/latest", optional=True)
        if current:
            prior = current["tag_name"].removeprefix("v")
            require(tuple(map(int, args.version.split("."))) > tuple(map(int, prior.split("."))), "Launcher version must exceed the published version")
        config_path = Path("src-tauri/tauri.conf.json")
        config = json.loads(config_path.read_text())
        config["version"] = args.version
        config_path.write_text(json.dumps(config, indent=2) + "\n")
    elif args.command == "download":
        download_token = os.environ.get("FORGEJO_DOWNLOAD_TOKEN", "")
        require(download_token and not any(character.isspace() for character in download_token),
                "Private attachment downloads require a valid RELEASE_DOWNLOAD_TOKEN secret")
        release = api.request(f"/repos/{api.repository}/releases/tags/{quote(args.tag, safe='')}")
        require(not release["draft"], "Cannot deploy an unpublished draft")
        args.directory.mkdir(parents=True, exist_ok=True)
        for asset in release["assets"]:
            name = asset["name"]
            require(Path(name).name == name and "/" not in name and "\\" not in name, "Unsafe release filename")
            uuid = asset.get("uuid", "")
            require(re.fullmatch(r"[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}", uuid), "Invalid attachment UUID")
            # Forgejo's automatic job token cannot authenticate web attachments.
            download_url = f"{SERVER}/{api.repository}/attachments/{uuid}"
            request = Request(download_url, headers={"Authorization": "token " + download_token})
            with urlopen(request, timeout=600) as response, (args.directory / name).open("wb") as output:
                while chunk := response.read(1024 * 1024):
                    output.write(chunk)
            require((args.directory / name).stat().st_size == asset["size"], "Downloaded release size differs")
    elif args.command == "launcher":
        validate_tag(api, "v" + args.version)
        installers = list(args.directory.glob("*.exe"))
        require(len(installers) == 1, "Expected one Windows NSIS installer")
        installer = installers[0]
        signature = Path(str(installer) + ".sig")
        manifest = update_manifest(args.version, installer, signature.read_text().strip())
        manifest_path = args.directory / "latest.json"
        manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")
        notes = [line.strip()[:500] for line in os.environ.get("TURTLE_RELEASE_NOTES", "").splitlines()
                 if line.strip()][:24]
        if notes:
            manifest["notes"] = "\n".join(f"- {line}" for line in notes)
            manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")
        body = manifest["notes"]
        files = [installer, signature, manifest_path] + args.file
        # Publish the compatibility copy first. Existing launchers use its URL.
        bridge = ReleaseApi("TurtleClient/turtleclient-launcher", github=True)
        bridge.publish("v" + args.version, "TurtleClient Launcher " + args.version, files, body)
        api.publish("v" + args.version, "TurtleClient Launcher " + args.version, files, body)


if __name__ == "__main__":
    main()
