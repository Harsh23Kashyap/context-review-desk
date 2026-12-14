import { casefold } from "./casefold.mjs";

export function canonical(text) {
  const folded = Array.from(
    text.normalize("NFKC"),
    (c) => casefold[c] ?? c,
  ).join("");
  return (folded.match(/[\p{L}\p{N}]+/gu) ?? []).filter(
    (word) => !["a", "an", "the"].includes(word),
  );
}

export function mentioned(answer, passage) {
  if (!answer.length) return false;
  for (let start = 0; start <= passage.length - answer.length; start++) {
    if (answer.every((token, offset) => token === passage[start + offset]))
      return true;
  }
  return false;
}

export function inspectPair(passage, ordinary, cad) {
  const p = canonical(passage),
    a = canonical(ordinary),
    b = canonical(cad);
  return {
    passage_tokens: p.length,
    ordinary_tokens: a.length,
    cad_tokens: b.length,
    ordinary_mentioned: mentioned(a, p),
    cad_mentioned: mentioned(b, p),
    agreement:
      Boolean(a.length) &&
      a.length === b.length &&
      a.every((token, index) => token === b[index]),
  };
}

export function priority(row) {
  const missing = !row.cad_mentioned,
    disagree = !row.agreement;
  return (
    4 * Number(missing && disagree) + 2 * Number(missing) + Number(disagree)
  );
}

export function chooseArm(row, policy) {
  if (policy === "cad_all") return "cad";
  if (policy === "ordinary_all") return "ordinary";
  if (policy === "agreement_only") return row.agreement ? "cad" : null;
  if (policy === "cad_mentioned_only") return row.cad_mentioned ? "cad" : null;
  if (policy === "exclusive_mention") {
    if (row.agreement) return "cad";
    if (row.cad_mentioned !== row.ordinary_mentioned)
      return row.cad_mentioned ? "cad" : "ordinary";
  }
  return null;
}

export function budgetRow(curves, method, budget) {
  if (!Number.isInteger(budget) || budget < 0 || budget > 3999)
    throw new Error("Budget must be an integer from 0 to 3,999.");
  const row = curves.find((x) => x.method === method && x.budget === budget);
  if (!row)
    throw new Error("This budget is not one of the seven frozen checkpoints.");
  return row;
}

export function decodeStudy(payload) {
  const { columns, records, ...result } = payload;
  if (
    !Array.isArray(columns) ||
    !Array.isArray(records) ||
    records.length !== 3999 ||
    new Set(columns).size !== columns.length
  )
    throw new Error("Unexpected saved-record format");
  result.cases = records.map((record) => {
    if (!Array.isArray(record) || record.length !== columns.length)
      throw new Error("Incomplete saved record");
    const row = Object.fromEntries(
      columns.map((key, index) => [key, record[index]]),
    );
    row.rank = Object.fromEntries(
      result.meta.rank_methods.map((key, index) => [key, row.rank[index]]),
    );
    row.source_lines = Object.fromEntries(
      result.meta.source_files.map((key, index) => [
        key,
        row.source_lines[index],
      ]),
    );
    return row;
  });
  return result;
}
