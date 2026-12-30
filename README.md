# Paper Creator Research Demo

An evidence-first teaching baseline for extending literature surveys and exploring topic experts. It turns a small, researcher-curated paper set into:

- a source and provenance ledger;
- DOI/title deduplication that prevents duplicate evidence from amplifying results;
- an explicit screening ledger for included, excluded, candidate, and duplicate records;
- traceable claims taken from researcher-supplied notes;
- cross-paper themes and thin-evidence warnings;
- survey-extension questions;
- candidate topic experts derived from authorship metadata;
- an evidence-linked paper outline;
- Markdown and JSON exports for review.
- reproducible retrieval and screening metrics with visible denominators;

The application runs locally with Node.js and requires no account, model, API key, database, or cloud service.

![Paper Creator evidence workbench](docs/assets/paper-creator-workbench.png)

## Monday Demo

```bash
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173), select **Load verified demo**, then select **Run evidence baseline**.

Use the four result views in order:

1. **Evidence** shows the ledger, themes, and traceability metrics.
2. **Survey map** shows thin areas, extension questions, and author-derived expert candidates.
3. **Outline** links proposed sections back to source IDs.
4. **Review** exposes missing metadata and human checks before any writing step.

See [docs/demo-script.md](docs/demo-script.md) for a timed walkthrough.

## Quick Start

Requirements:

- Node.js 20 or newer
- a modern browser

Run:

```bash
npm test
npm start
```

No dependency installation is required. The project uses only Node.js built-in modules.

## Why This Baseline Exists

The university project brief calls for reproducible survey expansion, topic-expert exploration, provenance, a clear architecture, and honest limitations. This repository provides a small implementation that students can inspect, test, and extend without depending on a private production platform.

The baseline is deterministic. It does not ask a language model to invent a paper. It organizes metadata and researcher-written notes, then makes every generated row traceable to a source ID. A model or retrieval system can be added later behind a reviewed adapter and evaluated against this baseline.

Version 2 adds fail-closed retrieval-wave budgeting, canonical DOI/title duplicate control, screening provenance, and reusable Recall@k, Precision@k, reciprocal-rank, average-precision, nDCG, screening-F1, and metadata-completeness evaluators. These controls are independent research code and do not copy a collaborator's private implementation.

## Screening counts

Each input record has one final status in the screening ledger. The dashboard
and Markdown report separate included records, retained candidates, researcher
exclusions and duplicates withheld. These four counts add up to the number
supplied. The analysis set still combines inclusions and candidates. Each
ledger row preserves the original researcher decision.

An explicit DOI or a doi.org link identifies the paper. A matching title
and year can link an untagged copy to one unambiguous DOI. Distinct DOI
groups remain separate. Ambiguous untagged entries stay separate for review.
Within a group, explicit inclusions take priority, then records with notes,
verified metadata, more complete fields and finally the stable source ID.
Review the retained and withheld entries before using the findings.

## Data Rules

- Only source titles, author metadata, links, identifiers, and researcher-supplied notes are analyzed.
- A DOI or URL confirms a locator, not that a paper's claims are correct.
- A source marked `metadata_verified` has checked bibliographic metadata only.
- Extracted claims are always attributed to the supplied notes and remain subject to human verification.
- The tool never claims that a search snippet or abstract equals full-text review.
- Exported outlines are planning artifacts, not submission-ready papers.

The included three-paper demo uses primary publisher or arXiv links. Its notes are concise paraphrases written for this demonstration rather than copied abstracts.
The checked metadata and primary records are documented in [docs/demo-source-register.md](docs/demo-source-register.md).

## Architecture

```mermaid
flowchart LR
    A["Research question"] --> B["Curated source metadata"]
    B --> C["Deterministic baseline"]
    C --> D["Evidence ledger"]
    C --> E["Survey map"]
    C --> F["Expert candidates"]
    D --> G["Evidence-linked outline"]
    E --> G
    F --> G
    G --> H["Human review"]
    H --> I["Markdown or JSON export"]
```

Read [docs/architecture.md](docs/architecture.md) for components, schemas, and extension boundaries.

## Student Extension Tracks

- **Retrieval:** import Crossref or OpenAlex metadata with caching and rate-limit handling.
- **Evidence extraction:** add structured claim extraction with sentence locators and confidence calibration.
- **Survey expansion:** map new sources into an existing review's section taxonomy.
- **Topic Expert:** combine authorship evidence with affiliation and publication records without treating ranking as authority.
- **Generative UI:** adapt the evidence view to the researcher's current question and review task.
- **Evaluation:** compare deterministic, classical ML, and model-assisted approaches on the same labelled corpus.

Detailed starter tasks are in [docs/student-extension-brief.md](docs/student-extension-brief.md).

## Privacy And IP Boundary

This repository is an independently implemented teaching baseline. It excludes:

- ZeroThink source code, prompts, model routing, private orchestration, and provider logic;
- account, authentication, billing, vault, session, and infrastructure code;
- API keys, credentials, server addresses, private data, and deployment configuration;
- proprietary research heuristics and unpublished implementation details;
- quantum and cryptography product code.

See [docs/ip-boundary.md](docs/ip-boundary.md). Do not move private production code or secrets into this repository.

## Verification

```bash
npm run check
```

The test suite covers validation, deterministic analysis, provenance linkage, export behavior, static security headers, API behavior, and malformed input handling.

## Collaboration

This repository is prepared for a private academic collaboration. Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a branch or pull request.

The custom licence permits internal academic evaluation and collaboration by authorized participants. It does not grant public redistribution or commercial rights. A later public release should use a separately reviewed code snapshot and licence.
