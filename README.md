# Context Checkpoint

A desk for checking a prediction cache before choosing a review policy. It combines a complete, source-bound analysis of 3,999 released answer pairs with a local passage/answer inspector, notes and export.

[Open the desk](https://harsh23kashyap.github.io/context-review-desk/) · [Findings](FINDINGS.md) · [Frozen protocol](PROTOCOL.md)

The registered evidence-gap ranking tied support-only and disagreement-only controls at the primary review budget of 800 cases. All four queues selected 800 normalized-answer misses. With 3,992 such misses in this cache, that endpoint barely distinguishes the queues. This is a null result, not a demonstrated review benefit.

Only 7 CAD strings and 4 ordinary strings matched the supplied gold answer under the frozen full-string normalization. Inspected cached strings included article continuations. These observations concern the pinned released 7B cache; they do not reproduce or refute the paper’s main model results. The first-line sensitivity reverses the small match-count difference. Literal mentions and answer agreement do not establish truth.

The source is Shi, Han, Lewis, Tsvetkov, Zettlemoyer and Yih, [Trusting Your Evidence: Hallucinate Less with Context-aware Decoding](https://aclanthology.org/2024.naacl-short.69/), NAACL 2024. The complete nine-page paper and three figures were read. The code/data snapshot is `xhan77/context-aware-decoding` at `1281d7fcd0e7e49d786c78d3170a3048dd9f6dc2`. This is not a comprehensive later-literature review.

## Use the application

- Compare every fixed review-budget checkpoint and all strong controls.
- Inspect all 3,999 saved factual records, their ranks and pinned source links.
- Paste your own passage and two answers. Compute surface flags locally, record a decision, save on that browser or download the complete review.

The app makes no model calls and sends no entered text anywhere. The saved-case viewer can fetch three pinned public files directly from GitHub after an explicit click, verify their hashes, and display that case’s original passage and answers. The first fetch is about 6 MB; the copies stay in page memory and can be cleared. Export retains factual records and source pointers rather than fetched source text. Nothing is saved automatically. Authored examples illustrate false reassurance from mentions or agreement. They are not presented as real model outputs. The application is an inspection workflow; no actual reviewer improvement, correction rate, calibration or factuality guarantee was measured.

## Reproduce the saved analysis

Python 3.12+ and Node 24 are used in CI. The analysis uses only the Python standard library. No model, GPU, token or paid service is required.

```sh
python3 acquire_inputs.py
python3 verify_release.py
python3 -m http.server 8000 --directory site
```

Open http://127.0.0.1:8000/ . `acquire_inputs.py` fetches four pinned public data blobs into ignored `input-cache/`, checking Git blob identity and SHA-256. Source articles, questions, output strings and gold strings are not bundled in this repository or website. The upstream repository has no acquired source redistribution license; its code is not executed or redistributed here. Reproduction reads the temporarily acquired data and computes our factual analysis.

The full verifier checks original source hashes and scientific/application seals, independently reconstructs every record and ranking, runs a fresh analysis in an isolated temporary directory, checks every scientific body against the first results, checks the lossless website projection, and compares all shipped browser calculations with the complete source cohort. It does not rerun the language model.

To check an already acquired cache explicitly:

```sh
python3 check_results.py --source-dir input-cache
python3 reproduce.py --source-dir input-cache
python3 build_site_data.py --source-dir input-cache --check
node check_browser_math.mjs input-cache
```

`study.py` refuses to overwrite the original `results/`. A fresh temporary Git commit attests copied analysis inputs; it is distinct from the original private execution history. The curated public snapshot preserves the original execution hashes without publishing that private history.

## Evidence and limits

- `results/`: untouched first factual features, complete rankings, match bits, curves, summary, execution receipt and manifest.
- `independent-check.json`: all 3,999 records, four rankings, 28 curve endpoints and six selective policies reconstructed without runner imports.
- `FRESH_REPRODUCTION.json`: all five scientific bodies and manifest reproduced byte-for-byte on the recorded local runtime.
- `qa/POST_RESULT_OBSERVATIONS.md`: separately labelled cache-suitability observations after the primary result.
- `SCIENTIFIC_SEAL.json` and `WEBSITE_RELEASE.json`: separate protected scientific and application file hashes.
- `site/`: all factual records in a lossless compact representation, decoded into complete objects for inspection and export. No raw source text is hidden in that representation.

The source field `original_answer` canonically equals `gold_answers` in all 3,999 records. Its retained field-derived copy bits cannot identify copying a separate pre-swap answer or model prior. Git hashes establish the analyzed bytes, not the original inference environment or semantic suitability of the cache. The study uses its own explicitly defined string metrics, not an acquired author-identical NQ evaluator. No population confidence interval, held-out validation, fresh inference or human correction trial is claimed.

Local native checks cover all budgets, all case filters and queue orders, invalid/no-result searches, empty answers, word boundaries, save/restore/undo/reload, real missing-data recovery, complete exports, finite trace playback, keyboard focus and phone/tablet layouts. Manual spoken screen-reader use, OS reduced-motion emulation, 200% zoom, exhaustive rendered SVG/contrast and external usability remain gaps. First hosted performance responses are recorded separately; no score is implied by this README.

Authored code is MIT licensed. Required source and Unicode notices are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
