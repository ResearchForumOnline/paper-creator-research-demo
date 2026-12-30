import { buildScreeningLedger, deduplicateSources } from "./research-integrity.js";

const MAX_SOURCES = 50;
const MAX_TEXT = 12_000;
const MAX_NOTES = 30_000;

const ALLOWED_STATUS = new Set([
  "metadata_verified",
  "candidate",
  "unverified"
]);

const ALLOWED_DECISION = new Set([
  "included",
  "candidate",
  "excluded"
]);

const STOP_WORDS = new Set([
  "about", "above", "after", "again", "against", "also", "among", "and",
  "another", "are", "because", "been", "before", "being", "between", "both",
  "but", "can", "could", "did", "does", "each", "for", "from", "further",
  "had", "has", "have", "having", "how", "into", "its", "may", "more",
  "most", "not", "now", "our", "out", "over", "paper", "papers", "research",
  "same", "should", "show", "shows", "some", "such", "system", "systems",
  "than", "that", "the", "their", "them", "then", "there", "these", "they",
  "this", "those", "through", "under", "using", "very", "was", "were", "what",
  "when", "where", "which", "while", "with", "within", "without", "would"
]);

const METHOD_RULES = [
  ["survey", ["survey", "systematic review", "literature review", "review framework"]],
  ["experiment", ["experiment", "empirical", "benchmark", "evaluation"]],
  ["case study", ["case study", "case studies"]],
  ["qualitative", ["qualitative", "interview", "thematic analysis"]],
  ["quantitative", ["quantitative", "statistical", "regression"]],
  ["prototype", ["prototype", "implementation", "framework", "architecture"]],
  ["human review", ["human review", "expert review", "researcher review"]],
  ["automated review", ["automated review", "model reviewer", "simulated review"]]
];

const THEME_RULES = [
  ["Research automation", ["automation", "automated", "autonomous", "closed-loop"]],
  ["Human-AI collaboration", ["human-ai", "human collaboration", "expert direction", "human assessment"]],
  ["Multi-agent systems", ["multi-agent", "multiple agents", "agent system"]],
  ["Evaluation and validation", ["evaluation", "validation", "validated", "reviewer"]],
  ["Scientific writing", ["paper production", "paper generation", "scientific writing"]],
  ["Literature review", ["literature review", "survey", "taxonomy"]],
  ["Reproducibility", ["reproducibility", "reproduction", "reproduce", "publicly available"]],
  ["Research governance", ["governance", "research integrity", "risk", "limitations"]]
];

const POSITIVE_TERMS = [
  "enable", "enables", "enabled", "improve", "improves", "improved",
  "support", "supports", "supported", "demonstrate", "demonstrates",
  "effective", "success", "validated"
];

const NEGATIVE_TERMS = [
  "not", "no ", "cannot", "fails", "failed", "limited", "limitation",
  "risk", "challenge", "uncertain", "unverified"
];

function text(value, max = MAX_TEXT) {
  return String(value ?? "").trim().slice(0, max);
}

function integer(value) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

function arrayOfText(value, maxItems = 100, maxLength = 240) {
  const source = Array.isArray(value)
    ? value
    : String(value ?? "").split(/[,;\n]/);

  return source
    .map((item) => text(item, maxLength))
    .filter(Boolean)
    .slice(0, maxItems);
}

function safeId(value, fallback) {
  const normalized = text(value, 80)
    .replace(/[^A-Za-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return normalized || fallback;
}

function normalizeDoi(value) {
  return text(value, 300)
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "")
    .replace(/^doi:\s*/i, "");
}

function normalizeUrl(value) {
  const candidate = text(value, 1_000);
  if (!candidate) return "";

  try {
    const parsed = new URL(candidate);
    return ["http:", "https:"].includes(parsed.protocol) ? parsed.toString() : "";
  } catch {
    return "";
  }
}

function normalizeSource(source, index) {
  const status = text(source?.status, 40);
  const decision = text(source?.decision, 40);
  const doi = normalizeDoi(source?.doi);
  const url = normalizeUrl(source?.url);

  return {
    id: safeId(source?.id, `S${index + 1}`),
    title: text(source?.title, 500),
    authors: arrayOfText(source?.authors, 60, 200),
    year: integer(source?.year),
    venue: text(source?.venue, 300),
    doi,
    url,
    status: ALLOWED_STATUS.has(status) ? status : (doi || url ? "candidate" : "unverified"),
    decision: ALLOWED_DECISION.has(decision) ? decision : "candidate",
    notes: text(source?.notes, MAX_NOTES)
  };
}

export function normalizeProject(input) {
  const rawSources = Array.isArray(input?.sources) ? input.sources : [];
  const sources = rawSources
    .slice(0, MAX_SOURCES)
    .map(normalizeSource);

  const seen = new Set();
  for (const [index, source] of sources.entries()) {
    let id = source.id;
    let suffix = 2;
    while (seen.has(id)) {
      id = `${source.id}-${suffix}`;
      suffix += 1;
    }
    source.id = id || `S${index + 1}`;
    seen.add(source.id);
  }

  return {
    schemaVersion: "1.0",
    title: text(input?.title, 300),
    topic: text(input?.topic, 500),
    researchQuestion: text(input?.researchQuestion, 1_500),
    mode: text(input?.mode, 60) === "topic-expert"
      ? "topic-expert"
      : "survey-expansion",
    sources
  };
}

export function validateProject(input) {
  const project = normalizeProject(input);
  const errors = [];

  if (!project.title) errors.push("Project title is required.");
  if (!project.topic) errors.push("Topic is required.");
  if (!project.researchQuestion) errors.push("Research question is required.");
  if (!project.sources.length) errors.push("Add at least one source.");
  if (Array.isArray(input?.sources) && input.sources.length > MAX_SOURCES) {
    errors.push(`A project can contain at most ${MAX_SOURCES} sources.`);
  }

  for (const source of project.sources) {
    if (!source.title) errors.push(`${source.id}: source title is required.`);
    if (source.year !== null && (source.year < 1000 || source.year > 2200)) {
      errors.push(`${source.id}: year must be between 1000 and 2200.`);
    }
  }

  return { valid: errors.length === 0, errors, project };
}

function stem(token) {
  if (token.endsWith("ies") && token.length > 5) return `${token.slice(0, -3)}y`;
  if (token.endsWith("ing") && token.length > 7) return token.slice(0, -3);
  if (token.endsWith("ed") && token.length > 6) return token.slice(0, -2);
  if (token.endsWith("s") && !token.endsWith("ss") && token.length > 5) {
    return token.slice(0, -1);
  }
  return token;
}

function tokenize(value) {
  const matches = text(value, MAX_NOTES)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .match(/[a-z][a-z0-9-]{2,}/g) || [];

  return matches
    .map(stem)
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));
}

function titleCase(value) {
  return value
    .split(/\s+/)
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
    .join(" ");
}

function splitClaims(notes) {
  const chunks = text(notes, MAX_NOTES).match(/[^.!?]+[.!?]?/g) || [];
  const cleaned = chunks
    .map((chunk) => chunk.replace(/\s+/g, " ").trim())
    .filter((chunk) => chunk.length >= 28)
    .slice(0, 5);

  if (!cleaned.length && text(notes, MAX_NOTES)) {
    return [text(notes, 600)];
  }
  return cleaned;
}

function methodTags(source) {
  const haystack = `${source.title} ${source.notes}`.toLowerCase();
  return METHOD_RULES
    .filter(([, terms]) => terms.some((term) => haystack.includes(term)))
    .map(([label]) => label);
}

function sourceLocator(source) {
  if (source.doi) return `https://doi.org/${source.doi}`;
  return source.url || "";
}

function deriveThemes(project, includedSources) {
  const sourceText = new Map(includedSources.map((source) => [
    source.id,
    `${source.title} ${source.notes}`.toLowerCase()
  ]));
  const ruleThemes = THEME_RULES
    .map(([label, terms]) => {
      const sourceIds = includedSources
        .filter((source) => terms.some((term) => sourceText.get(source.id).includes(term)))
        .map((source) => source.id);
      return {
        id: `T-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
        label,
        coverage: sourceIds.length,
        sourceIds,
        strength: sourceIds.length >= 3 ? "broad" : sourceIds.length === 2 ? "emerging" : "thin"
      };
    })
    .filter((theme) => theme.coverage > 0);

  const documentTerms = new Map();
  const globalCounts = new Map();

  for (const source of includedSources) {
    const terms = new Set(tokenize(`${source.title} ${source.notes}`));
    documentTerms.set(source.id, terms);
    for (const term of terms) {
      globalCounts.set(term, (globalCounts.get(term) || 0) + 1);
    }
  }

  const topicTerms = new Set(tokenize(`${project.topic} ${project.researchQuestion}`));
  const ranked = [...globalCounts.entries()]
    .map(([term, coverage]) => ({
      term,
      coverage,
      topicBoost: topicTerms.has(term) ? 2 : 0,
      sourceIds: includedSources
        .filter((source) => documentTerms.get(source.id)?.has(term))
        .map((source) => source.id)
    }))
    .sort((a, b) =>
      (b.coverage + b.topicBoost) - (a.coverage + a.topicBoost)
      || b.coverage - a.coverage
      || a.term.localeCompare(b.term)
    )
    .filter((item) => !ruleThemes.some((theme) =>
      theme.label.toLowerCase().includes(item.term)
    ));

  const fallbackThemes = ranked.map((item) => ({
    id: `T-${item.term}`,
    label: titleCase(item.term),
    coverage: item.coverage,
    sourceIds: item.sourceIds,
    strength: item.coverage >= 3 ? "broad" : item.coverage === 2 ? "emerging" : "thin"
  }));

  const prioritizedRuleThemes = ruleThemes.sort((a, b) =>
    b.coverage - a.coverage
    || a.label.localeCompare(b.label)
  );

  return [...prioritizedRuleThemes, ...fallbackThemes]
    .slice(0, 8);
}

function claimPolarity(claim) {
  const lower = claim.toLowerCase();
  const positive = POSITIVE_TERMS.filter((term) => lower.includes(term)).length;
  const negative = NEGATIVE_TERMS.filter((term) => lower.includes(term)).length;
  if (positive === negative) return "neutral";
  return positive > negative ? "positive" : "negative";
}

function deriveContradictions(ledger, themes) {
  const candidates = [];

  for (const theme of themes) {
    const term = theme.label.toLowerCase();
    const related = ledger.filter((row) =>
      row.claim.toLowerCase().includes(term)
      || row.claim.toLowerCase().includes(stem(term))
    );

    for (let left = 0; left < related.length; left += 1) {
      for (let right = left + 1; right < related.length; right += 1) {
        const first = related[left];
        const second = related[right];
        const firstPolarity = claimPolarity(first.claim);
        const secondPolarity = claimPolarity(second.claim);
        if (
          first.sourceId !== second.sourceId
          && firstPolarity !== "neutral"
          && secondPolarity !== "neutral"
          && firstPolarity !== secondPolarity
        ) {
          candidates.push({
            theme: theme.label,
            sourceIds: [first.sourceId, second.sourceId],
            reason: "The researcher notes use different directional language. Review the original passages before treating this as a contradiction.",
            status: "candidate"
          });
        }
      }
    }
  }

  return candidates.slice(0, 6);
}

function deriveExperts(sources) {
  const authors = new Map();

  for (const source of sources) {
    const credited = new Set();
    for (const author of source.authors) {
      const key = author.toLowerCase();
      if (credited.has(key)) continue;
      credited.add(key);
      const current = authors.get(key) || {
        name: author,
        sourceIds: [],
        latestYear: null
      };
      current.sourceIds.push(source.id);
      if (source.year && (!current.latestYear || source.year > current.latestYear)) {
        current.latestYear = source.year;
      }
      authors.set(key, current);
    }
  }

  return [...authors.values()]
    .map((author) => ({
      ...author,
      evidenceCount: author.sourceIds.length,
      basis: "Authorship metadata in the included corpus",
      caution: "Candidate for exploration only; verify identity, affiliation, relevance, and availability."
    }))
    .sort((a, b) =>
      b.evidenceCount - a.evidenceCount
      || (b.latestYear || 0) - (a.latestYear || 0)
      || a.name.localeCompare(b.name)
    )
    .slice(0, 20);
}

function deriveQualityFlags(sources) {
  const flags = [];

  for (const source of sources) {
    if (!source.doi && !source.url) {
      flags.push({
        severity: "high",
        sourceId: source.id,
        message: "No DOI or stable URL is recorded."
      });
    }
    if (!source.authors.length) {
      flags.push({
        severity: "medium",
        sourceId: source.id,
        message: "Author metadata is missing."
      });
    }
    if (!source.year) {
      flags.push({
        severity: "medium",
        sourceId: source.id,
        message: "Publication year is missing."
      });
    }
    if (!source.venue) {
      flags.push({
        severity: "medium",
        sourceId: source.id,
        message: "Venue or repository is missing."
      });
    }
    if (!source.notes) {
      flags.push({
        severity: "high",
        sourceId: source.id,
        message: "No researcher notes are available for evidence extraction."
      });
    }
    if (source.status !== "metadata_verified") {
      flags.push({
        severity: "medium",
        sourceId: source.id,
        message: "Bibliographic metadata still needs verification."
      });
    }
  }

  return flags;
}

function deriveGaps(themes, sources, methods, qualityFlags) {
  const gaps = [];

  for (const theme of themes.filter((item) => item.strength === "thin").slice(0, 4)) {
    gaps.push({
      type: "thin-evidence",
      label: theme.label,
      sourceIds: theme.sourceIds,
      message: `${theme.label} appears in only one included source. Search for independent or contrasting evidence.`
    });
  }

  const allMethods = new Set(methods.flatMap((item) => item.methods));
  if (allMethods.size <= 1 && sources.length >= 2) {
    gaps.push({
      type: "method-diversity",
      label: "Method diversity",
      sourceIds: sources.map((source) => source.id),
      message: "The supplied notes expose little method diversity. Check whether empirical, qualitative, or review evidence is missing."
    });
  }

  if (qualityFlags.some((flag) => flag.severity === "high")) {
    gaps.push({
      type: "verification",
      label: "Source verification",
      sourceIds: [...new Set(
        qualityFlags.filter((flag) => flag.severity === "high").map((flag) => flag.sourceId)
      )],
      message: "One or more included records cannot support strong synthesis until their locator or notes are completed."
    });
  }

  if (!gaps.length) {
    gaps.push({
      type: "coverage",
      label: "Independent validation",
      sourceIds: sources.map((source) => source.id),
      message: "The metadata baseline is complete. The next gap check should compare full-text evidence, study quality, and independent replication."
    });
  }

  return gaps.slice(0, 8);
}

function deriveExtensionQuestions(gaps, project) {
  return gaps.map((gap, index) => ({
    id: `Q${index + 1}`,
    gap: gap.label,
    question: gap.type === "thin-evidence"
      ? `What recent or independent studies strengthen, challenge, or refine the evidence on ${gap.label.toLowerCase()}?`
      : gap.type === "method-diversity"
        ? `Which research methods are missing from the current evidence base for ${project.topic}?`
        : gap.type === "verification"
          ? "Which included records need full-text or bibliographic verification before synthesis?"
          : `What evidence would change the current interpretation of ${project.topic}?`,
    sourceIds: gap.sourceIds
  }));
}

function deriveOutline(project, themes, sources, methods) {
  const allSourceIds = sources.map((source) => source.id);
  const sections = [
    {
      title: "1. Introduction and review question",
      purpose: `Define ${project.topic} and state the review question without extending beyond the supplied evidence.`,
      sourceIds: allSourceIds
    },
    {
      title: "2. Search, selection, and provenance method",
      purpose: "Document source discovery, cut-off dates, inclusion decisions, verification labels, and review limitations.",
      sourceIds: allSourceIds
    }
  ];

  themes.slice(0, 5).forEach((theme, index) => {
    sections.push({
      title: `${index + 3}. ${theme.label}`,
      purpose: `Compare the supplied evidence for ${theme.label.toLowerCase()}, including limitations and unresolved differences.`,
      sourceIds: theme.sourceIds
    });
  });

  const nextNumber = sections.length + 1;
  sections.push({
    title: `${nextNumber}. Methods and validation comparison`,
    purpose: `Compare visible method labels: ${[...new Set(methods.flatMap((item) => item.methods))].join(", ") || "not yet identified"}.`,
    sourceIds: allSourceIds
  });
  sections.push({
    title: `${nextNumber + 1}. Evidence gaps and survey extension`,
    purpose: "Separate supported updates, candidate leads, contradictions, and missing evidence.",
    sourceIds: allSourceIds
  });
  sections.push({
    title: `${nextNumber + 2}. Conclusion and next review cycle`,
    purpose: "Summarize only reviewed findings and record the next search cut-off and validation tasks.",
    sourceIds: allSourceIds
  });

  return sections;
}

function roundRate(numerator, denominator) {
  if (!denominator) return 0;
  return Math.round((numerator / denominator) * 100);
}

export function analyzeProject(input, options = {}) {
  const validation = validateProject(input);
  if (!validation.valid) {
    const error = new Error("Project validation failed.");
    error.code = "VALIDATION_ERROR";
    error.details = validation.errors;
    throw error;
  }

  const project = validation.project;
  const eligibleSources = project.sources.filter((source) => source.decision !== "excluded");
  const deduplication = deduplicateSources(eligibleSources);
  const includedSources = deduplication.sources;
  const excludedCount = project.sources.length - eligibleSources.length;
  const candidateCount = includedSources.filter((source) => source.decision === "candidate").length;
  const screeningLedger = buildScreeningLedger(project.sources, deduplication.duplicateOf);
  const methodEvidence = includedSources.map((source) => ({
    sourceId: source.id,
    methods: methodTags(source)
  }));

  const evidenceLedger = [];
  for (const source of includedSources) {
    const claims = splitClaims(source.notes);
    claims.forEach((claim, index) => {
      evidenceLedger.push({
        id: `${source.id}-C${index + 1}`,
        sourceId: source.id,
        claim,
        evidenceType: "researcher_note",
        locator: sourceLocator(source),
        sourceStatus: source.status,
        reviewStatus: "human_review_required",
        confidence: source.status === "metadata_verified" ? "unreviewed" : "low"
      });
    });
  }

  const themes = deriveThemes(project, includedSources);
  const qualityFlags = deriveQualityFlags(includedSources);
  const gaps = deriveGaps(themes, includedSources, methodEvidence, qualityFlags);
  for (const group of deduplication.duplicateGroups) {
    qualityFlags.push({
      severity: "high",
      sourceId: group.retainedSourceId,
      message: `Possible duplicate group requires review: ${group.duplicateSourceIds.join(", ")}.`
    });
  }
  const contradictions = deriveContradictions(evidenceLedger, themes);
  const experts = deriveExperts(includedSources);
  const outline = deriveOutline(project, themes, includedSources, methodEvidence);
  const traceableClaims = evidenceLedger.filter((row) => row.sourceId && row.locator).length;
  const metadataFields = includedSources.length * 5;
  const completedMetadataFields = includedSources.reduce((count, source) =>
    count
    + Number(Boolean(source.title))
    + Number(Boolean(source.authors.length))
    + Number(Boolean(source.year))
    + Number(Boolean(source.venue))
    + Number(Boolean(source.doi || source.url)), 0);

  const generatedAt = options.generatedAt
    ? new Date(options.generatedAt).toISOString()
    : new Date().toISOString();

  return {
    reportVersion: "1.0",
    generatedAt,
    project,
    metrics: {
      totalSourceCount: project.sources.length,
      sourceCount: includedSources.length,
      includedSourceCount: includedSources.length - candidateCount,
      candidateSourceCount: candidateCount,
      excludedSourceCount: excludedCount,
      researcherExcludedSourceCount: excludedCount,
      duplicateSourceCount: deduplication.duplicateOf.size,
      claimCount: evidenceLedger.length,
      traceableClaimCount: traceableClaims,
      claimTraceabilityRate: roundRate(traceableClaims, evidenceLedger.length),
      metadataCompletenessRate: roundRate(completedMetadataFields, metadataFields),
      metadataVerifiedCount: includedSources.filter((source) => source.status === "metadata_verified").length,
      uniqueAuthorCount: experts.length
    },
    themes,
    methodEvidence,
    screeningLedger,
    duplicateGroups: deduplication.duplicateGroups,
    evidenceLedger,
    gaps,
    extensionQuestions: deriveExtensionQuestions(gaps, project),
    contradictions,
    experts,
    outline,
    qualityFlags,
    reviewGate: {
      status: qualityFlags.some((flag) => flag.severity === "high")
        ? "blocked"
        : "human_review_required",
      checks: [
        "Open every DOI or URL and confirm the bibliographic record.",
        "Replace note-level claims with page, section, figure, or table locators where possible.",
        "Confirm inclusion decisions against a written search and screening protocol.",
        "Resolve duplicate records using DOI, normalized title, and original bibliographic records.",
        "Review candidate contradictions in the original sources.",
        "Approve source-to-section links before drafting prose.",
        "Disclose model assistance according to venue and institutional rules."
      ]
    }
  };
}
