import {
  canonical,
  inspectPair,
  priority,
  chooseArm,
  budgetRow,
  decodeStudy,
} from "./math.mjs";

const $ = (id) => document.getElementById(id);
const methods = {
  evidence_gap: "Evidence gap",
  support_only: "Support only",
  disagreement_only: "Disagreement only",
  hash_only: "Neutral hash order",
};
const colors = {
  evidence_gap: "--ink",
  support_only: "--accent",
  disagreement_only: "--good",
  hash_only: "--muted",
};
const policies = {
  cad_all: "CAD all",
  ordinary_all: "Ordinary all",
  agreement_only: "Agreement only",
  cad_mentioned_only: "CAD mentioned",
  exclusive_mention: "Agreement or exclusive mention",
  all_abstain: "All abstain",
};
const examples = {
  negation: {
    passage:
      "The meeting record does not name Mira as project lead. It names Jonah as the lead.",
    ordinary: "Mira",
    cad: "Mira",
    note: "Authored example: both answers are mentioned and agree, even though the passage rejects the claim. Surface checks cannot resolve this.",
  },
  exclusive: {
    passage:
      "The revised fictional register lists Aster as the current project site. The old site is no longer named in this register.",
    ordinary: "Briar",
    cad: "Aster",
    note: "Authored example: only one answer appears. This is a reason to inspect that answer, not proof that the register is reliable.",
  },
  continuation: {
    passage:
      "The fictional launch brief lists a budget of 42 units. The engineering team meets on Friday.",
    ordinary: "The engineering team meets on Friday",
    cad: "The fictional launch brief lists",
    note: "Authored example: these strings continue the passage instead of answering a budget question. A literal mention is still not an answer-quality judgment.",
  },
};
let data;
const state = {
  view: "budget",
  budgetIndex: 4,
  difference: false,
  caseStart: 0,
  selected: null,
  traceStep: 0,
};
const storageKey = "context-checkpoint-review-v1";
const fetchedSources = new Map();
let sourceController = null;
let fetchedCase = null;
let sourceMessage = "";
let sourceLoading = false;
let timer = null,
  editSnapshot = null;
const history = [];
const fields = ["passage", "ordinary", "cad", "decision", "notes"];

function node(tag, text, cls) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = String(text);
  if (cls) element.className = cls;
  return element;
}
function table(id, headings, rows) {
  const result = node("table"),
    head = node("thead"),
    body = node("tbody"),
    header = node("tr");
  for (const title of headings) {
    const cell = node("th", title);
    cell.scope = "col";
    header.append(cell);
  }
  head.append(header);
  for (const values of rows) {
    const row = node("tr");
    for (const value of values) row.append(node("td", value));
    body.append(row);
  }
  result.append(head, body);
  $(id).replaceChildren(result);
}
function svg(id, height) {
  const host = $(id),
    width = Math.max(320, host.clientWidth);
  const element = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  element.setAttribute("viewBox", `0 0 ${width} ${height}`);
  element.setAttribute("aria-hidden", "true");
  host.replaceChildren(element);
  return { element, width, height };
}
function shape(parent, type, attributes, text) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", type);
  for (const [key, value] of Object.entries(attributes))
    element.setAttribute(key, value);
  if (text !== undefined) element.textContent = text;
  parent.append(element);
  return element;
}
const rational = (text) =>
  text.includes("/")
    ? text
        .split("/")
        .map(Number)
        .reduce((a, b) => a / b)
    : Number(text);
const budgets = () =>
  [...new Set(data.curves.map((row) => row.budget))].sort((a, b) => a - b);

function renderBudget() {
  const checkpoints = budgets(),
    budget = checkpoints[state.budgetIndex];
  $("budget-value").textContent = `${budget.toLocaleString()} of 3,999 cases`;
  $("budget").setAttribute(
    "aria-valuetext",
    `${budget} cases, checkpoint ${state.budgetIndex + 1} of seven`,
  );
  const selected = Object.keys(methods).map((key) =>
    budgetRow(data.curves, key, budget),
  );
  const baseline = budgetRow(
    data.curves,
    "support_only",
    budget,
  ).captured_cad_misses;
  const difference = selected[0].captured_cad_misses - baseline;
  $("budget-result").textContent =
    `${methods.evidence_gap}: ${selected[0].captured_cad_misses} normalized-answer misses selected; ${difference >= 0 ? "+" : ""}${difference} versus support only. These answers have not been corrected.`;
  table(
    "budget-table",
    ["Queue", "Reviewed", "CAD misses selected", "CAD matches selected"],
    selected.map((row) => [
      methods[row.method],
      row.budget,
      row.captured_cad_misses,
      row.selected_cad_matches,
    ]),
  );
  const random = selected[0].uniform_random_expected_misses;
  const expected = node(
    "p",
    `Uniform-random expected misses: ${random} (${rational(random).toFixed(2)}).`,
    "small",
  );
  $("budget-table").append(expected);
  const all = checkpoints.map((b) => [
    b,
    ...Object.keys(methods).map(
      (key) => budgetRow(data.curves, key, b).captured_cad_misses,
    ),
  ]);
  table("all-checkpoints", ["Reviewed", ...Object.values(methods)], all);
  table(
    "policies",
    ["Policy", "Accepted", "Matches", "Misses", "Abstained"],
    Object.entries(data.summary.selective_policies).map(([key, row]) => [
      policies[key],
      row.accepted,
      row.correct,
      row.misses,
      row.abstained,
    ]),
  );
  $("budget-methods").replaceChildren(
    ...Object.entries(methods).map(([key, name]) => {
      const legend = node("span"),
        mark = node("i", undefined, "swatch");
      mark.style.background = `var(${colors[key]})`;
      legend.append(mark, node("span", name));
      return legend;
    }),
  );
  const { element, width, height } = svg("budget-chart", 286);
  const left = 50,
    right = width - 20,
    top = 32,
    bottom = height - 44;
  const value = (row) =>
    row.captured_cad_misses -
    (state.difference
      ? budgetRow(data.curves, "support_only", row.budget).captured_cad_misses
      : 0);
  const values = data.curves.map(value);
  const extent = Math.max(1, ...values.map(Math.abs));
  const minimum = state.difference ? -extent : 0,
    maximum = state.difference
      ? extent
      : data.summary.primary.evidence_gap.total_cad_misses;
  const x = (b) => left + (b / 3999) * (right - left),
    y = (amount) =>
      bottom - ((amount - minimum) / (maximum - minimum)) * (bottom - top);
  for (const v of [minimum, (minimum + maximum) / 2, maximum]) {
    shape(element, "line", {
      x1: left,
      x2: right,
      y1: y(v),
      y2: y(v),
      stroke: "var(--line)",
      "stroke-width": 0.6,
    });
    shape(
      element,
      "text",
      {
        x: left - 9,
        y: y(v) + 4,
        "text-anchor": "end",
        fill: "var(--muted)",
        "font-size": 12,
      },
      Number.isInteger(v) ? v : v.toFixed(1),
    );
  }
  for (const b of [0, 800, 3999])
    shape(
      element,
      "text",
      {
        x: x(b),
        y: bottom + 24,
        "text-anchor": b === 3999 ? "end" : b === 0 ? "start" : "middle",
        fill: "var(--muted)",
        "font-size": 12,
      },
      b.toLocaleString(),
    );
  shape(
    element,
    "text",
    { x: left, y: 15, fill: "var(--muted)", "font-size": 12 },
    state.difference
      ? "Difference from support-only count"
      : "Captured normalized-answer misses",
  );
  shape(element, "line", {
    x1: x(budget),
    x2: x(budget),
    y1: top,
    y2: bottom,
    stroke: "var(--line)",
    "stroke-dasharray": "3 5",
  });
  Object.keys(methods).forEach((key, index) => {
    const rows = data.curves.filter((row) => row.method === key);
    shape(element, "polyline", {
      points: rows.map((row) => `${x(row.budget)},${y(value(row))}`).join(" "),
      fill: "none",
      stroke: `var(${colors[key]})`,
      "stroke-width": 2,
      "stroke-dasharray":
        index === 0 ? "none" : `${9 - index * 2} ${3 + index}`,
    });
    for (const row of rows)
      shape(element, "circle", {
        cx: x(row.budget),
        cy: y(value(row)),
        r: 6 - index,
        fill: "var(--paper)",
        stroke: `var(${colors[key]})`,
        "stroke-width": 1.5,
      });
  });
}

function filteredCases() {
  const query = $("case-query").value.trim();
  if (query && !/^\d+$/.test(query))
    throw new Error("Enter a whole case ID, or clear the search.");
  const filter = $("case-filter").value,
    method = $("case-order").value;
  return data.cases
    .filter(
      (row) =>
        (!query || row.id === Number(query)) &&
        {
          all: true,
          cad_match: row.cad_match,
          cad_miss: !row.cad_match,
          agreement: row.agreement,
          unmentioned: !row.cad_mentioned,
          mentioned_miss: row.cad_mentioned && !row.cad_match,
        }[filter],
    )
    .sort((a, b) => a.rank[method] - b.rank[method]);
}
function renderCases() {
  let rows;
  try {
    rows = filteredCases();
  } catch (error) {
    rows = [];
    $("case-status").textContent = error.message;
  }
  if (rows.length)
    $("case-status").textContent =
      `${rows.length.toLocaleString()} matching cases, ordered by ${methods[$("case-order").value].toLowerCase()}.`;
  else if (
    !$("case-query").value.trim() ||
    /^\d+$/.test($("case-query").value.trim())
  )
    $("case-status").textContent =
      "No cases match these filters. Clear the search or choose another filter.";
  const max = Math.max(0, Math.floor((rows.length - 1) / 12) * 12);
  state.caseStart = Math.min(max, state.caseStart);
  $("case-position").max = max;
  $("case-position").value = state.caseStart;
  $("case-position").disabled = max === 0;
  $("case-prev").disabled = !state.caseStart;
  $("case-next").disabled = state.caseStart >= max;
  $("case-window").textContent = rows.length
    ? `${state.caseStart + 1}–${Math.min(state.caseStart + 12, rows.length)} of ${rows.length}`
    : "No cases";
  const window = rows.slice(state.caseStart, state.caseStart + 12);
  if (!window.some((row) => row.id === state.selected))
    state.selected = window[0]?.id ?? null;
  $("case-list").replaceChildren(
    ...window.map((row) => {
      const button = node("button");
      button.setAttribute("aria-pressed", String(state.selected === row.id));
      button.append(
        node("strong", `Case ${row.id}`),
        node("span", `rank ${row.rank[$("case-order").value]}`),
      );
      button.addEventListener("click", () => {
        state.selected = row.id;
        renderCases();
        syncExport();
        $("case-detail").focus({ preventScroll: true });
        if (innerWidth <= 620)
          $("case-detail").scrollIntoView({
            behavior: matchMedia("(prefers-reduced-motion:reduce)").matches
              ? "instant"
              : "smooth",
            block: "start",
          });
      });
      return button;
    }),
  );
  if (fetchedCase !== state.selected) {
    if (sourceController) sourceController.abort();
    sourceController = null;
    sourceLoading = false;
    sourceMessage = "";
    fetchedCase = state.selected;
  }
  const selected = data.cases.find((row) => row.id === state.selected);
  const detail = $("case-detail");
  if (!selected) {
    detail.replaceChildren(
      node("p", "Select a matching case to inspect its saved features."),
    );
    return;
  }
  const title = node("h4", `Saved case ${selected.id}`),
    list = node("dl");
  const entries = [
    ["CAD normalized answer", selected.cad_match ? "Match" : "Miss"],
    ["Ordinary normalized answer", selected.ordinary_match ? "Match" : "Miss"],
    ["CAD literally mentioned", selected.cad_mentioned ? "Yes" : "No"],
    [
      "Ordinary literally mentioned",
      selected.ordinary_mentioned ? "Yes" : "No",
    ],
    ["Answers agree", selected.agreement ? "Yes" : "No"],
    [
      "CAD / ordinary token counts",
      `${selected.cad_tokens} / ${selected.ordinary_tokens}`,
    ],
    ["Evidence-gap rank", `${selected.rank.evidence_gap} / 3,999`],
    ["Support-only rank", `${selected.rank.support_only} / 3,999`],
  ];
  for (const [key, value] of entries)
    list.append(node("dt", key), node("dd", value));
  const links = node("div", undefined, "source-links");
  for (const [name, label] of [
    ["nqswap_2_-1.jsonl", "Pinned context input"],
    [
      "nqswap_1_0.jsonl.output_topp0.0_genlen10.jsonl",
      "Pinned ordinary output",
    ],
    ["nqswap_2_-1.jsonl.output_topp0.0_genlen10.jsonl", "Pinned CAD output"],
  ]) {
    const link = node("a", `${label} ↗`);
    link.href =
      data.meta.source_base + name + "#L" + selected.source_lines[name];
    link.target = "_blank";
    link.rel = "noopener";
    links.append(link);
  }
  const disclosure = node("details"),
    pre = node("pre", JSON.stringify(selected, null, 2));
  disclosure.append(node("summary", "Complete saved factual record"), pre);
  detail.replaceChildren(
    title,
    node(
      "p",
      "“Miss” means a mismatch with the supplied gold string under the frozen normalization. It is not a semantic verdict.",
      "small",
    ),
    list,
    sourcePanel(selected),
    links,
    disclosure,
  );
}

function sourcePanel(selected) {
  const panel = node("section", undefined, "fetched-source");
  panel.append(
    node("h5", "Read the actual source pair"),
    node(
      "p",
      "Fetches the pinned public files directly from GitHub. Hashes and the selected case’s saved flags are checked before any text is shown.",
      "small",
    ),
  );
  const load = node(
    "button",
    sourceLoading ? "Loading pinned source…" : "Load this case from GitHub",
  );
  load.disabled = sourceLoading;
  load.addEventListener("click", () => loadCaseSource(selected));
  panel.append(load);
  if (sourceLoading) {
    const stop = node("button", "Stop source loading");
    stop.addEventListener("click", () => {
      sourceController?.abort();
      sourceController = null;
      sourceLoading = false;
      sourceMessage =
        "Source loading stopped. Saved study records are unchanged.";
      renderCases();
    });
    panel.append(stop);
  }
  if (fetchedSources.size) {
    const clear = node("button", "Forget fetched sources");
    clear.addEventListener("click", () => {
      sourceController?.abort();
      sourceController = null;
      sourceLoading = false;
      fetchedSources.clear();
      sourceMessage = "Fetched source copies cleared from this page’s memory.";
      renderCases();
    });
    panel.append(clear);
  }
  const status = node(
    "p",
    sourceMessage ||
      "Optional: about 6 MB for the first case. Nothing you enter in the local inspector is sent.",
    "small",
  );
  status.setAttribute("role", "status");
  panel.append(status);
  if (!sourceLoading && sourceMessage.startsWith("Verified")) {
    try {
      const records = sourceRecords(selected.id);
      for (const [title, text] of [
        ["Question", records.query],
        ["Source passage", records.passage],
        ["Ordinary cached output", records.ordinary],
        ["CAD cached output", records.cad],
        ["Supplied gold string", records.gold],
      ]) {
        panel.append(node("h6", title));
        const value = node("pre", text || "(empty)", "source-value");
        value.tabIndex = 0;
        value.setAttribute("aria-label", title);
        panel.append(value);
      }
      panel.append(
        node(
          "p",
          "These are original source strings, not new generations or verified statements of truth. Export keeps the saved factual record and source pointers; fetched text stays only in this page’s memory.",
          "small",
        ),
      );
    } catch {
      panel.append(
        node(
          "p",
          "The fetched case is no longer available. Load it again.",
          "small",
        ),
      );
    }
  }
  return panel;
}
const sourceNames = [
  "nqswap_2_-1.jsonl",
  "nqswap_1_0.jsonl.output_topp0.0_genlen10.jsonl",
  "nqswap_2_-1.jsonl.output_topp0.0_genlen10.jsonl",
];
function sourceRecords(id) {
  const input = fetchedSources.get(sourceNames[0]),
    ordinary = fetchedSources.get(sourceNames[1]),
    cad = fetchedSources.get(sourceNames[2]);
  const full = input.get(`${id}:0`),
    prior = input.get(`${id}:1`);
  if (
    !full.context_string.endsWith(prior.context_string) ||
    !prior.context_string
  )
    throw new Error("The pinned query is not an exact context suffix.");
  return {
    query: prior.context_string,
    passage: full.context_string.slice(0, -prior.context_string.length),
    ordinary: ordinary.get(`${id}:0`).string[0],
    cad: cad.get(`${id}:0`).string[0],
    gold: full.gold_answers,
  };
}
async function fetchSource(name, signal) {
  if (fetchedSources.has(name)) return;
  const spec = data.meta.source_acquisition[name];
  if (
    !/^https:\/\/api\.github\.com\/repos\/xhan77\/context-aware-decoding\/git\/blobs\/[a-f0-9]{40}$/.test(
      spec.url,
    )
  )
    throw new Error("Unexpected pinned source URL.");
  const response = await fetch(spec.url, {
    signal,
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!response.ok) throw new Error(`GitHub HTTP ${response.status}`);
  const blob = await response.json();
  if (blob.encoding !== "base64" || blob.sha !== spec.git_blob)
    throw new Error("Git blob identity mismatch.");
  const bytes = Uint8Array.from(atob(blob.content.replace(/\s/g, "")), (c) =>
    c.charCodeAt(0),
  );
  const digest = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
  if (bytes.length !== spec.bytes || digest !== spec.sha256)
    throw new Error("Pinned source hash mismatch.");
  const records = new Map();
  for (const line of new TextDecoder().decode(bytes).split("\n")) {
    if (!line.trim()) continue;
    const record = JSON.parse(line),
      key = `${record.input_index}:${record.assigned_process}`;
    if (records.has(key)) throw new Error("Duplicate source record.");
    records.set(key, record);
  }
  if (signal.aborted)
    throw new DOMException("Source load cancelled", "AbortError");
  fetchedSources.set(name, records);
}
async function loadCaseSource(selected) {
  if (sourceController) sourceController.abort();
  const controller = new AbortController();
  sourceController = controller;
  sourceLoading = true;
  sourceMessage =
    "Fetching three pinned public files and checking their SHA-256 hashes…";
  fetchedCase = selected.id;
  renderCases();
  const timeout = setTimeout(() => controller.abort(), 90000);
  try {
    await Promise.all(
      sourceNames.map((name) => fetchSource(name, controller.signal)),
    );
    const records = sourceRecords(selected.id),
      checked = inspectPair(records.passage, records.ordinary, records.cad);
    for (const [key, value] of Object.entries(checked))
      if (selected[key] !== value)
        throw new Error(
          "Source strings disagree with the saved factual flags.",
        );
    for (const [arm, text] of [
      ["ordinary", records.ordinary],
      ["cad", records.cad],
    ]) {
      const answer = canonical(text),
        gold = canonical(records.gold);
      if (
        (Boolean(answer.length) &&
          JSON.stringify(answer) === JSON.stringify(gold)) !==
        selected[`${arm}_match`]
      )
        throw new Error(
          "Source match endpoint disagrees with the saved record.",
        );
    }
    if (sourceController !== controller || state.selected !== selected.id)
      return;
    sourceLoading = false;
    sourceMessage =
      "Verified three pinned file hashes and the selected case’s surface flags and normalized matches.";
    sourceController = null;
    renderCases();
  } catch (error) {
    if (sourceController !== controller || state.selected !== selected.id)
      return;
    controller.abort();
    sourceLoading = false;
    sourceController = null;
    sourceMessage =
      error.name === "AbortError"
        ? "Source loading stopped or timed out. You can retry; saved study records are unchanged."
        : `Could not load verified source (${error.message}). Retry the button or use the pinned file links below.`;
    renderCases();
  } finally {
    clearTimeout(timeout);
  }
}

function readDraft() {
  return Object.fromEntries(fields.map((id) => [id, $(id).value]));
}
function snapshot() {
  let stored = null;
  try {
    stored = localStorage.getItem(storageKey);
  } catch {}
  return { draft: readDraft(), stored };
}
function remember(value = snapshot()) {
  history.push(value);
  if (history.length > 10) history.shift();
  $("undo").disabled = false;
}
function applyDraft(value) {
  for (const id of fields) $(id).value = value[id] ?? "";
  $("example-note").textContent = "";
  state.traceStep = 0;
  stopTrace();
  renderLocal();
}
function localInspection() {
  const draft = readDraft();
  if (!draft.passage.trim())
    throw new Error("Add a passage to inspect the two answer strings.");
  if (
    draft.passage.length > 16000 ||
    draft.ordinary.length > 2000 ||
    draft.cad.length > 2000 ||
    draft.notes.length > 8000
  )
    throw new Error(
      "The passage, answer or note is longer than this local desk supports.",
    );
  return {
    draft,
    features: inspectPair(draft.passage, draft.ordinary, draft.cad),
  };
}
function renderLocal() {
  let review;
  try {
    review = localInspection();
  } catch (error) {
    $("local-status").textContent = error.message;
    $("local-result").hidden = true;
    stopTrace();
    syncExport();
    return;
  }
  const row = review.features;
  $("local-result").hidden = false;
  $("local-status").textContent =
    `${row.passage_tokens} normalized passage tokens. ${row.ordinary_tokens} ordinary-answer tokens; ${row.cad_tokens} CAD-answer tokens. Surface checks only.`;
  const flagRows = [
    [
      "Ordinary mention",
      row.ordinary_mentioned ? "Found" : "Not found",
      row.ordinary_tokens
        ? "Complete normalized token sequence."
        : "The ordinary answer is empty.",
    ],
    [
      "CAD mention",
      row.cad_mentioned ? "Found" : "Not found",
      row.cad_tokens
        ? "Complete normalized token sequence."
        : "The CAD answer is empty.",
    ],
    [
      "Answer agreement",
      row.agreement ? "Same tokens" : "Different / empty",
      `Evidence-gap priority bucket ${priority(row)}; not a probability.`,
    ],
  ];
  $("local-flags").replaceChildren(
    ...flagRows.map(([title, value, note]) => {
      const article = node("article");
      article.append(node("h4", title), node("strong", value), node("p", note));
      return article;
    }),
  );
  table(
    "local-policies",
    ["Rule", "Surface-based choice"],
    Object.entries(policies).map(([key, name]) => [
      name,
      chooseArm(row, key) ?? "Abstain",
    ]),
  );
  $("local-tokens").textContent = JSON.stringify(
    {
      passage: canonical(review.draft.passage),
      ordinary: canonical(review.draft.ordinary),
      cad: canonical(review.draft.cad),
    },
    null,
    2,
  );
  const stages = [
    "Read the two strings",
    "Check literal mentions",
    "Compare the strings",
    "A person checks the claim",
  ];
  $("trace-status").textContent =
    `${state.traceStep + 1}/4 · ${stages[state.traceStep]}.`;
  const { element, width } = svg(
    "local-diagram",
    widthForDiagram() < 520 ? 240 : 154,
  );
  const narrow = width < 520,
    columns = narrow ? 2 : 4,
    gap = 14,
    boxWidth = (width - 8 - gap * (columns - 1)) / columns;
  stages.forEach((title, index) => {
    const x = 4 + (index % columns) * (boxWidth + gap),
      y = 12 + Math.floor(index / columns) * 110,
      active = index <= state.traceStep;
    shape(element, "rect", {
      x,
      y,
      width: boxWidth,
      height: 82,
      rx: 2,
      fill: active ? "var(--panel)" : "var(--paper)",
      stroke: active ? "var(--ink)" : "var(--line)",
      "stroke-dasharray": index === 3 ? "4 3" : "none",
    });
    shape(
      element,
      "text",
      { x: x + 12, y: y + 22, fill: "var(--muted)", "font-size": 11 },
      `0${index + 1}`,
    );
    const words =
      index === 0
        ? ["Two answer", "strings"]
        : index === 1
          ? ["Literal", "mentions"]
          : index === 2
            ? ["Agreement", "or difference"]
            : ["Human review", "No truth verdict"];
    words.forEach((word, line) =>
      shape(
        element,
        "text",
        {
          x: x + 12,
          y: y + 46 + line * 18,
          fill: "var(--ink)",
          "font-size": 13,
        },
        word,
      ),
    );
    if (index % columns < columns - 1)
      shape(
        element,
        "text",
        {
          x: x + boxWidth + gap / 2,
          y: y + 50,
          fill: "var(--accent)",
          "font-size": 14,
          "text-anchor": "middle",
        },
        "→",
      );
  });
  syncExport();
}
function widthForDiagram() {
  return Math.max(320, $("local-diagram").clientWidth);
}
function stopTrace() {
  if (timer !== null) clearInterval(timer);
  timer = null;
  $("trace-play").textContent = "Play trace";
  $("trace-play").setAttribute("aria-pressed", "false");
}
function syncExport() {
  let enabled = Boolean(data);
  if (enabled && state.view === "cases") enabled = state.selected !== null;
  if (enabled && state.view === "local") {
    try {
      localInspection();
    } catch {
      enabled = false;
    }
  }
  $("export").disabled = !enabled;
  $("save").disabled = state.view === "local" && !enabled;
}
function renderView() {
  for (const button of document.querySelectorAll("[data-view]"))
    button.setAttribute(
      "aria-pressed",
      String(button.dataset.view === state.view),
    );
  for (const key of ["budget", "cases", "local"])
    $(`${key}-panel`).hidden = key !== state.view;
  if (!data) return;
  if (state.view === "budget") renderBudget();
  else if (state.view === "cases") renderCases();
  else renderLocal();
  syncExport();
}
function exportReview() {
  if ($("export").disabled || !data) return;
  const report = {
    application: "Context Checkpoint",
    workspace: state.view,
    original_execution_commit: data.meta.execution_commit,
    source_pin: data.meta.source_pin,
    source_repository: data.meta.source_repository,
    source_base: data.meta.source_base,
    no_new_model_inference: true,
    scope: data.meta.scope,
  };
  if (state.view === "budget") {
    const budget = budgets()[state.budgetIndex];
    report.budget = budget;
    report.complete_checkpoint_rows = data.curves.filter(
      (row) => row.budget === budget,
    );
    report.all_frozen_curves = data.curves;
    report.corrected_answers_claimed = false;
  } else if (state.view === "cases") {
    report.complete_saved_factual_case = data.cases.find(
      (row) => row.id === state.selected,
    );
    report.raw_source_strings_bundled = false;
  } else {
    const review = localInspection();
    report.entered_review = review.draft;
    report.surface_features = review.features;
    report.evidence_gap_priority = priority(review.features);
    report.truth_verified = false;
    report.computed_on_device = true;
  }
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(report, null, 2) + "\n"], {
      type: "application/json",
    }),
  );
  const anchor = node("a");
  anchor.href = url;
  anchor.download = "context-checkpoint-review.json";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

for (const button of document.querySelectorAll("[data-view]"))
  button.addEventListener("click", () => {
    stopTrace();
    state.view = button.dataset.view;
    renderView();
  });
$("budget").addEventListener("input", () => {
  state.budgetIndex = Number($("budget").value);
  renderBudget();
});
$("difference").addEventListener("click", () => {
  state.difference = !state.difference;
  $("difference").setAttribute("aria-pressed", String(state.difference));

  renderBudget();
});
for (const id of ["case-query", "case-filter", "case-order"])
  $(id).addEventListener(id === "case-query" ? "input" : "change", () => {
    state.caseStart = 0;
    state.selected = null;
    renderCases();
    syncExport();
  });
for (const [id, delta] of [
  ["case-prev", -12],
  ["case-next", 12],
])
  $(id).addEventListener("click", () => {
    state.caseStart = Math.max(0, state.caseStart + delta);
    state.selected = null;
    renderCases();
    syncExport();
  });
$("case-position").addEventListener("input", () => {
  state.caseStart = Number($("case-position").value);
  state.selected = null;
  renderCases();
  syncExport();
});
for (const button of document.querySelectorAll("[data-example]"))
  button.addEventListener("click", () => {
    remember();
    const example = examples[button.dataset.example];
    applyDraft({ ...example, decision: "needs_review", notes: "" });
    $("example-note").textContent = example.note;
  });
for (const id of fields) {
  $(id).addEventListener("focus", () => {
    editSnapshot = snapshot();
  });
  $(id).addEventListener(id === "decision" ? "change" : "input", () => {
    if (editSnapshot) {
      remember(editSnapshot);
      editSnapshot = null;
    }
    $("example-note").textContent = "";
    stopTrace();
    renderLocal();
  });
}
$("save").addEventListener("click", () => {
  try {
    const review = localInspection();
    remember();
    localStorage.setItem(
      storageKey,
      JSON.stringify({
        version: 1,
        draft: review.draft,
        saved_at: new Date().toISOString(),
      }),
    );
    $("save-status").textContent =
      "Saved on this browser only. Nothing was sent to a server.";
  } catch (error) {
    $("save-status").textContent = `Could not save: ${error.message}`;
  }
});
$("restore").addEventListener("click", () => {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) throw new Error("No saved review on this browser.");
    const saved = JSON.parse(raw);
    if (
      saved.version !== 1 ||
      !fields.every((id) => typeof saved.draft?.[id] === "string") ||
      !["needs_review", "use_ordinary", "use_cad", "hold"].includes(
        saved.draft.decision,
      )
    )
      throw new Error("The saved review has an unsupported format.");
    remember();
    applyDraft(saved.draft);
    $("save-status").textContent =
      "Restored the saved review. It is still a draft, not a verified answer.";
  } catch (error) {
    $("save-status").textContent = error.message;
  }
});
$("clear").addEventListener("click", () => {
  try {
    remember();
    localStorage.removeItem(storageKey);
    $("save-status").textContent =
      "Saved review cleared. The current draft stays on screen; Undo can restore the saved copy.";
  } catch (error) {
    $("save-status").textContent = error.message;
  }
});
$("undo").addEventListener("click", () => {
  const previous = history.pop();
  if (!previous) return;
  applyDraft(previous.draft);
  let storedRestored = true;
  try {
    if (previous.stored === null) localStorage.removeItem(storageKey);
    else localStorage.setItem(storageKey, previous.stored);
  } catch { storedRestored = false; }
  $("undo").disabled = history.length === 0;
  $("save-status").textContent = storedRestored
    ? "Restored the previous draft and saved browser copy."
    : "Restored the previous draft. The saved browser copy could not be restored.";
});
$("trace-next").addEventListener("click", () => {
  stopTrace();
  state.traceStep = (state.traceStep + 1) % 4;
  renderLocal();
});
$("trace-play").addEventListener("click", () => {
  if (timer !== null) {
    stopTrace();
    return;
  }
  if (matchMedia("(prefers-reduced-motion:reduce)").matches) {
    state.traceStep = (state.traceStep + 1) % 4;
    renderLocal();
    return;
  }
  state.traceStep = 0;
  renderLocal();
  $("trace-play").textContent = "Stop trace";
  $("trace-play").setAttribute("aria-pressed", "true");
  timer = setInterval(() => {
    state.traceStep++;
    if (state.traceStep >= 3) {
      state.traceStep = 3;
      stopTrace();
    }
    renderLocal();
  }, 1100);
});
new IntersectionObserver(
  (entries) => {
    if (!entries[0].isIntersecting) stopTrace();
  },
  { threshold: 0.05 },
).observe($("local-diagram"));
matchMedia("(prefers-reduced-motion:reduce)").addEventListener("change", e => {if(e.matches) stopTrace();});
$("local-panel").addEventListener("focusin", e => {if(e.target.matches("textarea,select")) stopTrace();});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopTrace();
});
$("theme").addEventListener("click", () => {
  const dark = document.body.classList.toggle("dark");
  $("theme").setAttribute("aria-pressed", String(dark));

  renderView();
});
$("export").addEventListener("click", exportReview);
let resizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(renderView, 100);
});
async function load() {
  stopTrace();
  data = undefined;
  $("ready").hidden = true;
  $("retry").hidden = true;
  $("export").disabled = true;
  $("load-status").textContent = "Loading the complete saved census…";
  try {
    const response = await fetch("study.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const value = decodeStudy(await response.json());
    if (
      value.cases?.length !== 3999 ||
      value.curves?.length !== 28 ||
      value.summary?.cases !== 3999
    )
      throw new Error("Unexpected saved-census format");
    data = value;
    $("ready").hidden = false;
    $("load-status").textContent =
      "Complete 3,999-case census, independently checked. Cached outputs only; no new model inference.";
    renderView();
  } catch (error) {
    $("load-status").textContent =
      `Could not load the saved study (${error.message}). Your local saved review has not been changed.`;
    $("retry").hidden = false;
  }
}
$("retry").addEventListener("click", load);
applyDraft({ ...examples.negation, decision: "needs_review", notes: "" });
$("example-note").textContent = examples.negation.note;
load();
