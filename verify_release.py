"""Verify original evidence, a fresh cached analysis and the complete application."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys

from acquire_inputs import acquire

ROOT = Path(__file__).resolve().parent


def main():
    for manifest in ('SCIENTIFIC_SEAL.json', 'WEBSITE_RELEASE.json'):
        for name, digest in json.loads((ROOT / manifest).read_text()).items():
            assert hashlib.sha256((ROOT / name).read_bytes()).hexdigest() == digest, (manifest, name)
    for name, item in json.loads((ROOT / 'SOURCE_EXECUTION.json').read_text())['executed_sources'].items():
        assert hashlib.sha256((ROOT / item['path']).read_bytes()).hexdigest() == item['sha256'], name
    source = acquire(ROOT / 'input-cache')
    for command in ([sys.executable, 'check_results.py', '--source-dir', str(source)],
                    [sys.executable, 'reproduce.py', '--source-dir', str(source)],
                    [sys.executable, 'build_site_data.py', '--check', '--source-dir', str(source)],
                    ['node', 'check_browser_math.mjs', str(source)]):
        subprocess.run(command, cwd=ROOT, check=True)
    assert {str(p.relative_to(ROOT)) for p in (ROOT / 'site').rglob('*') if p.is_file()} == set(json.loads((ROOT / 'WEBSITE_RELEASE.json').read_text()))
    print('PASS: scientific/application seals, original provenance, all3999independent records, fresh exact analysis and shipped browser calculations.')


if __name__ == '__main__':
    main()
