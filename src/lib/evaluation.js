function safeDivide(numerator, denominator) {
  return denominator ? numerator / denominator : 0;
}

function round(value, places = 4) {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

function stableId(value) {
  return String(value ?? "").trim().toLowerCase();
}

export function evaluateRetrieval({ rankedIds, relevantIds, k = 10 }) {
  if (!Array.isArray(rankedIds) || !Array.isArray(relevantIds)) {
    throw new TypeError("rankedIds and relevantIds must be arrays.");
  }
  if (!Number.isInteger(k) || k <= 0) throw new TypeError("k must be a positive integer.");

  const relevant = new Set(relevantIds.map(stableId).filter(Boolean));
  // Keep the original rank positions. Removing duplicates before truncating
  // would give papers outside the search budget an extra chance to score.
  const ranked = Array.from(rankedIds.slice(0, k), stableId);
  const seen = new Set();
  const hits = ranked.map((id) => {
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return relevant.has(id);
  });
  const hitCount = hits.filter(Boolean).length;
  const firstHit = hits.findIndex(Boolean);

  let averagePrecision = 0;
  let runningHits = 0;
  hits.forEach((hit, index) => {
    if (hit) {
      runningHits += 1;
      averagePrecision += runningHits / (index + 1);
    }
  });
  averagePrecision = safeDivide(averagePrecision, Math.min(relevant.size, k));

  let dcg = 0;
  hits.forEach((hit, index) => {
    if (hit) dcg += 1 / Math.log2(index + 2);
  });
  let idealDcg = 0;
  for (let index = 0; index < Math.min(relevant.size, k); index += 1) {
    idealDcg += 1 / Math.log2(index + 2);
  }

  return {
    k,
    retrievedCount: ranked.length,
    relevantCount: relevant.size,
    hitCount,
    precisionAtK: round(safeDivide(hitCount, k)),
    recallAtK: round(safeDivide(hitCount, relevant.size)),
    reciprocalRank: firstHit === -1 ? 0 : round(1 / (firstHit + 1)),
    averagePrecisionAtK: round(averagePrecision),
    ndcgAtK: round(safeDivide(dcg, idealDcg)),
    rankedIds: ranked
  };
}

export function evaluateMetadata(records, requiredFields = ["title", "authors", "year", "locator"]) {
  const total = records.length * requiredFields.length;
  const complete = records.reduce((count, record) => count + requiredFields.reduce((subtotal, field) => {
    const value = record?.[field];
    return subtotal + Number(Array.isArray(value) ? value.length > 0 : Boolean(value));
  }, 0), 0);
  return { complete, total, completenessRate: round(safeDivide(complete, total)) };
}

export function evaluateScreening({ predictedIncludedIds, goldIncludedIds }) {
  const predicted = new Set(predictedIncludedIds.map(stableId).filter(Boolean));
  const gold = new Set(goldIncludedIds.map(stableId).filter(Boolean));
  const truePositive = [...predicted].filter((id) => gold.has(id)).length;
  const falsePositive = predicted.size - truePositive;
  const falseNegative = gold.size - truePositive;
  return {
    truePositive,
    falsePositive,
    falseNegative,
    precision: round(safeDivide(truePositive, truePositive + falsePositive)),
    recall: round(safeDivide(truePositive, truePositive + falseNegative)),
    f1: round(safeDivide(2 * truePositive, (2 * truePositive) + falsePositive + falseNegative))
  };
}
