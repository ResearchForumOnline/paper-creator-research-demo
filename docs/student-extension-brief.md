# Student Extension Brief

## Shared Goal

Build a research-assistant workflow that helps people extend an existing survey and identify topic experts while preserving provenance, uncertainty, and human control.

## Common Foundation

Every team should use the same:

- project and source schema;
- source IDs and locator rules;
- verification labels;
- report contract;
- evaluation corpus;
- unsupported-claim and traceability metrics.

## Track A: Survey Expansion

### A1. Existing Survey Parser

Input an existing survey's headings, date cut-off, search terms, and inclusion rules. Produce a section taxonomy without copying restricted full text.

### A2. New-Paper Discovery

Add a Crossref or OpenAlex metadata adapter. Cache identifiers, respect rate limits, and make all network failures visible.

### A3. Screening

Support title/abstract screening with reviewer decisions, reasons, conflicts, and an adjudication queue.

### A4. Section Mapping

Map included papers to existing survey sections and identify papers that justify a new section.

### A5. Evidence Update

Generate a change set: supported additions, challenged claims, new methods, unresolved contradictions, and research gaps.

## Track B: Topic Expert

### B1. Authorship Graph

Build an author-paper-topic graph from the included corpus. Treat names and affiliations as disambiguation problems.

### B2. Candidate Evidence

Show why each person appears: papers, themes, dates, and co-author links. Never infer availability or suitability from authorship alone.

### B3. Use-Case Views

Prototype separate views for:

- potential supervisor exploration;
- reviewer discovery;
- collaborators and research groups;
- topic landscape navigation.

### B4. Fairness And Governance

Measure recency bias, venue bias, name ambiguity, geographic concentration, and the effect of corpus selection.

## Track C: Generative UI

Adapt the interface to tasks such as screening, contradiction review, evidence approval, and expert exploration. Preserve a stable audit trail when the layout changes.

## Track D: Evaluation

Create the labelled corpus, annotation guide, test harness, and comparison report described in `docs/evaluation-plan.md`.

## First Sprint

Each participant should:

1. add three relevant, recent, quality-checked source records;
2. document why the venue or repository is appropriate;
3. add concise researcher-written notes;
4. run the baseline and inspect every claim-to-source link;
5. log one failure or limitation as an issue;
6. propose one measurable improvement.

## Pull Request Template

Include:

- problem and user;
- input and expected output;
- approach;
- provenance behavior;
- failure behavior;
- data or service dependencies;
- evaluation result;
- screenshots for UI work;
- known limitations.
