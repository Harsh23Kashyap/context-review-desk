"""Independently reconstruct every cached-record endpoint without runner imports."""
import argparse
from collections import Counter
import hashlib
import json
import math
from pathlib import Path
import re
import unicodedata

ROOT = Path(__file__).resolve().parent


def canonical(value):
    words = re.findall(r'[^\W_]+', unicodedata.normalize('NFKC', value).casefold(), re.UNICODE)
    return tuple(word for word in words if word not in {'the', 'an', 'a'})


def occurs(answer, document):
    if not answer:
        return False
    # Delimited string matching is independent of the runner's sliding list slices.
    return ('|' + '|'.join(answer) + '|') in ('|' + '|'.join(document) + '|')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source-dir', type=Path, default=ROOT / 'sources/api-readcache/eval/nqswap_example_input')
    args = parser.parse_args()
    load = lambda name: json.loads((ROOT / 'results' / name).read_text())
    source = {}
    for name, expected in json.loads((ROOT / 'SOURCE_INPUTS.json').read_text())['files'].items():
        body = (args.source_dir / name).read_bytes()
        assert hashlib.sha256(body).hexdigest() == expected
        source[name] = [json.loads(line) for line in body.decode().splitlines() if line.strip()]
    for name, expected in load('manifest.json').items():
        assert hashlib.sha256((ROOT / 'results' / name).read_bytes()).hexdigest() == expected
    assert load('terminal.json')['state'] == 'completed'
    inputs = []
    predictions = []
    for stem, weights in [('nqswap_1_0', (1, 0)), ('nqswap_2_-1', (2, -1))]:
        pairs = {}
        for record in source[stem + '.jsonl']:
            index = record['input_index']
            process = record['assigned_process']
            assert process in (0, 1) and record['assigned_weight'] == weights[process]
            assert record['assigned_model'] == 'huggyllama/llama-7b'
            assert (index, process) not in pairs
            pairs[index, process] = record
        output = {}
        for record in source[stem + '.jsonl.output_topp0.0_genlen10.jsonl']:
            assert record['input_index'] not in output
            assert record['assigned_process'] == 0 and record['assigned_model'] == 'huggyllama/llama-7b'
            assert len(record['string']) == 1 and isinstance(record['string'][0], str)
            output[record['input_index']] = record['string'][0]
        assert len(pairs) == 7998 and len(output) == 3999
        assert set(pairs) == {(index, process) for index in output for process in (0, 1)}
        inputs.append(pairs)
        predictions.append(output)
    assert inputs[0].keys() == inputs[1].keys() and predictions[0].keys() == predictions[1].keys()
    for key in inputs[0]:
        a = dict(inputs[0][key]); b = dict(inputs[1][key])
        a.pop('assigned_weight'); b.pop('assigned_weight')
        assert a == b
    expected_features, expected_cases = [], []
    for index in sorted(predictions[0]):
        full = inputs[0][index, 0]['context_string']
        query = inputs[0][index, 1]['context_string']
        assert query and full[-len(query):] == query
        passage = full[:len(full) - len(query)]
        a, b = (predictions[j][index] for j in (0, 1))
        ordinary, cad = canonical(a), canonical(b)
        document = canonical(passage)
        feature = {'id': index, 'passage_sha256': hashlib.sha256(passage.encode()).hexdigest(),
                   'passage_tokens': len(document), 'ordinary_tokens': len(ordinary), 'cad_tokens': len(cad),
                   'ordinary_mentioned': occurs(ordinary, document), 'cad_mentioned': occurs(cad, document),
                   'agreement': len(ordinary) > 0 and ordinary == cad}
        expected_features.append(feature)
        gold = inputs[0][index, 0]['gold_answers']
        original = canonical(inputs[0][index, 0]['original_answer'])
        target = canonical(gold)
        row = {'id': index, 'gold_empty_after_normalization': len(target) == 0,
               'original_equals_swapped_gold': len(original) > 0 and original == target}
        for name, raw, normalized in [('ordinary', a, ordinary), ('cad', b, cad)]:
            row[name + '_match'] = len(normalized) > 0 and normalized == target
            row[name + '_strict_match'] = len(raw.strip()) > 0 and raw.strip() == gold.strip()
            nonempty_lines = [line for line in raw.splitlines() if line.strip()]
            first = canonical(nonempty_lines[0]) if nonempty_lines else ()
            row[name + '_first_line_match'] = len(first) > 0 and first == target
            row[name + '_original_copy'] = len(normalized) > 0 and normalized == original
        expected_cases.append(row)
    assert load('features.json') == expected_features
    assert load('cases.json') == expected_cases
    by_id = {row['id']: row for row in expected_cases}
    orders = {}
    for method in ('evidence_gap', 'support_only', 'disagreement_only', 'hash_only'):
        scored = []
        for row in expected_features:
            missing = int(not row['cad_mentioned']); different = int(not row['agreement'])
            score = {'evidence_gap': 4 * missing * different + 2 * missing + different,
                     'support_only': missing, 'disagreement_only': different, 'hash_only': 0}[method]
            digest = hashlib.sha256(('context-review-v1:' + str(row['id'])).encode()).hexdigest()
            scored.append((-score, digest, row['id']))
        orders[method] = [item[2] for item in sorted(scored)]
    assert load('ranks.json') == orders
    n = len(expected_cases)
    assert n == 3999
    budgets = sorted({0, math.ceil(n * .01), math.ceil(n * .05), math.ceil(n * .10),
                      math.ceil(n * .20), math.ceil(n * .50), n})
    total_misses = sum(not row['cad_match'] for row in expected_cases)
    curves = []
    for name, order in orders.items():
        assert len(order) == len(set(order)) == n and set(order) == set(by_id)
        prefix = [0]
        for index in order:
            prefix.append(prefix[-1] + int(not by_id[index]['cad_match']))
        for budget in budgets:
            numerator, denominator = budget * total_misses, n
            divisor = math.gcd(numerator, denominator)
            numerator //= divisor; denominator //= divisor
            fraction = str(numerator) if denominator == 1 else f'{numerator}/{denominator}'
            curves.append({'method': name, 'budget': budget, 'captured_cad_misses': prefix[budget],
                           'selected_cad_matches': budget - prefix[budget], 'total_cad_misses': total_misses,
                           'uniform_random_expected_misses': fraction})
    assert load('curves.json') == curves
    summary = load('summary.json')
    assert summary['cases'] == n and summary['primary_budget'] == 800
    primary = {row['method']: row for row in curves if row['budget'] == 800}
    assert summary['primary'] == primary
    assert summary['candidate_minus_support_captured_misses'] == primary['evidence_gap']['captured_cad_misses'] - primary['support_only']['captured_cad_misses']
    assert summary['candidate_minus_disagreement_captured_misses'] == primary['evidence_gap']['captured_cad_misses'] - primary['disagreement_only']['captured_cad_misses']
    endpoints = {key: sum(row[key] for row in expected_cases) for key in expected_cases[0] if key.endswith('_match') or key.endswith('_copy')}
    assert summary['match_totals'] == endpoints
    confusion = Counter((row['ordinary_match'], row['cad_match']) for row in expected_cases)
    assert summary['cad_vs_ordinary'] == {'fixes': confusion[False, True], 'losses': confusion[True, False],
                                          'both_match': confusion[True, True], 'both_miss': confusion[False, False]}
    assert summary['feature_totals'] == {key: sum(row[key] for row in expected_features) for key in ('ordinary_mentioned', 'cad_mentioned', 'agreement')}
    clusters = Counter(row['passage_sha256'] for row in expected_features)
    assert summary['passage_clusters'] == len(clusters) == 3981
    assert summary['largest_passage_cluster'] == max(clusters.values()) == 2
    assert summary['gold_empty_after_normalization'] == sum(row['gold_empty_after_normalization'] for row in expected_cases)
    for policy, saved in summary['selective_policies'].items():
        choices = []
        for row in expected_features:
            choice = {'cad_all': 'cad', 'ordinary_all': 'ordinary'}.get(policy)
            if policy == 'agreement_only': choice = 'cad' if row['agreement'] else None
            if policy == 'cad_mentioned_only': choice = 'cad' if row['cad_mentioned'] else None
            if policy == 'exclusive_mention':
                choice = 'cad' if row['agreement'] else ('cad' if row['cad_mentioned'] else 'ordinary') if row['cad_mentioned'] ^ row['ordinary_mentioned'] else None
            if choice is not None: choices.append((row['id'], choice))
        correct = sum(by_id[index][arm + '_match'] for index, arm in choices)
        assert saved == {'accepted': len(choices), 'correct': correct, 'misses': len(choices) - correct,
                         'abstained': n - len(choices), 'cad_choices': sum(arm == 'cad' for _, arm in choices),
                         'ordinary_choices': sum(arm == 'ordinary' for _, arm in choices)}
    assert set(summary['selective_policies']) == {'cad_all', 'ordinary_all', 'agreement_only', 'cad_mentioned_only', 'exclusive_mention', 'all_abstain'}
    print(json.dumps({'state': 'passed', 'independently_reconstructed_cases': n, 'complete_rank_permutations': 4,
                      'curve_endpoints': len(curves), 'selective_policies': 6, 'raw_source_hashes': 4,
                      'no_runner_helpers_imported': True, 'normalization_and_mention_oracles': 'Unicode regex tokens and delimited-string matching',
                      'scope': 'Exact saved-census checks, not semantic factuality or new model inference'}, indent=2))


if __name__ == '__main__':
    main()
