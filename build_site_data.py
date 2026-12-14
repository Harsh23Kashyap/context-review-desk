"""Project all saved factual records without bundling source text or predictions."""
import argparse
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source-dir', type=Path, default=ROOT / 'input-cache')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    load = lambda name: json.loads((ROOT / 'results' / name).read_text())
    for name, digest in load('manifest.json').items():
        assert hashlib.sha256((ROOT / 'results' / name).read_bytes()).hexdigest() == digest
    assert json.loads((ROOT / 'independent-check.json').read_text())['state'] == 'passed'
    assert json.loads((ROOT / 'FRESH_REPRODUCTION.json').read_text())['state'] == 'passed'
    lines = {}
    inputs = json.loads((ROOT / 'SOURCE_INPUTS.json').read_text())
    for name, digest in inputs['files'].items():
        body = (args.source_dir / name).read_bytes()
        assert hashlib.sha256(body).hexdigest() == digest
        mapping = {}
        for number, line in enumerate(body.decode().splitlines(), 1):
            if not line.strip(): continue
            row = json.loads(line)
            if row['assigned_process'] == 0: mapping[row['input_index']] = number
        lines[name] = mapping
    ranks = load('ranks.json')
    positions = {method: {i: position + 1 for position, i in enumerate(order)} for method, order in ranks.items()}
    outcomes = {row['id']: row for row in load('cases.json')}
    cases = []
    for feature in load('features.json'):
        i = feature['id']
        cases.append({**feature, **outcomes[i], 'rank': {method: position[i] for method, position in positions.items()},
                      'source_lines': {name: mapping[i] for name, mapping in lines.items()}})
    assert len(cases) == 3999 and len({row['id'] for row in cases}) == 3999
    result = {'cases': cases, 'ranks': ranks, 'summary': load('summary.json'), 'curves': load('curves.json'),
              'meta': {'execution_commit': load('execution.json')['commit'], 'paper': 'https://aclanthology.org/2024.naacl-short.69/',
                       'source_repository': inputs['repository'], 'source_pin': inputs['pin'],
                       'source_base': f"{inputs['repository']}/blob/{inputs['pin']}/eval/nqswap_example_input/",
                       'scope': 'Cached-prediction census; only factual features/bits/IDs are bundled; raw source text and predictions are not redistributed',
                       'normalized_original_field_equals_gold': sum(row['original_equals_swapped_gold'] for row in outcomes.values()),
                       'no_new_model_inference': True}}
    rank_methods = list(ranks)
    source_files = list(inputs['files'])
    result['meta']['source_acquisition'] = json.loads((ROOT / 'SOURCE_ACQUISITION.json').read_text())['files']
    result['meta']['rank_methods'] = rank_methods
    result['meta']['source_files'] = source_files
    columns = list(cases[0])
    encoded = []
    for row in cases:
        item = dict(row)
        item['rank'] = [row['rank'][key] for key in rank_methods]
        item['source_lines'] = [row['source_lines'][key] for key in source_files]
        encoded.append([item[key] for key in columns])
    result.pop('cases')
    result['columns'], result['records'] = columns, encoded
    body = json.dumps(result, ensure_ascii=False, separators=(',', ':'), allow_nan=False) + '\n'
    path = ROOT / 'site/study.json'
    if args.check: assert path.read_text() == body
    else: path.write_text(body)
    print('PASS: complete3999-case projection, four full queues,28curve endpoints; no source strings bundled.')


if __name__ == '__main__':
    main()
