# Evaluation Plan

## Research Question

Can a provenance-first survey-expansion workflow improve evidence coverage and researcher efficiency without increasing unsupported claims?

## Baselines

Compare:

1. manual spreadsheet and outline;
2. this deterministic baseline;
3. an optional classical NLP extension;
4. an optional model-assisted extension with the same input and output contract.

Do not compare systems on different source sets.

## Evaluation Corpus

Create a small, licensed corpus containing:

- one existing survey and its section structure;
- 20 to 50 candidate papers published after the survey's search cut-off;
- verified metadata and access status;
- human-labelled inclusion decisions;
- human-labelled claims with sentence or page locators;
- expected section mappings;
- known contradictions and missing-evidence cases.

Keep restricted full text outside the repository. Store only metadata, permitted excerpts, annotations, and stable locators.

## Metrics

| Metric | Definition |
| --- | --- |
| Metadata completeness | Required bibliographic fields present / required fields |
| Claim traceability | Claims linked to a source and locator / extracted claims |
| Unsupported claim rate | Claims not supported by reviewer-verified evidence / extracted claims |
| Inclusion precision | Correctly included candidate papers / all included candidates |
| Inclusion recall | Correctly included candidate papers / all relevant candidates |
| Section mapping accuracy | Correct survey-section mappings / reviewed mappings |
| Gap usefulness | Reviewer-rated useful gaps / generated gaps |
| Expert candidate precision | Relevant authors / suggested authors at a fixed cut-off |
| Review time | Minutes from source import to approved evidence map |
| Cost | Service and compute cost per reviewed paper |
| Latency | Median and 95th-percentile processing time |

The implementation in `src/lib/evaluation.js` also reports Precision@k, Recall@k,
reciprocal rank, average precision, and nDCG for a fixed ranked result set. Every
run must retain the ranked stable IDs, cut-off `k`, gold-set size, retrieval
configuration, source snapshot date, and deterministic seed where applicable.

The retrieval evaluator preserves the first k rank positions. Only the first
occurrence of a relevant ID earns credit. Repeats and empty slots cannot
promote a later record. Precision divides credited hits by k, even for short
lists. Recall divides by the number of distinct relevant IDs.

## Time-Split Survey Reconstruction

For each benchmark survey:

1. record the survey's documented search cut-off;
2. construct the input only from evidence available on or before that cut-off;
3. hide later papers independently judged relevant to the same scope;
4. run each retrieval method against the same provider snapshots and budgets;
5. score recovery at fixed cut-offs and publish counts alongside rates;
6. audit false positives, duplicate clusters, metadata-only records, and source failures;
7. repeat with source and method ablations without changing the gold labels.

The benchmark must not store restricted full text. Gold labels require two-reviewer
adjudication for a representative subset, and benchmark construction decisions must
remain separate from system predictions.

Report counts with rates. A percentage without its denominator is not sufficient.

## Human Review

Use at least two reviewers for a labelled subset. Record:

- clear annotation guidance;
- disagreements and adjudication;
- inter-rater agreement where the label supports it;
- reviewer expertise and conflicts;
- whether the reviewer saw the system identity.

## Failure Categories

- fabricated or malformed citation;
- duplicated paper not detected;
- metadata-only source treated as full text;
- claim loses its source locator;
- contradiction hidden;
- theme based on boilerplate;
- author count mistaken for expertise;
- excluded source influences the outline;
- result changes without a recorded version or input change.

## Acceptance Gate

An extension should not be merged only because its output reads better. It should:

- preserve or improve claim traceability;
- not increase unsupported claim rate;
- pass the same labelled-corpus tests;
- expose uncertainty;
- document data and model versions;
- retain a no-key or deterministic fallback for demonstrations.
