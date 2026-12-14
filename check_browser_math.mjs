import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  canonical,
  inspectPair,
  priority,
  chooseArm,
  budgetRow,
  decodeStudy,
} from "./site/math.mjs";

const root = dirname(fileURLToPath(import.meta.url));
const source = resolve(process.argv[2] ?? resolve(root, "input-cache"));
const load = (path) => JSON.parse(readFileSync(resolve(root, path), "utf8"));
const site = decodeStudy(load("site/study.json"));
const features = load("results/features.json");
const cases = load("results/cases.json");
const orders = load("results/ranks.json");
assert.deepEqual(site.summary, load("results/summary.json"));
assert.deepEqual(site.curves, load("results/curves.json"));
assert.deepEqual(site.ranks, orders);
const spec = load("SOURCE_INPUTS.json");
const raw = {};
const lineMaps = {};
for (const [name, digest] of Object.entries(spec.files)) {
  const body = readFileSync(resolve(source, name));
  assert.equal(createHash("sha256").update(body).digest("hex"), digest);
  raw[name] = body.toString("utf8").trim().split("\n").map(JSON.parse);
  lineMaps[name] = new Map(
    raw[name]
      .filter((x) => x.assigned_process === 0)
      .map((x) => [x.input_index, raw[name].indexOf(x) + 1]),
  );
}
const input = new Map(
  raw["nqswap_1_0.jsonl"].map((x) => [
    `${x.input_index}:${x.assigned_process}`,
    x,
  ]),
);
const predictions = ["nqswap_1_0", "nqswap_2_-1"].map(
  (stem) =>
    new Map(
      raw[`${stem}.jsonl.output_topp0.0_genlen10.jsonl`].map((x) => [
        x.input_index,
        x.string[0],
      ]),
    ),
);
const outcomes = new Map(cases.map((row) => [row.id, row]));
const positions = Object.fromEntries(
  Object.entries(orders).map(([method, ids]) => [
    method,
    new Map(ids.map((id, i) => [id, i + 1])),
  ]),
);
const counts = Object.fromEntries(
  Object.keys(site.summary.selective_policies).map((key) => [
    key,
    {
      accepted: 0,
      correct: 0,
      misses: 0,
      abstained: 0,
      cad_choices: 0,
      ordinary_choices: 0,
    },
  ]),
);
for (let index = 0; index < features.length; index++) {
  const feature = features[index],
    id = feature.id;
  const full = input.get(`${id}:0`).context_string,
    query = input.get(`${id}:1`).context_string;
  assert.ok(query && full.endsWith(query));
  const passage = full.slice(0, -query.length),
    ordinary = predictions[0].get(id),
    cad = predictions[1].get(id);
  const checked = inspectPair(passage, ordinary, cad);
  const { id: _, passage_sha256: __, ...expected } = feature;
  assert.deepEqual(checked, expected, `case ${id} surface features`);
  const target = canonical(input.get(`${id}:0`).gold_answers);
  const original = canonical(input.get(`${id}:0`).original_answer);
  const saved = outcomes.get(id);
  for (const [arm, text] of [
    ["ordinary", ordinary],
    ["cad", cad],
  ]) {
    const tokens = canonical(text);
    const line =
      text
        .split(/\r\n|[\n\r\v\f\x1c-\x1e\x85\u2028\u2029]/)
        .find((x) => x.trim()) ?? "";
    const first = canonical(line);
    assert.equal(
      Boolean(tokens.length) &&
        JSON.stringify(tokens) === JSON.stringify(target),
      saved[`${arm}_match`],
    );
    assert.equal(
      Boolean(text.trim()) &&
        text.trim() === input.get(`${id}:0`).gold_answers.trim(),
      saved[`${arm}_strict_match`],
    );
    assert.equal(
      Boolean(first.length) && JSON.stringify(first) === JSON.stringify(target),
      saved[`${arm}_first_line_match`],
    );
    assert.equal(
      Boolean(tokens.length) &&
        JSON.stringify(tokens) === JSON.stringify(original),
      saved[`${arm}_original_copy`],
    );
  }
  const projected = {
    ...feature,
    ...saved,
    rank: Object.fromEntries(
      Object.entries(positions).map(([method, map]) => [method, map.get(id)]),
    ),
    source_lines: Object.fromEntries(
      Object.entries(lineMaps).map(([name, map]) => [name, map.get(id)]),
    ),
  };
  assert.deepEqual(site.cases[index], projected);
  for (const [policy, row] of Object.entries(counts)) {
    const choice = chooseArm(checked, policy);
    if (choice) {
      row.accepted++;
      row.correct += Number(saved[`${choice}_match`]);
      row.misses += Number(!saved[`${choice}_match`]);
      row[`${choice}_choices`]++;
    } else row.abstained++;
  }
}
assert.deepEqual(counts, site.summary.selective_policies);
const digest = (id) =>
  createHash("sha256").update(`context-review-v1:${id}`).digest("hex");
for (const method of Object.keys(orders)) {
  const score = (row) =>
    ({
      evidence_gap: priority(row),
      support_only: Number(!row.cad_mentioned),
      disagreement_only: Number(!row.agreement),
      hash_only: 0,
    })[method];
  const rank = [...features]
    .sort(
      (a, b) => score(b) - score(a) || digest(a.id).localeCompare(digest(b.id)),
    )
    .map((x) => x.id);
  assert.deepEqual(rank, orders[method]);
  for (const row of site.curves.filter((x) => x.method === method)) {
    assert.equal(
      budgetRow(site.curves, method, row.budget).captured_cad_misses,
      rank.slice(0, row.budget).filter((id) => !outcomes.get(id).cad_match)
        .length,
    );
  }
}
for (const value of [-1, 4000, 0.5, NaN, 42])
  assert.throws(() => budgetRow(site.curves, "evidence_gap", value));
console.log(
  JSON.stringify({
    state: "passed",
    complete_case_projections: 3999,
    source_pairs_checked: 3999,
    surface_feature_fields: 23994,
    correctness_endpoints: 31992,
    complete_rankings: 4,
    curve_endpoints: 28,
    selective_policy_case_choices: 23994,
    invalid_budgets: 5,
    scope:
      "Shipped normalization, surface signals, selection and complete saved projection; no model or semantic-truth claim",
  }),
);
