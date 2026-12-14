"""Frozen, source-bound review of released predictions; no model execution."""
import argparse
from collections import Counter
from fractions import Fraction
import hashlib
import json
from pathlib import Path
import platform
import subprocess
import sys
import time
import traceback
import unicodedata

ROOT = Path(__file__).resolve().parent
STEMS = ('nqswap_1_0', 'nqswap_2_-1')


def tokens(text):
    text = unicodedata.normalize('NFKC', text).casefold()
    text = ''.join(c if c.isalnum() else ' ' for c in text)
    return [x for x in text.split() if x not in ('a', 'an', 'the')]


def mentioned(answer, passage):
    return bool(answer) and any(passage[i:i + len(answer)] == answer
                               for i in range(len(passage) - len(answer) + 1))


def first_line(text):
    return next((line.strip() for line in text.splitlines() if line.strip()), '')


def read_source(directory):
    spec = json.loads((ROOT / 'SOURCE_INPUTS.json').read_text())
    parsed = {}
    for name, digest in spec['files'].items():
        body = (directory / name).read_bytes()
        assert hashlib.sha256(body).hexdigest() == digest, name
        parsed[name] = [json.loads(line) for line in body.decode().splitlines() if line.strip()]
    inputs, outputs = [], []
    for stem in STEMS:
        by_id = {}
        for row in parsed[stem + '.jsonl']:
            pair = by_id.setdefault(row['input_index'], {})
            assert row['assigned_process'] not in pair
            pair[row['assigned_process']] = row
        prediction = {}
        for row in parsed[stem + '.jsonl.output_topp0.0_genlen10.jsonl']:
            i = row['input_index']
            assert i not in prediction and row['assigned_process'] == 0
            assert row['assigned_model'] == 'huggyllama/llama-7b'
            assert len(row['string']) == 1 and isinstance(row['string'][0], str)
            prediction[i] = row['string'][0]
        assert len(by_id) == len(prediction) == 3999 and by_id.keys() == prediction.keys()
        assert all(set(pair) == {0, 1} for pair in by_id.values())
        inputs.append(by_id)
        outputs.append(prediction)
    assert inputs[0].keys() == inputs[1].keys()
    for i in inputs[0]:
        for process in (0, 1):
            a, b = inputs[0][i][process], inputs[1][i][process]
            assert {k: v for k, v in a.items() if k != 'assigned_weight'} == {k: v for k, v in b.items() if k != 'assigned_weight'}
            assert a['assigned_weight'] == (1, 0)[process]
            assert b['assigned_weight'] == (2, -1)[process]
            assert a['assigned_model'] == 'huggyllama/llama-7b'
    return inputs[0], outputs


def tie(i):
    return hashlib.sha256(f'context-review-v1:{i}'.encode()).hexdigest()


def ranking_key(row, method):
    missing, disagree = not row['cad_mentioned'], not row['agreement']
    if method == 'evidence_gap':
        return (not (missing and disagree), not missing, not disagree, tie(row['id']))
    if method == 'support_only':
        return (not missing, tie(row['id']))
    if method == 'disagreement_only':
        return (not disagree, tie(row['id']))
    return (tie(row['id']),)


def write(directory, name, value):
    (directory / name).write_text(json.dumps(value, sort_keys=True, separators=(',', ':'), allow_nan=False) + '\n')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source-dir', type=Path, default=ROOT / 'sources/api-readcache/eval/nqswap_example_input')
    args = parser.parse_args()
    out = ROOT / 'results'
    out.mkdir(exist_ok=False)
    started = time.monotonic()
    try:
        inputs, outputs = read_source(args.source_dir)
        features = []
        # This stage never accesses gold_answers or original_answer.
        for i in sorted(inputs):
            full = inputs[i][0]['context_string']
            query = inputs[i][1]['context_string']
            assert query and full.endswith(query)
            passage = full[:-len(query)]
            p, regular, cad = tokens(passage), tokens(outputs[0][i]), tokens(outputs[1][i])
            features.append({'id': i, 'passage_sha256': hashlib.sha256(passage.encode()).hexdigest(),
                             'passage_tokens': len(p), 'ordinary_tokens': len(regular), 'cad_tokens': len(cad),
                             'ordinary_mentioned': mentioned(regular, p), 'cad_mentioned': mentioned(cad, p),
                             'agreement': bool(regular) and regular == cad})
        ranks = {method: [x['id'] for x in sorted(features, key=lambda r: ranking_key(r, method))]
                 for method in ('evidence_gap', 'support_only', 'disagreement_only', 'hash_only')}
        write(out, 'features.json', features)
        write(out, 'ranks.json', ranks)
        # Only now compute gold-derived endpoints, after the complete frozen queues exist.
        cases = []
        for feature in features:
            i = feature['id']
            gold, original = inputs[i][0]['gold_answers'], inputs[i][0]['original_answer']
            gold_tokens, original_tokens = tokens(gold), tokens(original)
            row = {'id': i, 'gold_empty_after_normalization': not gold_tokens,
                   'original_equals_swapped_gold': bool(original_tokens) and original_tokens == gold_tokens}
            for arm, text in zip(('ordinary', 'cad'), (outputs[0][i], outputs[1][i])):
                answer = tokens(text)
                row[arm + '_match'] = bool(answer) and answer == gold_tokens
                row[arm + '_strict_match'] = bool(text.strip()) and text.strip() == gold.strip()
                line = tokens(first_line(text))
                row[arm + '_first_line_match'] = bool(line) and line == gold_tokens
                row[arm + '_original_copy'] = bool(answer) and answer == original_tokens
            cases.append(row)
        by_id = {x['id']: x for x in cases}
        n = len(cases)
        budgets = sorted({0, (n + 99) // 100, (n + 19) // 20, (n + 9) // 10,
                          (n + 4) // 5, (n + 1) // 2, n})
        misses = sum(not x['cad_match'] for x in cases)
        curves = []
        for method, order in ranks.items():
            assert sorted(order) == sorted(by_id)
            for budget in budgets:
                captured = sum(not by_id[i]['cad_match'] for i in order[:budget])
                expectation = Fraction(budget * misses, n)
                curves.append({'method': method, 'budget': budget, 'captured_cad_misses': captured,
                               'selected_cad_matches': budget - captured, 'total_cad_misses': misses,
                               'uniform_random_expected_misses': str(expectation)})
        policies = {}
        for policy in ('cad_all', 'ordinary_all', 'agreement_only', 'cad_mentioned_only', 'exclusive_mention', 'all_abstain'):
            selected, correct, cad_choices, ordinary_choices = 0, 0, 0, 0
            for feature in features:
                row = by_id[feature['id']]
                choice = None
                if policy == 'cad_all': choice = 'cad'
                elif policy == 'ordinary_all': choice = 'ordinary'
                elif policy == 'agreement_only' and feature['agreement']: choice = 'cad'
                elif policy == 'cad_mentioned_only' and feature['cad_mentioned']: choice = 'cad'
                elif policy == 'exclusive_mention':
                    if feature['agreement']: choice = 'cad'
                    elif feature['cad_mentioned'] != feature['ordinary_mentioned']:
                        choice = 'cad' if feature['cad_mentioned'] else 'ordinary'
                if choice:
                    selected += 1
                    correct += row[choice + '_match']
                    cad_choices += choice == 'cad'
                    ordinary_choices += choice == 'ordinary'
            policies[policy] = {'accepted': selected, 'correct': correct, 'misses': selected - correct,
                                'abstained': n - selected, 'cad_choices': cad_choices,
                                'ordinary_choices': ordinary_choices}
        primary = {row['method']: row for row in curves if row['budget'] == 800}
        summary = {'cases': n, 'primary_budget': 800, 'primary': primary,
                   'candidate_minus_support_captured_misses': primary['evidence_gap']['captured_cad_misses'] - primary['support_only']['captured_cad_misses'],
                   'candidate_minus_disagreement_captured_misses': primary['evidence_gap']['captured_cad_misses'] - primary['disagreement_only']['captured_cad_misses'],
                   'match_totals': {key: sum(row[key] for row in cases) for key in cases[0] if key.endswith('_match') or key.endswith('_copy')},
                   'cad_vs_ordinary': {'fixes': sum(x['cad_match'] and not x['ordinary_match'] for x in cases),
                                       'losses': sum(x['ordinary_match'] and not x['cad_match'] for x in cases),
                                       'both_match': sum(x['ordinary_match'] and x['cad_match'] for x in cases),
                                       'both_miss': sum(not x['ordinary_match'] and not x['cad_match'] for x in cases)},
                   'feature_totals': {key: sum(x[key] for x in features) for key in ('ordinary_mentioned', 'cad_mentioned', 'agreement')},
                   'passage_clusters': len({x['passage_sha256'] for x in features}),
                   'largest_passage_cluster': max(Counter(x['passage_sha256'] for x in features).values()),
                   'gold_empty_after_normalization': sum(x['gold_empty_after_normalization'] for x in cases),
                   'selective_policies': policies,
                   'scope': 'Retrospective cached predictions; normalized-answer misses, not semantic truth or observed human corrections; no fresh model inference or population claim'}
        for name, value in [('cases.json', cases), ('curves.json', curves), ('summary.json', summary)]:
            write(out, name, value)
        names = ('features.json', 'ranks.json', 'cases.json', 'curves.json', 'summary.json')
        write(out, 'manifest.json', {name: hashlib.sha256((out / name).read_bytes()).hexdigest() for name in names})
        source_names = ('study.py', 'check_results.py', 'PROTOCOL.md', 'SOURCE_INPUTS.json')
        write(out, 'execution.json', {'commit': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip(),
                                     'source_sha256': {name: hashlib.sha256((ROOT / name).read_bytes()).hexdigest() for name in source_names},
                                     'python': sys.version, 'platform': platform.platform(), 'no_model_inference': True})
        write(out, 'terminal.json', {'state': 'completed', 'elapsed_seconds': time.monotonic() - started})
        print('Frozen cached census complete; independent validation still required.')
    except BaseException:
        (out / 'FIRST_FAILURE.txt').write_text(traceback.format_exc())
        raise


if __name__ == '__main__':
    main()
