import { z } from "zod";
import { evaluate } from "./evaluate.mjs";

const attribute = z.strictObject({
  relation: z.enum(["less", "equal", "greater", "missing"]),
  values: z.enum(["correct", "swapped", "wrong", "missing", "ambiguous"]),
});
const schema = z.strictObject({
  subjectCorrect: z.boolean(),
  order: z.boolean(),
  attributes: z.tuple([attribute, attribute]),
});

export function attributionTemplate() {
  return {
    subjectCorrect: null,
    order: null,
    attributes: Array.from({ length: 2 }, () => ({
      relation: null,
      values: null,
    })),
  };
}

// Reviewers record what the response actually says from the requested
// perspective. The source data determines which relations are correct.
export function judgeAttribution(question, answer, vote) {
  const { subjectCorrect, order, attributes } = schema.parse(vote);
  const expected = question.constraints.expected;
  const errors = [];
  if (!subjectCorrect) errors.push("subject");
  let reversal = false,
    omission = false;
  attributes.forEach(({ relation, values }, i) => {
    if (values !== "correct") errors.push(values + "-" + i);
    const actual = ["less", "equal", "greater"].indexOf(relation) - 1;
    if (relation === "missing") {
      omission = true;
      errors.push("omission-" + i);
    } else if (actual !== expected[i]) {
      reversal = true;
      errors.push(
        (!actual || !expected[i] ? "equality" : "direction") + "-" + i,
      );
    }
  });
  const missing = evaluate(question, answer).missing;
  if (missing.some((term) => /^[0-9]/.test(term)))
    errors.push("numericLiteral");
  return {
    order: order && !omission,
    fact: !errors.length,
    omission,
    reversal,
    errors,
  };
}
export function attributionCounts(rows) {
  const failures = {};
  for (const r of rows) {
    for (const code of new Set(r.errors.map((e) => e.split("-")[0]))) {
      (failures[code] ??= []).push(r.id);
    }
  }
  return failures;
}
