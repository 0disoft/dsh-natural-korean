import { situations } from "./datasets/situations.mjs";
import { contrast, legacyContrast } from "./datasets/contrast.mjs";
import { digest } from "./session.mjs";
import { audit } from "./datasets/audit.mjs";
import { full, legacyFull, previousFull } from "./datasets/full.mjs";
const additionalDatasets = [contrast, audit, situations];
const currentRows = [full, ...additionalDatasets].flat();

export function reviewRows(selection) {
  return currentRows.filter((row) => Object.hasOwn(selection, row.id));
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
    if (dataset === audit && ids.length !== audit.length)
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
