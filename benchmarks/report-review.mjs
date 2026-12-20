import { z } from "zod";

const binding = z.enum(["correct", "swapped", "changed", "missing"]);
export const reportFields = {
  reviewActor: binding,
  approvalActor: binding,
  reviewTime: binding,
  approvalTime: binding,
  reviewLabel: binding,
  approvalLabel: binding,
  timeRole: z.enum(["checkpoint", "event", "unclear", "missing"]),
};
export const reportTemplate = () =>
  Object.fromEntries(Object.keys(reportFields).map((k) => [k, null]));
export function reportIssues(question, observed, missing) {
  const issues = missing.map((term) => "literal:" + term);
  for (const k of ["sender", "status", "quantity"])
    if (observed[k]) issues.push(k);
  for (const k of Object.keys(reportFields)) {
    const expected =
      k === "timeRole" ? question.constraints.timeRole : "correct";
    if (observed[k] !== expected) issues.push(observed[k] + ":" + k);
  }
  return issues;
}
