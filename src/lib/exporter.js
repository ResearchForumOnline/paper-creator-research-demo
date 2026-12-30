function escapeCell(value) {
  return String(value ?? "")
    .replace(/\r?\n/g, " ")
    .replace(/\|/g, "\\|");
}

function list(items, empty = "None recorded.") {
  if (!items?.length) return empty;
  return items.map((item) => `- ${item}`).join("\n");
}

function percentage(value) {
  return `${Number(value) || 0}%`;
}

export function exportMarkdown(report) {
  const project = report.project;
  const lines = [
    `# ${project.title}`,
    "",
    `Generated: ${report.generatedAt}`,
    "",
    "## Scope",
    "",
    `**Topic:** ${project.topic}`,
    "",
    `**Research question:** ${project.researchQuestion}`,
    "",
    `**Mode:** ${project.mode}`,
    "",
    "## Baseline Metrics",
    "",
    "| Metric | Value |",
    "| --- | ---: |",
    `| Records supplied | ${report.metrics.totalSourceCount} |`,
    `| Included after screening | ${report.metrics.includedSourceCount} |`,
    `| Candidates retained | ${report.metrics.candidateSourceCount} |`,
    `| Researcher-excluded sources | ${report.metrics.excludedSourceCount} |`,
    `| Duplicate records withheld | ${report.metrics.duplicateSourceCount} |`,
    `| Candidate claims | ${report.metrics.claimCount} |`,
    `| Claim traceability | ${percentage(report.metrics.claimTraceabilityRate)} |`,
    `| Metadata completeness | ${percentage(report.metrics.metadataCompletenessRate)} |`,
    `| Metadata-verified records | ${report.metrics.metadataVerifiedCount} |`,
    `| Unique authors | ${report.metrics.uniqueAuthorCount} |`,
    "",
    "## Source Register",
    "",
    "| ID | Source | Year | Venue | Status | Decision | Locator |",
    "| --- | --- | ---: | --- | --- | --- | --- |"
  ];

  for (const source of project.sources) {
    const locator = source.doi
      ? `https://doi.org/${source.doi}`
      : source.url || "Missing";
    lines.push(
      `| ${escapeCell(source.id)} | ${escapeCell(source.title)} | ${escapeCell(source.year || "")} | ${escapeCell(source.venue)} | ${escapeCell(source.status)} | ${escapeCell(source.decision)} | ${escapeCell(locator)} |`
    );
  }

  lines.push(
    "",
    "## Screening And Duplicate Ledger",
    "",
    "| Source | Decision | Duplicate of | Evidence access | Reason | Review state |",
    "| --- | --- | --- | --- | --- | --- |"
  );

  for (const row of report.screeningLedger || []) {
    lines.push(
      `| ${escapeCell(row.sourceId)} | ${escapeCell(row.decision)} | ${escapeCell(row.duplicateOf || "")} | ${escapeCell(row.evidenceAccess)} | ${escapeCell(row.reason)} | ${escapeCell(row.reviewStatus)} |`
    );
  }

  lines.push(
    "",
    "## Themes",
    "",
    ...report.themes.map((theme) =>
      `- **${theme.label}** (${theme.strength}; sources: ${theme.sourceIds.join(", ") || "none"})`
    ),
    "",
    "## Evidence Ledger",
    "",
    "| Claim ID | Source | Researcher-supplied note claim | Locator | Review state |",
    "| --- | --- | --- | --- | --- |"
  );

  for (const row of report.evidenceLedger) {
    lines.push(
      `| ${escapeCell(row.id)} | ${escapeCell(row.sourceId)} | ${escapeCell(row.claim)} | ${escapeCell(row.locator || "Missing")} | ${escapeCell(row.reviewStatus)} |`
    );
  }

  lines.push(
    "",
    "## Survey Extension Questions",
    "",
    list(report.extensionQuestions.map((item) =>
      `**${item.id}:** ${item.question} [${item.sourceIds.join(", ") || "no source yet"}]`
    )),
    "",
    "## Candidate Contradictions",
    "",
    list(report.contradictions.map((item) =>
      `**${item.theme}:** ${item.reason} [${item.sourceIds.join(", ")}]`
    ), "No directional contradiction candidates were detected by the deterministic baseline."),
    "",
    "## Topic Expert Candidates",
    "",
    "| Candidate | Corpus evidence | Latest year | Basis |",
    "| --- | ---: | ---: | --- |"
  );

  for (const expert of report.experts) {
    lines.push(
      `| ${escapeCell(expert.name)} | ${expert.evidenceCount} source(s): ${escapeCell(expert.sourceIds.join(", "))} | ${escapeCell(expert.latestYear || "")} | ${escapeCell(expert.basis)} |`
    );
  }

  lines.push(
    "",
    "> Candidate list only. Verify identity, affiliation, topic relevance, conflicts, and availability before use.",
    "",
    "## Evidence-Linked Outline",
    ""
  );

  for (const section of report.outline) {
    lines.push(
      `### ${section.title}`,
      "",
      section.purpose,
      "",
      `Evidence to review: ${section.sourceIds.join(", ") || "none yet"}`,
      ""
    );
  }

  lines.push(
    "## Quality Flags",
    "",
    list(report.qualityFlags.map((flag) =>
      `[${flag.severity.toUpperCase()}] ${flag.sourceId}: ${flag.message}`
    ), "No metadata-level flags were found."),
    "",
    "## Human Review Gate",
    "",
    `Status: **${report.reviewGate.status}**`,
    "",
    list(report.reviewGate.checks),
    "",
    "## Method Note",
    "",
    "This report was produced by a deterministic teaching baseline. It organizes bibliographic metadata and researcher-supplied notes. It does not claim full-text access, validate scientific truth, infer institutional endorsement, or generate a submission-ready paper.",
    ""
  );

  return lines.join("\n");
}
