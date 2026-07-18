# Architecture

## Design Goals

The teaching baseline is intentionally small enough to understand in one session:

- reproducible with Node.js built-in modules;
- deterministic without an API key;
- evidence-first rather than prose-first;
- transparent about provenance and uncertainty;
- easy to replace one component at a time;
- isolated from any private production platform.

## Component Map

```mermaid
flowchart TD
    UI["Browser workbench"] --> API["Local HTTP API"]
    API --> V["Project validation"]
    V --> N["Metadata normalization"]
    N --> C["Claim and method extraction"]
    C --> T["Theme coverage"]
    C --> L["Evidence ledger"]
    T --> S["Survey extension map"]
    N --> X["Topic expert candidates"]
    L --> O["Evidence-linked outline"]
    S --> O
    X --> O
    O --> R["Human review"]
    R --> E["Markdown and JSON export"]
```

## Repository Layout

| Path | Responsibility |
| --- | --- |
| `public/` | Research workbench, responsive interface, local project state |
| `src/server.js` | Static server and small JSON API |
| `src/lib/analyzer.js` | Deterministic baseline and provenance construction |
| `src/lib/exporter.js` | Human-readable Markdown export |
| `data/demo-project.json` | Primary-link demo metadata and paraphrased research notes |
| `schemas/project.schema.json` | Portable project data contract |
| `tests/` | Analysis and API regression tests |
| `docs/` | Demo, evaluation, extension, and IP guidance |

## Request Flow

1. The browser collects a research question and curated source records.
2. `POST /api/analyze` validates limits and required fields.
3. Metadata is normalized into stable source IDs.
4. Researcher-supplied notes are split into candidate claims.
5. Themes and method labels are produced by visible deterministic rules.
6. Every claim-ledger row records a source ID, locator, source status, and review state.
7. Survey gaps and expert candidates are derived from the normalized records.
8. The browser renders the report and allows Markdown or JSON export.

## Provenance Model

The baseline distinguishes:

- **bibliographic metadata:** title, authors, year, venue, DOI, URL;
- **researcher notes:** supplied summaries or observations;
- **derived labels:** themes, method hints, extension prompts, and outline sections;
- **verification state:** metadata checked, candidate, or unverified.

Derived outputs are not silently promoted to source claims. They carry source IDs and remain reviewable.

## Data Contract

A project contains:

```json
{
  "title": "Project title",
  "topic": "Literature topic",
  "researchQuestion": "Question the review should answer",
  "mode": "survey-expansion",
  "sources": [
    {
      "id": "S1",
      "title": "Paper title",
      "authors": ["Author One", "Author Two"],
      "year": 2026,
      "venue": "Journal or repository",
      "doi": "10.xxxx/example",
      "url": "https://example.org/paper",
      "status": "metadata_verified",
      "decision": "included",
      "notes": "Researcher-written notes used for the baseline."
    }
  ]
}
```

The JSON schema is in `schemas/project.schema.json`.

## Safe Extension Interfaces

Students can add adapters without changing the report contract:

```mermaid
flowchart LR
    A["Metadata adapter"] --> P["Normalized project"]
    B["Claim extractor"] --> P
    C["Theme model"] --> P
    P --> D["Shared report contract"]
    D --> E["Existing UI and evaluation"]
```

An adapter should return normalized records and document:

- input and output schema;
- external service and licence;
- data sent off device;
- caching and deletion behavior;
- rate limits and expected failure modes;
- deterministic fallback;
- evaluation against a labelled baseline.

## Threat Model

The baseline protects against common demo risks:

- request bodies are size-limited;
- all project fields are length-limited;
- static paths are constrained to `public/`;
- responses include a restrictive Content Security Policy;
- there are no cookies, sessions, accounts, uploads, or third-party scripts;
- project content is not written to the server;
- the browser escapes rendered text through DOM text nodes.

This is not a multi-user production service. Authentication, authorization, durable storage, tenancy, audit retention, and formal privacy review would be required before deployment beyond a local teaching environment.
