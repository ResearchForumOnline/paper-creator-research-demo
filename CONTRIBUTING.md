# Contributing

## Working Agreement

1. Create a short issue that states the research question, expected input, expected output, and evaluation method.
2. Use a focused branch such as `retrieval/openalex-import` or `evaluation/traceability-metric`.
3. Add or update tests before requesting review.
4. Keep source provenance visible in every new output.
5. Never commit credentials, private papers, personal data, or production platform code.
6. Open a pull request with screenshots for UI changes and a small before/after example for analysis changes.

## Definition Of Done

A change is ready when:

- `npm run check` passes;
- the output remains traceable to source IDs;
- uncertainty and missing evidence are visible;
- the feature works without a paid service, or has a tested no-key fallback;
- new network calls document data sent, data retained, rate limits, and failure behavior;
- the README or relevant design document is updated.

## Research Integrity

Do not treat model output as verified evidence. Do not fabricate citations, DOI records, authors, venues, quotations, or statistics. When a source cannot be checked, label it as unverified and exclude it from strong claims.

## Suggested Ownership Areas

- source ingestion and metadata normalization;
- evidence and claim extraction;
- survey taxonomy and section mapping;
- topic-expert evidence and ranking;
- generative interface experiments;
- evaluation corpus and metrics;
- accessibility, mobile layout, and documentation.
