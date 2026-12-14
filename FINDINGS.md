# Check the cache before choosing a review policy

The frozen review heuristic did not improve on its simple controls. At the primary budget of 800 cases, evidence-gap, support-only, disagreement-only and neutral hash ordering each selected 800 CAD normalized-answer misses. With 3,992 such misses in the complete cache, this endpoint barely distinguishes the queues. It does not demonstrate a useful review improvement.

This is a retrospective analysis of 3,999 paired, released llama-7b outputs at one pinned repository revision. No model ran. It does not reproduce the paper’s 13B/30B LLaMA table, full experimental pipeline, author-identical exact match, or semantic factuality. These cache observations do not refute the paper’s reported gains.

## The complete string endpoints

The primary normalization applies Unicode NFKC and case folding, splits on non-alphanumeric characters and removes standalone a/an/the. The entire predicted token sequence must equal the entire supplied gold-string sequence. Empty answers never match. First-nonempty-line normalization and stripped raw equality were fixed sensitivities, not selected after seeing scores.

| Endpoint | Ordinary cached output | CAD cached output |
|---|---:|---:|
| Full normalized answer matches | 4 / 3,999 | 7 / 3,999 |
| Stripped full-string matches | 2 / 3,999 | 2 / 3,999 |
| Normalized first nonempty line matches | 17 / 3,999 | 14 / 3,999 |
| Complete normalized output literally mentioned in the passage | 789 / 3,999 | 720 / 3,999 |

Under the primary metric, CAD fixes six ordinary misses and loses three ordinary matches. One pair matches in both arms; 3,989 miss in both. The first-line sensitivity reverses the already small match-count difference. No general model accuracy gain or factuality inference follows.

Each ranking is a complete permutation of all 3,999 IDs. All four queues capture 800 of the 3,992 CAD misses at budget 800. Uniform random selection has exact expectation `3193600/3999`, approximately 798.60 captured misses. That is a descriptive mathematical reference, not a realized trial, statistically significant advantage or count of corrected answers. Every fixed checkpoint and control remains in `results/curves.json`.

There are 3,981 exact raw-passage clusters, largest two. This is a nonrandom released census. No population confidence interval or independence claim is made.

## Selective diagnostics need their denominators

| Policy | Accepted | Matches | Misses | Abstained |
|---|---:|---:|---:|---:|
| CAD all | 3,999 | 7 | 3,992 | 0 |
| Ordinary all | 3,999 | 4 | 3,995 | 0 |
| Agreement only | 132 | 1 | 131 | 3,867 |
| CAD literally mentioned | 720 | 7 | 713 | 3,279 |
| Agreement or exclusive mention choice | 1,199 | 10 | 1,189 | 2,800 |
| All abstain | 0 | 0 | 0 | 3,999 |

Literal mention is not entailment. Two answers agreeing does not establish that either answers the question correctly. These policies have different coverage and sometimes choose ordinary output, so their rates cannot be presented as a same-coverage model improvement. All-abstain provides no answers. No person corrected any answer in this study.

## Post-result compatibility observations

These observations followed the frozen primary analysis and are separately recorded in `qa/POST_RESULT_OBSERVATIONS.md`. The first five cached strings inspected included article continuations. No parser was changed, case excluded, or decoding rerun to obtain a stronger result. Raw strings are not redistributed.

The source field `original_answer` canonically equals `gold_answers` in all 3,999 records. Its retained field-derived copy bits cannot measure copying an independently supplied pre-swap answer or a model prior. The original records remain unchanged with this interpretation warning.

Pinned files establish which bytes and IDs were analyzed. They do not independently attest the original inference environment, exact checkpoint revision, or semantic suitability of the cache. The input records name a 7B model; the selected main paper table reports 13B/30B LLaMA. No original author run receipt was acquired here. These observations must not be described as a paper or model failure.

## The application

The desk puts a compatibility checkpoint before the review ranking. A reader can compare all budget curves and simple controls, inspect every saved factual record, open its pinned source, and test a passage/answer pair locally. Authored examples show mentions inside a contradiction, agreement on the same mistake, and non-answer continuations.

The tool computes surface signals and preserves a person’s review decision and notes. It does not call a model, assess truth, repair the cache, estimate human benefit or transmit entered text. This is an inspection workflow attached to a null retrospective result, not a new decoding algorithm.

A future study would need an attested generation run, answer extraction fixed before evaluation, documented gold aliases, another dataset and actual reviewer corrections. Those experiments have not been performed.

## Validation

Protocol `43ad8aa` preceded implementation and scoring. Runner and independent checker `3e510d0` preceded first outcomes, preserved at `7549900`. All 3,999 feature/correctness records, four complete rankings, 28 curve endpoints and six selective policies were independently reconstructed without importing runner helpers. The checker uses a separate Unicode-regex normalizer and delimited-string mention oracle.

All four input/output hashes match both raw HTTP and Git blob API acquisition paths. A fresh empty-directory analysis and independent check reproduced all five scientific bodies plus the manifest byte-for-byte on the recorded local runtime. Execution and timing metadata are excluded. The shipped browser calculations and complete factual projection were also checked against every source pair.

No author code is executed or redistributed. Public files contain our code, factual features and bits, IDs, aggregates, protocol and hashes; full articles, questions, prediction strings and gold strings are not bundled. Reproduction fetches pinned public bytes temporarily. No model, GPU, paid service, Gmail or outreach action was used for this project.
