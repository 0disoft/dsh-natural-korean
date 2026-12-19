import { ordering } from "./datasets/ordering.mjs";
import { focus } from "./datasets/focus.mjs";
import { precision } from "./datasets/precision.mjs";
import { technical } from "./datasets/technical.mjs";
import { preservation } from "./datasets/preservation.mjs";
import { z } from "zod";
import { situations } from "./datasets/situations.mjs";
import { contrast, legacyContrast } from "./datasets/contrast.mjs";
import { digest } from "./session.mjs";
import { acceptance } from "./datasets/acceptance.mjs";
import { audit } from "./datasets/audit.mjs";
import { full, legacyFull, previousFull } from "./datasets/full.mjs";
const additionalDatasets = [
  contrast,
  audit,
  acceptance,
  situations,
  preservation,
  technical,
  ordering,
  focus,
  precision,
];
const currentRows = [full, ...additionalDatasets].flat();

export function reviewRows(selection, { template = false } = {}) {
  const rows = currentRows.filter((row) => Object.hasOwn(selection, row.id));
  return template
    ? rows.map((row) => ({
        ...row,
        review: { coverage: "unknown", findings: [] },
      }))
    : rows;
}

const nonblank = z.string().refine((s) => s.trim().length > 0);
const reviewSchema = z.strictObject({
  coverage: z.enum(["unknown", "excerpt", "full"]),
  findings: z.array(
    z.strictObject({
      side: z.enum(["A", "B"]),
      kind: z.enum(["reversal", "omission", "style", "accuracy", "format"]),
      relation: z.enum([
        "subject",
        "obligation",
        "exception",
        "quantity",
        "other",
      ]),
      source: z.enum(["prompt", "answer"]),
      quote: nonblank,
      note: nonblank,
    }),
  ),
});

// Only the operator decodes sides. A literal match verifies the citation,
// never the correctness of a reviewer's judgment.
export function decodeReview(row, first) {
  if (row.review === undefined) return { coverage: "unknown", findings: [] };
  const parsed = reviewSchema.safeParse(row.review);
  if (!parsed.success || !["A", "B"].includes(first))
    throw Error("Invalid review record " + row.id);
  const { coverage, findings } = parsed.data;
  return {
    coverage,
    findings: findings.map(({ side, ...finding }) => {
      const text = finding.source === "prompt" ? row.prompt : row[side];
      if (!text.includes(finding.quote))
        throw Error("Unmatched evidence " + row.id);
      return { ...finding, side: side === first ? "first" : "second" };
    }),
  };
}

// Old reviews remain readable, but new selection uses only the current split hashes.
const datasets = [
  ...additionalDatasets,
  legacyContrast,
  ...[full, previousFull, legacyFull].flatMap((rows) => [
    rows,
    ...["development", "holdout"].map((split) =>
      rows.filter((r) => r.split === split),
    ),
  ]),
];
export const axes = ["naturalness", "meaning", "format", "tone", "technical"];
export function verifyPair(metadata, ids) {
  if (metadata.length !== 2 || !ids.length || new Set(ids).size !== ids.length)
    throw Error("비교군 또는 문항 오류");
  for (const m of metadata) {
    for (const k of ["provider", "model", "host", "dataset"])
      if (!m[k] || m[k] !== metadata[0][k])
        throw Error("평가 조건 불일치 " + k);
    for (const field of ["round", "rounds"])
      if (m[field] !== metadata[0][field]) throw Error("Round mismatch");
    if (
      (m.round !== undefined && m.experiment !== metadata[0].experiment) ||
      ((m.round !== undefined || m.questions !== undefined) &&
        m.questions !== digest([...ids].sort()))
    )
      throw Error("Incomplete or mismatched round");
    const dataset = datasets.find((d) => digest(d) === m.dataset);
    if (dataset === situations && ids.length !== situations.length)
      throw Error("Incomplete situation pairs");
    if (dataset === preservation && ids.length !== preservation.length)
      throw Error("Incomplete preservation pairs");
    if (dataset === ordering && ids.length !== ordering.length)
      throw Error("Incomplete ordering comparison");
    if (dataset === focus && ids.length !== focus.length)
      throw Error("Incomplete focus comparison");
    if (dataset === precision && ids.length !== precision.length)
      throw Error("Incomplete precision comparison");
    if (dataset === technical && ids.length !== technical.length)
      throw Error("Incomplete technical comparison");
    if (
      (dataset === audit || dataset === acceptance) &&
      ids.length !== audit.length
    )
      throw Error("Incomplete audit");
    if (!dataset || ids.some((id) => !dataset.some((row) => row.id === id)))
      throw Error("데이터셋 불일치");
    if (m.variant === "natural") {
      const { planId, ...data } = m.plan ?? {};
      if (!planId || digest(data) !== planId || m.prompt !== data.contentHash)
        throw Error("실행 기록 불일치");
    } else if (!(
      (m.variant === "base" && m.prompt === null) ||
      (m.variant === "fluent" && /^[a-f0-9]{64}$/.test(m.prompt))
    ))
      throw Error("비교군 오류");
  }
}
export const identity = ({ id, prompt, A, B }) => digest({ id, prompt, A, B });
export function interval(means) {
  if (means.length < 2) return null;
  let seed = 1949;
  const sample = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return means[Math.floor((seed / 4294967296) * means.length)];
  };
  const boot = Array.from(
    { length: 2000 },
    () => means.reduce((sum) => sum + sample(), 0) / means.length,
  ).sort((a, b) => a - b);
  return [boot[49], boot[1949]];
}
