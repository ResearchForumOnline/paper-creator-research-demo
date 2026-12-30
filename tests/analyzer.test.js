import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { analyzeProject, normalizeProject, validateProject } from "../src/lib/analyzer.js";
import { exportMarkdown } from "../src/lib/exporter.js";
import { evaluateMetadata, evaluateRetrieval, evaluateScreening } from "../src/lib/evaluation.js";
import {
  canonicalDoi,
  canonicalTitle,
  deduplicateSources,
  planRetrievalWave
} from "../src/lib/research-integrity.js";

const demoUrl = new URL("../data/demo-project.json", import.meta.url);

async function loadDemo() {
  return JSON.parse(await readFile(demoUrl, "utf8"));
}

test("demo project validates and normalizes", async () => {
  const demo = await loadDemo();
  const result = validateProject(demo);

  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
  assert.equal(result.project.sources.length, 3);
  assert.equal(result.project.sources[0].doi, "10.48550/arXiv.2408.06292");
});

test("analysis produces traceable evidence and review outputs", async () => {
  const demo = await loadDemo();
  const report = analyzeProject(demo, { generatedAt: "2026-07-18T12:00:00.000Z" });

  assert.equal(report.metrics.sourceCount, 3);
  assert.equal(report.metrics.metadataVerifiedCount, 3);
  assert.equal(report.metrics.claimTraceabilityRate, 100);
  assert.ok(report.metrics.claimCount >= 6);
  assert.ok(report.themes.length >= 3);
  assert.ok(report.themes.some((theme) => theme.label === "Evaluation and validation"));
  assert.ok(report.themes.some((theme) => theme.label === "Research automation"));
  assert.ok(report.evidenceLedger.every((row) => row.sourceId && row.locator));
  assert.ok(report.outline.every((section) => Array.isArray(section.sourceIds)));
  assert.ok(report.experts.some((expert) => expert.name === "Chris Lu"));
  assert.equal(report.reviewGate.status, "human_review_required");
});

test("excluded sources do not influence the report", async () => {
  const demo = await loadDemo();
  demo.sources[0].decision = "excluded";
  const report = analyzeProject(demo);

  assert.equal(report.metrics.sourceCount, 2);
  assert.equal(report.metrics.excludedSourceCount, 1);
  assert.equal(report.evidenceLedger.some((row) => row.sourceId === "S1"), false);
  assert.equal(report.outline.some((section) => section.sourceIds.includes("S1")), false);
});

test("duplicate and unsafe source IDs are made stable", () => {
  const project = normalizeProject({
    sources: [
      { id: "Source One!", title: "A" },
      { id: "Source One!", title: "B" },
      { id: "../../secret", title: "C" }
    ]
  });

  assert.deepEqual(project.sources.map((source) => source.id), [
    "Source-One",
    "Source-One-2",
    "secret"
  ]);
});

test("DOI and title normalization collapse duplicate evidence deterministically", () => {
  assert.equal(canonicalDoi("https://doi.org/10.1000/Example."), "10.1000/example");
  assert.equal(canonicalTitle("The Survey of Human-AI Systems"), "survey human ai systems");
  const result = deduplicateSources([
    { id: "S1", title: "First", doi: "10.1000/EXAMPLE", authors: [], status: "candidate", decision: "included" },
    { id: "S2", title: "First!", doi: "https://doi.org/10.1000/example", authors: ["A"], status: "metadata_verified", decision: "included" }
  ]);
  assert.deepEqual(result.sources.map((source) => source.id), ["S2"]);
  assert.equal(result.duplicateOf.get("S1"), "S2");
  const distinctYears = deduplicateSources([
    { id: "Y1", title: "A Shared Title", year: 2020, authors: [], status: "candidate", decision: "included" },
    { id: "Y2", title: "A Shared Title", year: 2026, authors: [], status: "candidate", decision: "included" }
  ]);
  assert.equal(distinctYears.sources.length, 2);
});

test("duplicate sources cannot amplify themes, claims, or outline evidence", async () => {
  const demo = await loadDemo();
  demo.sources.push({ ...demo.sources[0], id: "DUPLICATE", doi: `https://doi.org/${demo.sources[0].doi}` });
  const report = analyzeProject(demo);
  assert.equal(report.metrics.sourceCount, 3);
  assert.equal(report.metrics.duplicateSourceCount, 1);
  assert.equal(report.evidenceLedger.some((row) => row.sourceId === "DUPLICATE"), true);
  assert.equal(report.evidenceLedger.some((row) => row.sourceId === "S1"), false);
  assert.equal(report.screeningLedger.find((row) => row.sourceId === "S1").decision, "duplicate");
  assert.equal(report.reviewGate.status, "blocked");
});

test("retrieval waves never overspend global or per-agent budgets", () => {
  const plan = planRetrievalWave({
    remainingGlobalSteps: 1,
    perAgentRemaining: { openalex: 1, citations: 2 },
    tasks: [
      { agent: "openalex", signature: "q1" },
      { agent: "citations", signature: "q2" }
    ]
  });
  assert.equal(plan.accepted.length, 1);
  assert.equal(plan.rejected[0].reason, "global_budget_exhausted");
});

test("retrieval waves reject duplicate agents and exhausted agents", () => {
  const plan = planRetrievalWave({
    remainingGlobalSteps: 3,
    perAgentRemaining: { openalex: 1, citations: 0 },
    exhaustedSignatures: ["old"],
    tasks: [
      { agent: "openalex", signature: "q1" },
      { agent: "openalex", signature: "q2" },
      { agent: "citations", signature: "q3" },
      { agent: "new-agent", signature: "old" }
    ]
  });
  assert.deepEqual(plan.rejected.map((item) => item.reason), ["duplicate_agent", "agent_budget_exhausted", "exhausted_signature"]);
});

test("evaluation reports retrieval, screening, and metadata denominators", () => {
  const retrieval = evaluateRetrieval({ rankedIds: ["A", "X", "B"], relevantIds: ["A", "B", "C"], k: 3 });
  assert.deepEqual(retrieval, {
    k: 3, retrievedCount: 3, relevantCount: 3, hitCount: 2,
    precisionAtK: 0.6667, recallAtK: 0.6667, reciprocalRank: 1,
    averagePrecisionAtK: 0.5556, ndcgAtK: 0.7039, rankedIds: ["a", "x", "b"]
  });
  assert.deepEqual(evaluateScreening({ predictedIncludedIds: ["A", "B"], goldIncludedIds: ["B", "C"] }), {
    truePositive: 1, falsePositive: 1, falseNegative: 1, precision: 0.5, recall: 0.5, f1: 0.5
  });
  assert.deepEqual(evaluateMetadata([{ title: "A", authors: ["X"], year: 2026, locator: "doi" }]), {
    complete: 4, total: 4, completenessRate: 1
  });
});

test("validation reports missing research inputs", () => {
  const result = validateProject({ title: "", topic: "", researchQuestion: "", sources: [] });

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("Project title is required."));
  assert.ok(result.errors.includes("Add at least one source."));
});

test("Markdown export preserves source IDs and method boundary", async () => {
  const report = analyzeProject(await loadDemo(), {
    generatedAt: "2026-07-18T12:00:00.000Z"
  });
  const markdown = exportMarkdown(report);

  assert.match(markdown, /^# AI Scientist Survey Expansion Demo/m);
  assert.match(markdown, /## Evidence Ledger/);
  assert.match(markdown, /S1-C1/);
  assert.match(markdown, /human_review_required/);
  assert.match(markdown, /deterministic teaching baseline/);
  assert.doesNotMatch(markdown, /API_KEY|PRIVATE KEY/);
});

test("screening totals partition retained, duplicate, candidate and excluded rows", async () => {
  const demo = await loadDemo();
  const [first, second] = demo.sources;
  const rows = [
    first,
    { ...second, decision: "candidate" },
    { ...first, id: "PENDING", decision: "candidate", notes: "" },
    { ...first, id: "EXCLUDED", decision: "excluded" }
  ];
  const report = analyzeProject({ ...demo, sources: rows });
  const m = report.metrics;
  assert.deepEqual([m.totalSourceCount, m.sourceCount, m.includedSourceCount,
    m.candidateSourceCount, m.excludedSourceCount, m.duplicateSourceCount], [4, 2, 1, 1, 1, 1]);
  assert.equal(m.researcherExcludedSourceCount, m.excludedSourceCount);
  assert.equal(m.totalSourceCount, m.sourceCount + m.excludedSourceCount + m.duplicateSourceCount);
  const pending = report.screeningLedger.find((row) => row.sourceId === "PENDING");
  assert.equal(pending.originalDecision, "candidate");
  assert.equal(pending.duplicateOf, first.id);
  assert.equal(report.screeningLedger.find((row) => row.sourceId === "EXCLUDED").decision, "excluded");
  assert.match(exportMarkdown(report), /Researcher-excluded sources \| 1/);
  assert.match(exportMarkdown(report), /Duplicate records withheld \| 1/);
});

test("one unique title-year DOI match removes copies without doubling evidence in either order", async () => {
  const demo = await loadDemo();
  const first = demo.sources[0];
  const copy = { ...first, id: "UNTAGGED", doi: "", url: "" };
  const baseline = analyzeProject({ ...demo, sources: [first] });
  for (const sources of [[copy, first], [first, copy]]) {
    const report = analyzeProject({ ...demo, sources });
    assert.equal(report.metrics.duplicateSourceCount, 1);
    assert.deepEqual(report.evidenceLedger, baseline.evidenceLedger);
    assert.deepEqual(report.themes, baseline.themes);
    assert.deepEqual(report.outline, baseline.outline);
    assert.deepEqual(report.experts, baseline.experts);
    assert.equal(report.reviewGate.status, "blocked");
  }
});

test("resolver URLs identify duplicates, but a shared title cannot bridge distinct identifiers", () => {
  const base = { title: "Shared evidence", year: 2024, authors: [] };
  const explicit = { ...base, id: "A", doi: "10.1000/a", decision: "included" };
  const linked = { ...base, id: "B", title: "Other spelling", url: "https://doi.org/10.1000/A?ref=1",
    status: "metadata_verified", decision: "candidate" };
  const other = { ...base, id: "C", doi: "10.1000/b" };
  const missing = { ...base, id: "D" };
  const group = deduplicateSources([linked, missing, explicit, other]);
  assert.equal(group.duplicateOf.get("B"), "A");
  assert.equal(group.duplicateOf.size, 1);
  assert.equal(group.sources.length, 3);
  assert.equal(deduplicateSources([explicit, { ...missing, year: 2025 }]).sources.length, 2);
});

test("placeholder identifiers and non-Latin titles remain distinct", () => {
  const rows = ["研究 2026", "技術 2026"].map((title, i) => ({
    id: String(i), title, year: 2026, authors: [], doi: "unknown"
  }));
  assert.equal(deduplicateSources(rows).sources.length, 2);
});

test("repeated author names on one paper count once", async () => {
  const demo = await loadDemo();
  const report = analyzeProject({ ...demo, sources: [{ ...demo.sources[0], authors: ["Lee", "LEE"] }] });
  assert.equal(report.experts[0].evidenceCount, 1);
});

test("duplicates consume rank slots and never promote a result beyond k", () => {
  const report = evaluateRetrieval({ rankedIds: ["A", " a ", "B"], relevantIds: ["A", "B"], k: 2 });
  assert.deepEqual(report.rankedIds, ["a", "a"]);
  assert.equal(report.hitCount, 1);
  assert.equal(report.precisionAtK, 0.5);
  assert.equal(report.recallAtK, 0.5);
  const short = evaluateRetrieval({ rankedIds: ["A"], relevantIds: ["A"], k: 4 });
  assert.equal(short.precisionAtK, 0.25);
  assert.equal(short.retrievedCount, 1);
});
