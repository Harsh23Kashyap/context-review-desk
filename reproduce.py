"""Freshly recompute and independently validate all cached scientific bodies."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source-dir', type=Path, default=ROOT / 'sources/api-readcache/eval/nqswap_example_input')
    args = parser.parse_args()
    sources = ('study.py', 'check_results.py', 'PROTOCOL.md', 'SOURCE_INPUTS.json')
    with tempfile.TemporaryDirectory(prefix='context-evidence-fresh-') as directory:
        target = Path(directory)
        for name in sources:
            shutil.copyfile(ROOT / name, target / name)
        for command in (['git', 'init', '-q'], ['git', 'add', '.'],
                        ['git', '-c', 'user.name=Reproduction', '-c', 'user.email=reproduction@example.invalid',
                         'commit', '-qm', 'Attest copied frozen inputs']):
            subprocess.run(command, cwd=target, check=True, stdout=subprocess.DEVNULL)
        source = str(args.source_dir.resolve())
        subprocess.run([sys.executable, 'study.py', '--source-dir', source], cwd=target, check=True, stdout=subprocess.DEVNULL)
        check = json.loads(subprocess.check_output([sys.executable, 'check_results.py', '--source-dir', source], cwd=target, text=True))
        assert check['state'] == 'passed'
        names = list(json.loads((ROOT / 'results/manifest.json').read_text())) + ['manifest.json']
        files = []
        for name in names:
            original = (ROOT / 'results' / name).read_bytes()
            fresh = (target / 'results' / name).read_bytes()
            assert original == fresh, name
            files.append({'file': name, 'byte_identical': True, 'sha256': hashlib.sha256(original).hexdigest()})
        print(json.dumps({'state': 'passed', 'fresh_independent_checker_passed': True, 'files': files,
                          'scope': 'Fresh cached-data analysis, not fresh model predictions; execution/timing excluded'}, indent=2))


if __name__ == '__main__':
    main()
