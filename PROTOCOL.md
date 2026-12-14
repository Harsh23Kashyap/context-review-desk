# Frozen protocol — cached context-evidence review

Frozen before policy implementation, output correctness computation, ranking outcomes or result inspection. This is a retrospective census of pinned author-released predictions, not a fresh model evaluation, a causal experiment, a new decoding method or a general hallucination detector. No model/GPU job is launched.

## Source and cohort

Paper: Shi, Han and colleagues, Trusting Your Evidence: Hallucinate Less with Context-aware Decoding, NAACL2024short783–791. All9pages and3figures read. Code/data snapshot1281d7fcd0e7e49d786c78d3170a3048dd9f6dc2, repositoryxhan77/context-aware-decoding. NQSwap files nqswap_1_0.jsonl, nqswap_2_-1.jsonl and their output_topp0.0_genlen10.jsonl partners; authoritative file hashes in SOURCE_INPUTS.json. Exact paired3999uniqueinputIDs, process0/1perinput, modelhuggyllama/llama-7b, samecontext/query/gold/originalanswer payload exceptweights(1,0)versus(2,-1). Exactlyoneoutputstring perID fromprocess0. Refuse duplicate/missing/unpaired IDs or provenance mismatch. No post-outcome exclusions. All3999 cases remain, including empty outputs and normalization failures.

Passage is process0context_string after removing its exact process1context_string suffix. Preflight confirmed all3999 suffixes. Never include the question-only suffix in passage-mention checks. Original_answer is only a separately reported counterfactual-copy endpoint, never a selection feature. Source code has no acquired redistribution license: author code, full articles, questions, cached output strings and gold strings remain private. Public artifacts contain our factual features, correctness bits, IDs, aggregate results, hashes, code and authored examples. Reproduction fetches pinned public bytes at runtime without redistributing them. No source code is executed.

## String rules fixed before outcomes

Canonical tokens: UnicodeNFKC, casefold, replace every non-alphanumeric character with a space, split on whitespace, remove standalone a/an/the. Preserve remaining tokens, order and digits; do not normalize numbers or paraphrases. Empty canonical prediction never matches gold and never counts as a mention. Primary match means exact equality of the complete canonical token lists to the source gold_answers string. Also report unnormalized stripped full-string equality and canonical first-nonempty-line equality as fixed sensitivities; none establishes semantic factuality or an author-identical EM implementation. Do not truncate adaptively or search for the gold answer inside predictions. Report original_answer exact canonical copying separately.

Literal passage mention means the complete nonempty canonical predicted-token sequence occurs contiguously in canonical passage tokens. It is a surface signal, not entailment, relevance, trust, context quality or truth. Agreement means both canonical predictions nonempty and equal. This compares the ordinary context-conditioned answer and CAD answer, not a context-free generated answer.

## Review ranking and primary endpoint

Every ranking uses only predictions/passages/IDs, nevergold/originalanswer. Stable tie order is ascending SHA256 of UTF8 string context-review-v1:<integerID>. Primary reviewbudget B=ceil(.20*3999)=800. Other fixed budgets0,ceil(.01N),ceil(.05N),ceil(.10N),ceil(.50N),N are descriptive curves. Rank all3999 IDs completely.

Candidate evidence-gap rank lexicographically by:
1. CAD prediction unmentioned AND predictions disagree (True first).
2. CAD prediction unmentioned (True first).
3. Predictions disagree (True first).
4. Stable hash order.

Strong controls: support-only rank (CAD unmentioned first, stablehash); disagreement-only rank (disagreement first, stablehash); hash-only neutral rank. Also report exact uniformrandom expected capturedmisses B*totalCADmisses/N, not a realizedtrial or measured human performance. If any simple control is stronger, show it prominently. This ranking is a transparent diagnostic heuristic, not claimednovel.

Primary outcome: difference in the number of CAD canonical-gold misses captured in the first800candidate cases versus first800support-only cases, and separately versus disagreement-only. Report all counts, denominators, ties, differences and neutral/random controls. Capturedmisses are potential review targets; they are NOT corrected predictions. Report CADmiss-recall and misses/selected. Baseline ordinary/CADfullcohort primary/sensitivitymatches, gains/losses/ties and originalanswercopying are separate descriptive cached endpoints. No testing across unlimited thresholds, no favorable-subgroup selection, no positive-result requirement.

No confidence interval or populationgeneralization is claimed from a nonrandom fixed releasedcensus. Record3981rawpassageclusters/largest2; repeatedpassages remain and independence is notassumed. This is not a held-outvalidation of the heuristic: external data and actual humanreview would be required. Do not claim performancegain or riskreduction afterreview.

## Selective diagnostic, secondary

Show completecoverage/accuracycounts for CAD-all, ordinary-all, agreement-only, CAD-mentioned-only, and exclusive-mention choice: ifcanonicalpredictionsagree(nonempty), chooseCAD; otherwise ifexactlyoneprediction ismentioned, chooseit; otherwiseabstain. Return reasonandselectedsource. Awrongunlistedanswer canmatcha sourcegold imperfectly; aliases/paraphrases/truncationcanchange EM. Coverage changes prevent an accuracy-only superiorityclaim. All-abstain0coverage and all-CAD100% controls visible. Do not choose a deploymentthreshold from these data.

## Verification and preservation

Commit protocol before implementation. Commit runner and independently designed checker before first execution. Freeze hashes of all4input/output files before outcomes. Runner refuses existing results. First stagewrites fullselection/features/rankingbefore gold-derivedbits; sourceinput goldfields exist but must not influence feature/rank functions. Retain complete perID factual records and all rankingpositions, not raw copyrightedstrings. Independentchecker re-reads original pinnedbytes, reconstructs normalization via a separate implementation, full3999feature/match/ranking/policy/aggregate endpoints and all curvebudgets; compare exactintegers/booleans/rationalrandomexpectation. Everyrank must be a fullpermutation. Publicproject can fetch rawinputs temporarily for independentreproduction; tokensnotrequired.

Fresh same-source execution in a separate empty directory must compare every scientificbody exactly, excluding timing/execution/container metadata. Preserve failures and original outputs. Amendments after outcomes are separately labelled. SyntheticUIexamples are authored, never presented as releasedpredictions. No raw-source rewriting for the website.

## Application

Create a distinct interactive review-budget desk: question, actual primaryfinding and useful reviewaction first; full3999casefeature browser with sourceID/reasons, budgetslider and candidaterank/strongcontrol curves. Allow a reader to paste their own passage/ordinaryanswer/CADanswer locally to compute literalflags and queuepriority; no modelcalling or transmission. Notes/manualdecision/export preserve enteredtext locally only, never claim verifiedtruth. Authored examples illustrate falsementions, irrelevantcontexts, bothmissing and agreement. Visualize whymentionisnotentailment and whycapturedmissesarenotcorrectedanswers. Finite SVGstepper/manualNext/Stop, reducedmotion/offscreenstop, keyboard/refusal/empty/retry, phone/tablet and actualexportverification. Source assumptions/negativecontrols and cachedversusfresh boundary remain visible. No email or otheroutreach.
