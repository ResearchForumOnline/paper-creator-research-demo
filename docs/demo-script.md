# Monday Demo Script

Target length: 12 to 15 minutes.

## 0:00 - 1:30 | Frame The Problem

Open the workbench and explain:

- extending a survey is an evidence-management problem before it is a writing problem;
- researchers need to see which source supports each note, theme, and proposed section;
- this repository is a transparent teaching baseline, not the private ZeroThink production implementation.

State the boundary clearly: no production prompts, provider keys, user accounts, proprietary orchestration, quantum lane, or private infrastructure is in this repository.

## 1:30 - 3:30 | Load The Three-Paper Demo

Select **Load verified demo**.

Point out:

- primary Nature or arXiv locators;
- bibliographic metadata and concise researcher-written notes;
- explicit metadata verification and inclusion status;
- the ability to replace the sample with the group's own three recent, quality-checked papers.

Explain that metadata verification does not validate every scientific claim.

## 3:30 - 6:30 | Run The Evidence Baseline

Select **Run evidence baseline**.

In **Evidence**, show:

- source, claim, and author counts;
- metadata completeness and claim traceability;
- cross-source themes;
- the evidence ledger with source ID, locator, and review state.

Stress that the tool extracts from the notes supplied by the researcher. It does not pretend to have read inaccessible full text.

## 6:30 - 9:00 | Survey Expansion

Open **Survey map**.

Show:

- thin-evidence areas where a theme appears in only one source;
- research questions that could guide a search update;
- candidate contradictions that require a human check;
- author-derived topic-expert candidates.

Explain that expert ranking is evidence for exploration, not proof of seniority, availability, suitability, or endorsement.

## 9:00 - 11:00 | Evidence-Linked Outline

Open **Outline**.

Show how each proposed section lists the source IDs that should be reviewed before drafting.

The important design choice is that the plan is downstream of the evidence ledger. The system does not begin with unrestricted article generation.

## 11:00 - 12:30 | Review And Export

Open **Review** and show:

- missing metadata;
- unverified locators;
- notes that need page or section locators;
- human checks before writing.

Export Markdown and explain that it is a review artifact suitable for version control.

## 12:30 - 15:00 | Student Project Handoff

Open `docs/student-extension-brief.md` and propose workstreams:

- metadata retrieval and deduplication;
- claim extraction with source locators;
- mapping new papers into an existing survey structure;
- topic-expert evidence;
- generative UI;
- labelled evaluation corpus and metrics.

End with the evaluation question:

> Does an extension improve traceability, coverage, and researcher efficiency without increasing unsupported claims?

## Before The Meeting

- Run `npm run check`.
- Start the server and load the demo once.
- Keep the browser at 100% zoom.
- Have the README and architecture diagram open in separate tabs.
- Use the local demo even if internet access is available.
- Keep a JSON export ready as a recovery copy.

## Likely Questions

### Is this producing a finished paper?

No. It produces an evidence ledger, extension map, and reviewable outline. A later writing component should consume only approved evidence and must preserve source traceability.

### Why not start with an LLM?

The deterministic baseline makes evaluation possible. A model-assisted extractor can then be compared on the same corpus for precision, recall, unsupported claim rate, cost, and latency.

### Can it retrieve papers?

The teaching baseline accepts curated metadata. Crossref, OpenAlex, or institutional-library adapters are natural student extensions, subject to licence and access rules.

### Is the topic-expert list a ranking?

It is an authorship-derived candidate list from the supplied corpus. It is not a statement of authority, suitability, availability, or affiliation.

### Is this the complete ZeroThink implementation?

No. It is an independently implemented teaching baseline with a public data contract and reproducible methods. Private production code and research logic are deliberately excluded.
