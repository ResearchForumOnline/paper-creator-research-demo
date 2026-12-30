const STORAGE_KEY = "paper-creator-research-demo-v1";

const state = {
  project: blankProject(),
  report: null,
  activeView: "evidence",
  busy: false
};

const elements = {
  title: document.querySelector("#project-title"),
  topic: document.querySelector("#project-topic"),
  question: document.querySelector("#research-question"),
  mode: document.querySelector("#project-mode"),
  sourceList: document.querySelector("#source-list"),
  sourceCount: document.querySelector("#source-count"),
  loadDemo: document.querySelector("#load-demo"),
  importProject: document.querySelector("#import-project"),
  fileInput: document.querySelector("#project-file"),
  addSource: document.querySelector("#add-source"),
  clearProject: document.querySelector("#clear-project"),
  runAnalysis: document.querySelector("#run-analysis"),
  exportMarkdown: document.querySelector("#export-markdown"),
  exportJson: document.querySelector("#export-json"),
  systemState: document.querySelector("#system-state"),
  emptyState: document.querySelector("#empty-state"),
  report: document.querySelector("#report"),
  reportMode: document.querySelector("#report-mode"),
  reportTitle: document.querySelector("#report-title"),
  reportQuestion: document.querySelector("#report-question"),
  reviewState: document.querySelector("#review-state"),
  metricGrid: document.querySelector("#metric-grid"),
  themeMap: document.querySelector("#theme-map"),
  ledgerBody: document.querySelector("#ledger-body"),
  gapList: document.querySelector("#gap-list"),
  questionList: document.querySelector("#question-list"),
  expertBody: document.querySelector("#expert-body"),
  contradictionList: document.querySelector("#contradiction-list"),
  outlineList: document.querySelector("#outline-list"),
  flagList: document.querySelector("#flag-list"),
  checkList: document.querySelector("#check-list"),
  toast: document.querySelector("#toast")
};

let toastTimer;

function blankProject() {
  return {
    schemaVersion: "1.0",
    title: "",
    topic: "",
    researchQuestion: "",
    mode: "survey-expansion",
    sources: []
  };
}

function node(tag, className, content) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (content !== undefined) item.textContent = String(content);
  return item;
}

function sourceIdForNewRecord() {
  const used = new Set(state.project.sources.map((source) => source.id));
  let index = state.project.sources.length + 1;
  while (used.has(`S${index}`)) index += 1;
  return `S${index}`;
}

function normalizeForEditor(input) {
  const sources = Array.isArray(input?.sources) ? input.sources.slice(0, 50) : [];
  return {
    schemaVersion: "1.0",
    title: String(input?.title ?? "").slice(0, 300),
    topic: String(input?.topic ?? "").slice(0, 500),
    researchQuestion: String(input?.researchQuestion ?? "").slice(0, 1500),
    mode: input?.mode === "topic-expert" ? "topic-expert" : "survey-expansion",
    sources: sources.map((source, index) => ({
      id: String(source?.id || `S${index + 1}`).slice(0, 80),
      title: String(source?.title ?? "").slice(0, 500),
      authors: Array.isArray(source?.authors)
        ? source.authors.map(String).slice(0, 60)
        : String(source?.authors ?? "").split(/[,;\n]/).map((item) => item.trim()).filter(Boolean),
      year: source?.year || "",
      venue: String(source?.venue ?? "").slice(0, 300),
      doi: String(source?.doi ?? "").slice(0, 300),
      url: String(source?.url ?? "").slice(0, 1000),
      status: ["metadata_verified", "candidate", "unverified"].includes(source?.status)
        ? source.status
        : "candidate",
      decision: ["included", "candidate", "excluded"].includes(source?.decision)
        ? source.decision
        : "candidate",
      notes: String(source?.notes ?? "").slice(0, 30000)
    }))
  };
}

function saveLocalProject() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.project));
}

function syncScopeFromInputs() {
  state.project.title = elements.title.value;
  state.project.topic = elements.topic.value;
  state.project.researchQuestion = elements.question.value;
  state.project.mode = elements.mode.value;
  saveLocalProject();
}

function setScopeInputs() {
  elements.title.value = state.project.title;
  elements.topic.value = state.project.topic;
  elements.question.value = state.project.researchQuestion;
  elements.mode.value = state.project.mode;
}

function createField(labelText, control) {
  const label = node("label");
  label.append(node("span", "", labelText), control);
  return label;
}

function inputControl(value, options = {}) {
  const input = document.createElement("input");
  input.value = value ?? "";
  if (options.type) input.type = options.type;
  if (options.maxLength) input.maxLength = options.maxLength;
  if (options.placeholder) input.placeholder = options.placeholder;
  return input;
}

function selectControl(value, options) {
  const select = document.createElement("select");
  for (const option of options) {
    const item = document.createElement("option");
    item.value = option.value;
    item.textContent = option.label;
    select.append(item);
  }
  select.value = value;
  return select;
}

function bindSourceControl(control, source, key, transform = (value) => value) {
  control.addEventListener("input", () => {
    source[key] = transform(control.value);
    saveLocalProject();
  });
}

function renderSources() {
  elements.sourceList.replaceChildren();
  elements.sourceCount.textContent = String(state.project.sources.length);

  if (!state.project.sources.length) {
    const empty = node("div", "item warning");
    empty.append(
      node("strong", "", "No sources yet"),
      node("span", "", "Add a paper record or load the verified three-paper demo.")
    );
    elements.sourceList.append(empty);
    return;
  }

  state.project.sources.forEach((source, index) => {
    const details = node("details", "source-card");
    details.open = !source.title && index === state.project.sources.length - 1;
    const summary = node("summary", "source-summary");
    const idBadge = node("span", "source-id", source.id);
    const preview = node("span", "source-title-preview");
    const previewTitle = node("strong", "", source.title || "Untitled source");
    const previewMeta = node(
      "small",
      "",
      [source.year, source.venue, source.decision].filter(Boolean).join(" / ") || "Metadata required"
    );
    preview.append(previewTitle, previewMeta);
    summary.append(idBadge, preview, node("span", "source-chevron", ">"));

    const fields = node("div", "source-fields");
    const titleInput = inputControl(source.title, { maxLength: 500 });
    bindSourceControl(titleInput, source, "title");
    titleInput.addEventListener("input", () => {
      previewTitle.textContent = titleInput.value || "Untitled source";
    });

    const authorsInput = inputControl(source.authors.join(", "), {
      maxLength: 4000,
      placeholder: "Comma-separated authors"
    });
    bindSourceControl(authorsInput, source, "authors", (value) =>
      value.split(/[,;\n]/).map((item) => item.trim()).filter(Boolean).slice(0, 60)
    );

    const yearInput = inputControl(source.year, { type: "number" });
    yearInput.min = "1000";
    yearInput.max = "2200";
    bindSourceControl(yearInput, source, "year", (value) => value ? Number(value) : "");

    const venueInput = inputControl(source.venue, { maxLength: 300 });
    bindSourceControl(venueInput, source, "venue");

    const doiInput = inputControl(source.doi, {
      maxLength: 300,
      placeholder: "10.xxxx/example"
    });
    bindSourceControl(doiInput, source, "doi");

    const urlInput = inputControl(source.url, {
      type: "url",
      maxLength: 1000,
      placeholder: "https://..."
    });
    bindSourceControl(urlInput, source, "url");

    const statusSelect = selectControl(source.status, [
      { value: "metadata_verified", label: "Metadata verified" },
      { value: "candidate", label: "Candidate" },
      { value: "unverified", label: "Unverified" }
    ]);
    bindSourceControl(statusSelect, source, "status");

    const decisionSelect = selectControl(source.decision, [
      { value: "included", label: "Included" },
      { value: "candidate", label: "Candidate" },
      { value: "excluded", label: "Excluded" }
    ]);
    bindSourceControl(decisionSelect, source, "decision");
    decisionSelect.addEventListener("input", () => {
      previewMeta.textContent = [source.year, source.venue, decisionSelect.value]
        .filter(Boolean)
        .join(" / ");
    });

    const notes = document.createElement("textarea");
    notes.value = source.notes;
    notes.maxLength = 30000;
    notes.placeholder = "Write a concise paraphrase and record limitations. Add page or section locators when available.";
    bindSourceControl(notes, source, "notes");

    const metadataGrid = node("div", "field-grid");
    metadataGrid.append(
      createField("Year", yearInput),
      createField("Venue or repository", venueInput)
    );

    const locatorGrid = node("div", "field-grid");
    locatorGrid.append(
      createField("DOI", doiInput),
      createField("Stable URL", urlInput)
    );

    const statusGrid = node("div", "field-grid");
    statusGrid.append(
      createField("Verification", statusSelect),
      createField("Screening decision", decisionSelect)
    );

    const actions = node("div", "field-actions");
    const remove = node("button", "danger-button", "Remove source");
    remove.type = "button";
    remove.addEventListener("click", () => {
      state.project.sources.splice(index, 1);
      state.report = null;
      saveLocalProject();
      renderSources();
      showEmptyState();
      showToast(`${source.id} removed from this local project.`);
    });
    actions.append(remove);

    fields.append(
      createField("Paper title", titleInput),
      createField("Authors", authorsInput),
      metadataGrid,
      locatorGrid,
      statusGrid,
      createField("Researcher notes", notes),
      actions
    );

    details.append(summary, fields);
    elements.sourceList.append(details);
  });
}

function loadProject(project, message) {
  state.project = normalizeForEditor(project);
  state.report = null;
  setScopeInputs();
  renderSources();
  saveLocalProject();
  showEmptyState();
  if (message) showToast(message);
}

async function api(path, options = {}) {
  const response = await fetch(path, options);
  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json")
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const detail = Array.isArray(payload?.details) ? ` ${payload.details.join(" ")}` : "";
    throw new Error(`${payload?.error || `Request failed with HTTP ${response.status}.`}${detail}`);
  }
  return payload;
}

async function loadDemo(showMessage = true) {
  setBusy(true, "Loading source metadata");
  try {
    const payload = await api("/api/demo");
    loadProject(
      payload.project,
      showMessage ? "Verified metadata demo loaded. Run the evidence baseline when ready." : ""
    );
  } catch (error) {
    showToast(error.message, true);
  } finally {
    setBusy(false);
  }
}

function setBusy(busy, label = "Working") {
  state.busy = busy;
  elements.runAnalysis.disabled = busy;
  elements.loadDemo.disabled = busy;
  elements.importProject.disabled = busy;
  elements.runAnalysis.textContent = busy ? label : "Run evidence baseline";
  elements.systemState.lastChild.textContent = busy ? ` ${label}` : " Local baseline ready";
}

async function runAnalysis() {
  syncScopeFromInputs();
  setBusy(true, "Building evidence report");
  try {
    const payload = await api("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ project: state.project })
    });
    state.report = payload.report;
    state.project = normalizeForEditor(payload.report.project);
    setScopeInputs();
    renderSources();
    saveLocalProject();
    renderReport();
    showToast("Evidence report built. Human review is still required.");
  } catch (error) {
    showToast(error.message, true);
  } finally {
    setBusy(false);
  }
}

function metric(label, value) {
  const item = node("div", "metric");
  item.append(node("strong", "", value), node("span", "", label));
  return item;
}

function renderMetrics(report) {
  elements.metricGrid.replaceChildren(
    metric("Included after screening", report.metrics.includedSourceCount),
    metric("Candidates retained", report.metrics.candidateSourceCount),
    metric("Researcher exclusions", report.metrics.excludedSourceCount),
    metric("Duplicates withheld", report.metrics.duplicateSourceCount || 0),
    metric("Candidate claims", report.metrics.claimCount),
    metric("Claim traceability", `${report.metrics.claimTraceabilityRate}%`),
    metric("Metadata complete", `${report.metrics.metadataCompletenessRate}%`),
    metric("Unique authors", report.metrics.uniqueAuthorCount)
  );
}

function renderThemes(report) {
  elements.themeMap.replaceChildren();
  const max = Math.max(1, report.metrics.sourceCount);

  for (const theme of report.themes) {
    const row = node("div", "theme-row");
    row.dataset.strength = theme.strength;
    const label = node("div", "theme-label");
    label.append(
      node("strong", "", theme.label),
      node("small", "", `${theme.coverage} of ${max} sources / ${theme.strength}`)
    );
    const progress = node("progress", "theme-progress");
    progress.max = max;
    progress.value = theme.coverage;
    progress.setAttribute("aria-label", `${theme.label}: ${theme.coverage} of ${max} sources`);
    const pills = node("div", "source-pills");
    theme.sourceIds.forEach((sourceId) => pills.append(node("span", "source-pill", sourceId)));
    row.append(label, progress, pills);
    elements.themeMap.append(row);
  }
}

function appendCell(row, content, className) {
  const cell = node("td", className, content);
  row.append(cell);
  return cell;
}

function renderLedger(report) {
  elements.ledgerBody.replaceChildren();
  const sourceMap = new Map(report.project.sources.map((source) => [source.id, source]));

  for (const entry of report.evidenceLedger) {
    const row = document.createElement("tr");
    appendCell(row, entry.id);
    const source = sourceMap.get(entry.sourceId);
    appendCell(row, source ? `${entry.sourceId} / ${source.title}` : entry.sourceId);
    appendCell(row, entry.claim);
    const locatorCell = appendCell(row, "");
    if (entry.locator) {
      const link = node("a", "", "Open source");
      link.href = entry.locator;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      locatorCell.append(link);
    } else {
      locatorCell.textContent = "Missing";
    }
    const reviewCell = appendCell(row, "");
    reviewCell.append(node("span", "status-label", "Human review"));
    elements.ledgerBody.append(row);
  }
}

function renderItemList(target, items, formatter, emptyText) {
  target.replaceChildren();
  if (!items.length) {
    const empty = node("div", "item");
    empty.append(node("strong", "", emptyText), node("span", "", "No additional baseline item was generated."));
    target.append(empty);
    return;
  }

  items.forEach((item) => {
    const formatted = formatter(item);
    const wrapper = node("div", `item ${formatted.className || ""}`.trim());
    wrapper.append(
      node("strong", "", formatted.title),
      node("span", "", formatted.body)
    );
    target.append(wrapper);
  });
}

function renderSurvey(report) {
  renderItemList(
    elements.gapList,
    report.gaps,
    (gap) => ({
      className: gap.type === "verification" ? "danger" : "warning",
      title: gap.label,
      body: `${gap.message} Evidence: ${gap.sourceIds.join(", ") || "none yet"}.`
    }),
    "No metadata-level gap"
  );

  elements.questionList.replaceChildren();
  report.extensionQuestions.forEach((item) => {
    const row = node("li", "", item.question);
    row.title = `Starting evidence: ${item.sourceIds.join(", ") || "none"}`;
    elements.questionList.append(row);
  });

  elements.expertBody.replaceChildren();
  report.experts.forEach((expert) => {
    const row = document.createElement("tr");
    appendCell(row, expert.name);
    appendCell(row, `${expert.evidenceCount} source(s): ${expert.sourceIds.join(", ")}`);
    appendCell(row, expert.latestYear || "Unknown");
    appendCell(row, `${expert.basis}. ${expert.caution}`);
    elements.expertBody.append(row);
  });

  renderItemList(
    elements.contradictionList,
    report.contradictions,
    (item) => ({
      className: "warning",
      title: `${item.theme} / candidate only`,
      body: `${item.reason} Evidence: ${item.sourceIds.join(", ")}.`
    }),
    "No directional contradiction candidate"
  );
}

function renderOutline(report) {
  elements.outlineList.replaceChildren();
  report.outline.forEach((section, index) => {
    const item = node("article", "outline-item");
    const number = node("span", "outline-node", String(index + 1).padStart(2, "0"));
    const copy = node("div", "outline-copy");
    copy.append(node("strong", "", section.title), node("p", "", section.purpose));
    const sourceIds = node(
      "span",
      "outline-sources",
      `Review: ${section.sourceIds.join(", ") || "no linked source"}`
    );
    item.append(number, copy, sourceIds);
    elements.outlineList.append(item);
  });
}

function renderReview(report) {
  renderItemList(
    elements.flagList,
    report.qualityFlags,
    (flag) => ({
      className: flag.severity === "high" ? "danger" : "warning",
      title: `${flag.sourceId} / ${flag.severity}`,
      body: flag.message
    }),
    "No metadata-level flags"
  );

  elements.checkList.replaceChildren();
  report.reviewGate.checks.forEach((check) => {
    elements.checkList.append(node("li", "", check));
  });
}

function renderReport() {
  if (!state.report) {
    showEmptyState();
    return;
  }

  const report = state.report;
  elements.emptyState.hidden = true;
  elements.report.hidden = false;
  elements.exportMarkdown.disabled = false;
  elements.reportMode.textContent = report.project.mode.replace("-", " ");
  elements.reportTitle.textContent = report.project.title;
  elements.reportQuestion.textContent = report.project.researchQuestion;
  elements.reviewState.textContent = report.reviewGate.status.replaceAll("_", " ");
  elements.reviewState.classList.toggle("blocked", report.reviewGate.status === "blocked");

  renderMetrics(report);
  renderThemes(report);
  renderLedger(report);
  renderSurvey(report);
  renderOutline(report);
  renderReview(report);
  switchView(state.activeView);
}

function showEmptyState() {
  elements.emptyState.hidden = false;
  elements.report.hidden = true;
  elements.exportMarkdown.disabled = true;
}

function switchView(view) {
  state.activeView = view;
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.view === view);
  });
  document.querySelectorAll("[data-report-view]").forEach((panel) => {
    panel.hidden = panel.dataset.reportView !== view;
    panel.classList.toggle("active", panel.dataset.reportView === view);
  });
}

function safeFilename(value) {
  const filename = String(value || "paper-creator-project")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return filename || "paper-creator-project";
}

function downloadBlob(body, filename, type) {
  const blob = new Blob([body], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

async function exportMarkdown() {
  if (!state.report) return;
  try {
    const markdown = await api("/api/export/markdown", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ report: state.report })
    });
    downloadBlob(
      markdown,
      `${safeFilename(state.project.title)}-evidence-report.md`,
      "text/markdown;charset=utf-8"
    );
    showToast("Markdown evidence report exported.");
  } catch (error) {
    showToast(error.message, true);
  }
}

function exportJson() {
  syncScopeFromInputs();
  downloadBlob(
    JSON.stringify(state.project, null, 2),
    `${safeFilename(state.project.title)}.paper-creator.json`,
    "application/json;charset=utf-8"
  );
  showToast("Portable project JSON exported.");
}

async function importFile(file) {
  if (!file) return;
  try {
    if (file.size > 1_000_000) throw new Error("Project JSON must be smaller than 1 MB.");
    const parsed = JSON.parse(await file.text());
    const project = parsed.project || parsed;
    loadProject(project, "Project imported locally. Run the evidence baseline to validate it.");
  } catch (error) {
    showToast(`Import failed: ${error.message}`, true);
  } finally {
    elements.fileInput.value = "";
  }
}

function showToast(message, isError = false) {
  clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.toggle("error", isError);
  elements.toast.hidden = false;
  toastTimer = setTimeout(() => {
    elements.toast.hidden = true;
  }, isError ? 7000 : 4200);
}

function addSource() {
  const id = sourceIdForNewRecord();
  state.project.sources.push({
    id,
    title: "",
    authors: [],
    year: "",
    venue: "",
    doi: "",
    url: "",
    status: "candidate",
    decision: "candidate",
    notes: ""
  });
  state.report = null;
  saveLocalProject();
  renderSources();
  showEmptyState();
  const cards = elements.sourceList.querySelectorAll("details");
  const last = cards[cards.length - 1];
  if (last) {
    last.open = true;
    last.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

function clearProject() {
  const confirmed = window.confirm("Clear this project from the browser? Export JSON first if you need a recovery copy.");
  if (!confirmed) return;
  localStorage.removeItem(STORAGE_KEY);
  loadProject(blankProject(), "Local project cleared.");
}

function bindEvents() {
  [elements.title, elements.topic, elements.question, elements.mode].forEach((control) => {
    control.addEventListener("input", syncScopeFromInputs);
  });
  elements.loadDemo.addEventListener("click", () => loadDemo(true));
  elements.importProject.addEventListener("click", () => elements.fileInput.click());
  elements.fileInput.addEventListener("change", () => importFile(elements.fileInput.files?.[0]));
  elements.addSource.addEventListener("click", addSource);
  elements.clearProject.addEventListener("click", clearProject);
  elements.runAnalysis.addEventListener("click", runAnalysis);
  elements.exportMarkdown.addEventListener("click", exportMarkdown);
  elements.exportJson.addEventListener("click", exportJson);
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => switchView(tab.dataset.view));
  });
}

async function initialize() {
  bindEvents();
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      loadProject(JSON.parse(saved));
      return;
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }
  await loadDemo(false);
}

initialize();
