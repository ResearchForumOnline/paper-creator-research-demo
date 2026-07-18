import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { analyzeProject, normalizeProject, validateProject } from "../src/lib/analyzer.js";
import { exportMarkdown } from "../src/lib/exporter.js";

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
