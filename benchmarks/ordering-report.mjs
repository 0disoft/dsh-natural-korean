import { attributionCounts } from "./attribution.mjs";
import assert from "node:assert/strict";
import { splits } from "./datasets/registry.mjs";
import { evaluate } from "./evaluate.mjs";
import { reviewFormat } from "./format-review.mjs";
import { cluster } from "./trends.mjs";

function counts(rows) {
  const count = (key) => rows.filter((row) => row[key]).length;
  return {
    n: rows.length,
    order: count("order"),
    fact: count("fact"),
    both: count("both"),
    bothRate: count("both") / rows.length,
    omissions: rows.some((r) => r.omission === null) ? null : count("omission"),
    ...(rows[0]?.reversal !== undefined
      ? { reversals: count("reversal") }
      : {}),
    ...(rows[0]?.sequence !== undefined
      ? {
          firstCorrectTailWrong: rows
            .filter((r) => r.sequence === "132")
            .map((r) => r.id),
          sequences: Object.fromEntries(
            Object.entries(Object.groupBy(rows, (r) => r.sequence)).map(
              ([key, items]) => [key, items.length],
            ),
          ),
        }
      : {}),
    ...(rows[0]?.errors ? { attributionErrors: attributionCounts(rows) } : {}),
    literalMisses: count("missing"),
    invalidJson: count("invalid"),
    formatFlags: count("flag"),
  };
}

function compare(rows, opponent) {
  const pairs = rows.map((r) => ({
    ...r,
    delta: Number(r.both) - Number(opponent.get(r.id).both),
  }));
  const ids = (d) => pairs.filter((r) => r.delta === d).map((r) => r.id);
  return {
    wins: ids(1),
    losses: ids(-1),
    ties: ids(0),
    difference: cluster(pairs, (r) => r.delta),
  };
}

export function orderingReport(scores, arms, data = splits.ordering.rows) {
  const byArm = Object.groupBy(scores, (r) => r.arm);
  assert.deepEqual(
    Object.keys(byArm).sort(),
    [...arms].sort(),
    "Missing or unexpected arm",
  );
  const results = {};
  const main = new Map();
  for (const arm of arms) {
    const rows = byArm[arm];
    const answers = new Map(rows.map((r) => [r.id, r]));
    assert.ok(
      rows.length === data.length && answers.size === data.length,
      "Incomplete or duplicate answers for " + arm,
    );
    const records = data.map((q) => {
      const r = answers.get(q.id);
      assert.ok(r, "Missing answer " + q.id);
      const check = evaluate(q, r.answer);
      return {
        id: q.id,
        source: q.source,
        group: q.group,
        order: r.order,
        sequence: r.sequence,
        errors: r.errors,
        fact: r.fact,
        omission: r.omission,
        reversal: r.reversal,
        both: r.order && r.fact,
        missing: check.missing.length > 0,
        invalid: q.jsonAnswer && !check.valid,
        flag: reviewFormat(q, r.answer).length > 0,
      };
    });
    const groups = Object.groupBy(records, (r) => r.group);
    const primary = records.filter((r) => r.group !== "control");
    main.set(arm, new Map(primary.map((r) => [r.id, r])));
    results[arm] = {
      main: counts(primary),
      groups: Object.fromEntries(
        Object.entries(groups).map(([key, v]) => [key, counts(v)]),
      ),
      bySource: cluster(primary, (r) => Number(r.both)),
      paired: {},
    };
  }
  for (const [arm, rows] of main)
    for (const [other, opponent] of main)
      if (arm !== other)
        results[arm].paired[other] = compare([...rows.values()], opponent);
  return results;
}
