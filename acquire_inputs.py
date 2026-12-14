"""Fetch four pinned public data blobs for private/read-only reproduction."""
import base64
import concurrent.futures
import hashlib
import json
from pathlib import Path
import urllib.request

ROOT = Path(__file__).resolve().parent


def acquire(directory):
    directory.mkdir(parents=True, exist_ok=True)
    spec = json.loads((ROOT / 'SOURCE_ACQUISITION.json').read_text())
    def get(item):
        name, details = item
        target = directory / name
        if target.exists():
            assert hashlib.sha256(target.read_bytes()).hexdigest() == details['sha256'], name
            return
        request = urllib.request.Request(details['url'], headers={'User-Agent': 'context-evidence-research', 'Accept': 'application/vnd.github+json'})
        with urllib.request.urlopen(request, timeout=90) as response:
            record = json.load(response)
        body = base64.b64decode(record['content'])
        assert len(body) == details['bytes']
        assert hashlib.sha1(b'blob ' + str(len(body)).encode() + b'\0' + body).hexdigest() == details['git_blob']
        assert hashlib.sha256(body).hexdigest() == details['sha256']
        target.write_bytes(body)
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(get, spec['files'].items()))
    return directory


if __name__ == '__main__':
    acquire(ROOT / 'input-cache')
    print('Verified four pinned private data blobs; no model inference or source redistribution.')
