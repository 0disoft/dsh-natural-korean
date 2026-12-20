import { attribution } from "./datasets/attribution.mjs";
import { positions } from "./datasets/positions.mjs";
import assert from "node:assert/strict";
import { orderingShort } from "./datasets/ordering-short.mjs";
import { orderingReport } from "./ordering-report.mjs";
import { evaluate } from "./evaluate.mjs";
import { caps } from "./short-study.mjs";

// Never pool budget conditions. Compare the same source and requested format.
export function shortReport(scores, delivery) {
  return pairedReport(scores, delivery, orderingShort, [
    "baseline",
    "order149",
    "subject",
    "short",
  ]);
}
export function positionReport(scores, delivery) {
  return pairedReport(scores, delivery, positions, ["subject", "positions"]);
}
export function attributionReport(scores, delivery) {
  return pairedReport(scores, delivery, attribution, [
    "subject",
    "attribution",
  ]);
}
function pairedReport(scores, delivery, questions, groups) {
  const results = {};
  assert.ok(scores.every((row) => Object.hasOwn(delivery, row.arm)));
  for (const [cap, suffix] of Object.entries(caps)) {
    const names = groups.map((name) => name + suffix);
    const rows = scores.filter((r) => names.includes(r.arm));
    const report = orderingReport(rows, names, questions);
    const [reference, candidate] = names.slice(-2);
    const { difference } = report[candidate].paired[reference];
    const regressions = { reversal: [], literal: [], json: [] };
    if (questions === attribution) regressions.attribution = [];
    const answers = (arm) =>
      new Map(rows.filter((r) => r.arm === arm).map((r) => [r.id, r]));
    const before = answers(reference),
      after = answers(candidate);
    for (const q of questions) {
      const a = before.get(q.id),
        b = after.get(q.id);
      const previous = evaluate(q, a.answer),
        current = evaluate(q, b.answer);
      if (regressions.attribution) {
        const added = b.errors.filter((code) => !a.errors.includes(code));
        if (added.length) regressions.attribution.push({ id: q.id, added });
      }
      if (b.reversal && !a.reversal) regressions.reversal.push(q.id);
      if (current.missing.some((term) => !previous.missing.includes(term)))
        regressions.literal.push(q.id);
      if (previous.valid && !current.valid) regressions.json.push(q.id);
    }
    const checks = {
      delivered: names
        .filter((name) => name !== "baseline" + suffix)
        .every((name) => delivery[name].status === "selected"),
      gain: difference.margin >= 0.05,
      interval: difference.margin95?.[0] > 0,
      noRegression: Object.values(regressions).every((ids) => !ids.length),
    };
    for (const name of names) {
      report[name].delivery = delivery[name];
      if (regressions.attribution) {
        report[name].bothSubjectsCorrect = report[name].bySource.sources.filter(
          (source) => source.margin === 1,
        ).length;
      }
    }
    results[cap] = {
      report,
      checks,
      regressions,
      passed: Object.values(checks).every(Boolean),
    };
  }
  return { results, eligible: Object.values(results).every((r) => r.passed) };
}
