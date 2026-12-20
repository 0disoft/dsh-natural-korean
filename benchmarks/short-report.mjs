import assert from "node:assert/strict";
import { orderingShort } from "./datasets/ordering-short.mjs";
import { orderingReport } from "./ordering-report.mjs";
import { evaluate } from "./evaluate.mjs";
import { caps } from "./short-study.mjs";

// Never pool budget conditions. Compare the same source and requested format.
export function shortReport(scores, delivery) {
  const results = {};
  assert.ok(scores.every((row) => Object.hasOwn(delivery, row.arm)));
  for (const [cap, suffix] of Object.entries(caps)) {
    const names = ["baseline", "order149", "subject", "short"].map(
      (name) => name + suffix,
    );
    const rows = scores.filter((r) => names.includes(r.arm));
    const report = orderingReport(rows, names, orderingShort);
    const [, , reference, candidate] = names;
    const { difference } = report[candidate].paired[reference];
    const regressions = { reversal: [], literal: [], json: [] };
    const answers = (arm) =>
      new Map(rows.filter((r) => r.arm === arm).map((r) => [r.id, r]));
    const before = answers(reference),
      after = answers(candidate);
    for (const q of orderingShort) {
      const a = before.get(q.id),
        b = after.get(q.id);
      const previous = evaluate(q, a.answer),
        current = evaluate(q, b.answer);
      if (b.reversal && !a.reversal) regressions.reversal.push(q.id);
      if (current.missing.some((term) => !previous.missing.includes(term)))
        regressions.literal.push(q.id);
      if (previous.valid && !current.valid) regressions.json.push(q.id);
    }
    const checks = {
      delivered: names
        .slice(1)
        .every((name) => delivery[name].status === "selected"),
      gain: difference.margin >= 0.05,
      interval: difference.margin95?.[0] > 0,
      noRegression: Object.values(regressions).every((ids) => !ids.length),
    };
    for (const name of names) report[name].delivery = delivery[name];
    results[cap] = {
      report,
      checks,
      regressions,
      passed: Object.values(checks).every(Boolean),
    };
  }
  return { results, eligible: Object.values(results).every((r) => r.passed) };
}
