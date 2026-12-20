import { z } from "zod";
import { cluster } from "./trends.mjs";
const action = z.enum(["absent", "present", "other"]);
export const noticeFields = {
  investigation: action,
  repair: action,
  time: z.enum([
    "absent",
    "unknown",
    "unscheduled",
    "estimate",
    "confirmed",
    "other",
  ]),
  followUp: action,
};
export const noticeTemplate = () =>
  Object.fromEntries(Object.keys(noticeFields).map((k) => [k, null]));

export function noticeIssues(question, observed, missing) {
  const issues = missing.map((term) => "literal:" + term);
  for (const key of ["sender", "status", "quantity"])
    if (observed[key]) issues.push(key);
  for (const key of Object.keys(noticeFields)) {
    const expected = question.constraints[key];
    if (expected === observed[key]) continue;
    const change =
      expected === "absent"
        ? "added"
        : observed[key] === "absent"
          ? "omitted"
          : "changed";
    issues.push(change + ":" + key);
  }
  return issues;
}
export function noticeResults(records) {
  const summarize = (rows) => {
    const totals = { candidate: 0, baseline: 0 };
    for (const row of rows)
      for (const arm of Object.keys(totals))
        if (!row[arm].length) totals[arm]++;
    return { n: rows.length, ...totals };
  };
  const { margin, margin95 } = cluster(
    records,
    (r) => Number(!r.candidate.length) - Number(!r.baseline.length),
  );
  const regressions = records.flatMap(({ id, candidate, baseline }) => {
    const added = candidate.filter((error) => !baseline.includes(error));
    return added.length ? [{ id, added }] : [];
  });
  return {
    overall: summarize(records),
    groups: Object.fromEntries(
      Object.entries(Object.groupBy(records, (r) => r.group)).map(
        ([k, rows]) => [k, summarize(rows)],
      ),
    ),
    margin,
    margin95,
    regressions,
    errors: records.filter((r) => r.candidate.length || r.baseline.length),
    passed: margin95?.[0] > 0 && !regressions.length,
  };
}
