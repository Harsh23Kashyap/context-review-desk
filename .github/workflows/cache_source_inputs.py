"""Prepare the original read-only input cache from the pinned raw files."""

import hashlib
import json
from pathlib import Path
from urllib.parse import quote, urlparse
from urllib.request import urlopen

root = Path(__file__).resolve().parents[2]
pins = json.loads((root / "SOURCE_INPUTS.json").read_text())
acquisition = json.loads((root / "SOURCE_ACQUISITION.json").read_text())["files"]
repository = urlparse(pins["repository"])
base = f"https://raw.githubusercontent.com{repository.path}/{pins['pin']}/eval/nqswap_example_input/"
destination = root / "input-cache"
destination.mkdir(exist_ok=True)
for name, expected in pins["files"].items():
    with urlopen(base + quote(name), timeout=45) as response:
        body = response.read()
    recorded = acquisition[name]
    assert len(body) == recorded["bytes"], name
    assert hashlib.sha256(body).hexdigest() == expected == recorded["sha256"], name
    assert hashlib.sha1(f"blob {len(body)}\0".encode() + body).hexdigest() == recorded["git_blob"], name
    (destination / name).write_bytes(body)
print(f"Verified and cached {len(acquisition)} pinned input files.")
