# Reading and source ledger

The selected paper is Shi, Han, Lewis, Tsvetkov, Zettlemoyer and Yih, *Trusting Your Evidence: Hallucinate Less with Context-aware Decoding*, NAACL 2024, pages 783–791. All nine physical pages and all 596 extracted layout lines were read through the references and appendices. The three figures were visually inspected on rendered pages 1 and 5; Tables 1–4, limitations and related work were read. This is not a comprehensive review of later literature.

The method uses `(1 + alpha) * context_logit - alpha * prior_logit`, followed by softmax. Alpha zero gives ordinary context-conditioned decoding. The two model calls must share the generated prefix and expose logits. Context independence leaves the distribution unchanged. The method encourages context influence; it does not verify external truth.

The paper uses top-p 0.9 on CNN-DM/XSUM and greedy decoding on NQ, NQ-Swap and MemoTrap, with alpha 0.5 for summarization and 1 for knowledge-conflict tasks. Logit access, the extra model call and alpha selection are limitations. FLAN-T5 declines on ordinary NQ remain relevant; Figure 3 shows that larger alpha need not improve quality. Table 4 contains qualitative examples, not an independent experiment.

## Pinned implementation

Snapshot: `xhan77/context-aware-decoding` at `1281d7fcd0e7e49d786c78d3170a3048dd9f6dc2`. The complete README, all 540 decoder lines, all six notebook source/markdown cells, three shell launchers and the complete evaluation script were read before the protocol. Five stored notebook outputs were inventoried, not independently audited. The environment file and source images were inventoried, not fully reviewed as assets. No author code or model was executed.

The launchers specify seed 2023, greedy top-p zero and ten generation tokens for NQ-Swap. The released input records name `huggyllama/llama-7b` and weights `(1, 0)` versus `(2, -1)`. These files and launcher text are not an independently attested original inference receipt.

The evaluation script is a summarization evaluator with an unfilled access-token assignment, not an acquired executable NQ exact-match scorer. Our string metrics are therefore defined explicitly. The notebook’s use of `len(context_ids)` on a batch-shaped tensor is a static shape concern; it was not exercised here or attributed to the separate CLI cache.

## Pre-scoring cohort checks

All 3,999 unique IDs have both process records in each input arm and one output record in each output arm. The input payloads are identical except for weights. The question-only input is an exact suffix of the contextual input in every case, allowing passage-only mention checks without including the query. There are 3,981 exact raw-passage clusters, largest two. Prediction schemas were inventoried without computing correctness, review ranks or outcome metrics before the protocol.

Pinned Git blob API copies were acquired into separate paths while the raw HTTP acquisition continued. Both paths later completed and all four study-file hashes matched. No source bytes were overwritten. Source identity and hash receipts are retained separately.

The complete repository tree has no acquired source redistribution license. Author code, articles, questions, prediction strings and gold strings remain private or are fetched temporarily for read-only reproduction. Public outputs contain our factual features, flags, IDs, aggregates, hashes and code, with attribution.

The primary result and later cache-suitability observations are in FINDINGS.md. They do not change this pre-scoring reading scope or constitute a claim of new model inference.
