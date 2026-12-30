const TITLE_STOP_WORDS = new Set(["a", "an", "and", "for", "in", "of", "on", "the", "to"]);

export function canonicalDoi(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//, "")
    .replace(/^doi:\s*/, "")
    .replace(/[\s.,;]+$/, "");
}

export function canonicalTitle(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(/\s+/)
    .filter((token) => token && !TITLE_STOP_WORDS.has(token))
    .join(" ");
}

function sourceDoi(source) {
  // Ignore placeholder text in an identifier field. A DOI resolver URL
  // can also supply identity when a bibliography omits the DOI column.
  const doi = canonicalDoi(source.doi);
  if (/^10\.\d{4,9}\/\S+$/.test(doi)) return doi;
  if (!/^https?:\/\/(?:dx\.)?doi\.org\//i.test(source.url ?? "")) return "";
  const fromUrl = canonicalDoi(source.url.split(/[?#]/, 1)[0]);
  return /^10\.\d{4,9}\/\S+$/.test(fromUrl) ? fromUrl : "";
}

function titleKey(source) {
  const title = canonicalTitle(source.title);
  const year = Number.isInteger(source.year) ? source.year : "unknown";
  return title ? "title:" + title + "|year:" + year : "id:" + source.id;
}

function sourceScore(source) {
  // A candidate cannot displace a researcher inclusion. Within one decision,
  // retain usable notes before using metadata completeness as a tie-break.
  return Number(source.decision === "included") * 400
    + Number(Boolean(source.notes)) * 200
    + Number(source.status === "metadata_verified") * 100
    + Number(Boolean(sourceDoi(source))) * 10
    + Number(Boolean(source.url)) * 5
    + Number(Boolean(source.year))
    + Number(Boolean(source.venue))
    + Math.min(source.authors?.length ?? 0, 5);
}

export function deduplicateSources(sources) {
  // Index every eligible DOI first so results never depend on input order.
  // A title-only record must not bridge two distinct DOI groups.
  const byTitle = new Map();
  const indexed = sources.map((source) => {
    const doi = sourceDoi(source);
    const title = titleKey(source);
    if (doi && Number.isInteger(source.year)) {
      if (!byTitle.has(title)) byTitle.set(title, new Set());
      byTitle.get(title).add(doi);
    }
    return { source, title, doi };
  });
  const groups = new Map();
  for (const { source, title, doi } of indexed) {
    const matches = byTitle.get(title);
    const identity = doi || (matches?.size === 1 ? [...matches][0] : "");
    const key = identity ? "doi:" + identity : title;
    const current = groups.get(key) || [];
    current.push(source);
    groups.set(key, current);
  }

  const retained = [];
  const duplicateGroups = [];
  const duplicateOf = new Map();

  for (const [key, group] of groups) {
    const ranked = [...group].sort((left, right) =>
      sourceScore(right) - sourceScore(left) || (left.id < right.id ? -1 : left.id > right.id ? 1 : 0)
    );
    const winner = ranked[0];
    retained.push(winner);
    if (ranked.length > 1) {
      const duplicates = ranked.slice(1).map((source) => source.id);
      duplicates.forEach((id) => duplicateOf.set(id, winner.id));
      duplicateGroups.push({ key, retainedSourceId: winner.id, duplicateSourceIds: duplicates });
    }
  }

  return {
    sources: retained,
    duplicateGroups: duplicateGroups.sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0),
    duplicateOf
  };
}

export function buildScreeningLedger(sources, duplicateOf = new Map()) {
  return sources.map((source) => ({
    sourceId: source.id,
    originalDecision: source.decision,
    decision: duplicateOf.has(source.id) ? "duplicate" : source.decision,
    duplicateOf: duplicateOf.get(source.id) || null,
    reason: duplicateOf.has(source.id)
      ? "Canonical DOI or normalized title matches the retained record."
      : source.decision === "excluded"
        ? "Excluded by the researcher; record a protocol-specific reason before publication."
        : source.decision === "included"
          ? "Included by researcher decision; human verification remains required."
          : "Awaiting title/abstract screening.",
    evidenceAccess: source.notes ? "researcher_notes" : "metadata_only",
    reviewStatus: "human_review_required"
  }));
}

export function planRetrievalWave({
  tasks,
  remainingGlobalSteps,
  perAgentRemaining = {},
  exhaustedSignatures = []
}) {
  if (!Number.isInteger(remainingGlobalSteps) || remainingGlobalSteps < 0) {
    throw new TypeError("remainingGlobalSteps must be a non-negative integer.");
  }
  if (!Array.isArray(tasks)) throw new TypeError("tasks must be an array.");

  const seenAgents = new Set();
  const exhausted = new Set(exhaustedSignatures.map((item) => String(item).trim()).filter(Boolean));
  const accepted = [];
  const rejected = [];

  for (const task of tasks) {
    const agent = String(task?.agent ?? "").trim();
    const signature = String(task?.signature ?? "").trim();
    let reason = "";
    if (!agent || !signature) reason = "invalid_task";
    else if (seenAgents.has(agent)) reason = "duplicate_agent";
    else if (exhausted.has(signature)) reason = "exhausted_signature";
    else if (!Number.isInteger(perAgentRemaining[agent]) || perAgentRemaining[agent] <= 0) {
      reason = "agent_budget_exhausted";
    } else if (accepted.length >= remainingGlobalSteps) reason = "global_budget_exhausted";

    if (reason) rejected.push({ task, reason });
    else {
      accepted.push({ ...task, agent, signature });
      seenAgents.add(agent);
    }
  }

  return { accepted, rejected, stop: accepted.length === 0 };
}
