# SPDX-License-Identifier: MIT
# Moved from TurtleClient/TurtleClient-Mod; see licenses/turtle-deployment-MIT.txt.
"""Publish a verified official bootstrap behind the existing website access gate.

Usage: install.py source.exe expected_sha256 expected_size launcher_version
The release signature must be verified before staging this official release file.
"""
import fcntl
import hashlib
import json
import os
import re
import shutil
import sys
import time
from pathlib import Path

source = Path(sys.argv[1]).resolve(strict=True)
expected, size, version = sys.argv[2:5]
assert re.fullmatch(r"[a-f0-9]{64}", expected)
assert re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version)
assert 0 < int(size) <= 256 * 1024 * 1024
assert source.is_file() and source.stat().st_size == int(size)
assert hashlib.sha256(source.read_bytes()).hexdigest() == expected
assert source.open("rb").read(2) == b"MZ"
root = Path("/var/lib/turtleclient/website-downloads")
root.mkdir(parents=True, exist_ok=True)
root.chmod(0o755)
lock = (root / ".publish.lock").open("w")
fcntl.flock(lock, fcntl.LOCK_EX)
target = root / "turtle-launcher-setup.exe"
pending = root / "turtle-launcher-setup.exe.pending"
checksum = root / "turtle-launcher-setup.exe.sha256"
if target.exists():
    backup = Path("/var/backups/turtleclient") / ("launcher-" + time.strftime("%Y%m%dT%H%M%SZ", time.gmtime()))
    backup.mkdir(mode=0o700)
    shutil.copy2(target, backup / target.name)
    if checksum.exists():
        shutil.copy2(checksum, backup / checksum.name)
shutil.copyfile(source, pending)
pending.chmod(0o644)
os.replace(pending, target)
pending_checksum = root / "turtle-launcher-setup.exe.sha256.pending"
pending_checksum.write_text(expected + "  turtle-launcher-setup.exe\n")
pending_checksum.chmod(0o644)
os.replace(pending_checksum, checksum)
print(json.dumps({"launcher_version": version, "kind": "native-bootstrap", "size": int(size), "sha256": expected}))
