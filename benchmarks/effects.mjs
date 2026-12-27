import { contrast } from "./datasets/contrast.mjs";
import { readReview } from "./score.mjs";
import { interval } from "./protocol.mjs";
import { digest } from "./session.mjs";
import { evaluate, regressed } from "./evaluate.mjs";

import { readFileSync } from "node:fs";
import { experiments } from "./ablation.mjs";
import { full } from "./datasets/full.mjs";
const development = new Map(
  full.filter((r) => r.split === "development").map((r) => [r.id, r.source]),
);
export function effects({ style, model, preset, results }) {
  const cases = experiments(style, model, preset);
  const scores = {},
    pairs = {},
    candidates = {};
  const keys = Object.keys(results.all.ratings).sort();
  if (!keys.length || keys.some((k) => !development.has(k)))
    throw Error("개발 집합만 허용");
  const groups = Object.values(
    Object.groupBy(keys, (id) => development.get(id)),
  );
  for (const [key, { ratings, planId }] of Object.entries(results)) {
    if (
      !Object.hasOwn(cases, key) ||
      planId !== cases[key].receipt.planId ||
      JSON.stringify(keys) !== JSON.stringify(Object.keys(ratings).sort()) ||
      keys.some(
        (id) =>
          !Number.isFinite(ratings[id]) || ratings[id] < 0 || ratings[id] > 1,
      )
    )
      throw Error("평가 조건 불일치 " + key);
    scores[key] =
      groups.reduce(
        (sum, g) => sum + g.reduce((n, id) => n + ratings[id], 0) / g.length,
        0,
      ) / groups.length;
  }
  for (const [key, score] of Object.entries(scores)) {
    if (key.includes("+")) {
      const [x, y] = key.split("+");
      if (scores[x] !== undefined && scores[y] !== undefined)
        pairs[key] = scores.all - scores[x] - scores[y] + score;
    }
  }
  // Manual ratings are descriptive only. Promotion needs paired evidence.
  const proposal = null;
  return {
    model,
    style,
    ...(preset ? { preset } : {}),
    questions: groups.length,
    scores,
    pairs,
    candidates,
    proposal,
  };
}
function paired(votes, win) {
  const clusters = Object.values(Object.groupBy(votes.flat(), (r) => r.source));
  // Keep equal source weights without rounding each source before summing.
  const scale = clusters.reduce((multiple, { length }) => {
    let a = multiple, b = length;
    while (b) [a, b] = [b, a % b];
    return (multiple / a) * length;
  }, 1);
  const scores = clusters.map((group) => {
    const net = group.reduce(
      (sum, r) => sum + (r.result === "tie" ? 0 : r.result === win ? 1 : -1),
      0,
    );
    return net * (scale / group.length);
  });
  return {
    questions: scores.length,
    delta: scores.reduce((a, b) => a + b, 0) / (scale * scores.length),
    bootstrap95: interval(scores)?.map((bound) => bound / scale) ?? null,
  };
}

export function assess({
  style = "technical",
  model = "deepseek-flash",
  candidate,
  preset,
  development,
  holdout,
  counterexamples,
}) {
  const cases = experiments(style, model, preset);
  if (!Object.hasOwn(cases, candidate) || candidate === "all")
    throw Error("후보 이름 오류");
  const nuance = candidate.endsWith(":nuance");
  const baseline = cases.all.receipt,
    target = cases[candidate].receipt;
  function compare({ dir, files }, split) {
    const { key, protocol, raters, axesVotes, rows, checksum } = readReview(
      dir,
      files,
    );
    const meta = protocol.metadata;
    const index = meta.findIndex((m) => m.plan?.planId === target.planId);
    const dataset =
      split === "contrast" ? contrast : full.filter((r) => r.split === split);
    if (
      index < 0 ||
      meta[1 - index].plan?.planId !== baseline.planId ||
      meta[0].model !== model ||
      meta[0].dataset !== digest(dataset) ||
      meta.some(
        (m) => m.variant !== "natural" || m.experiment !== meta[0].experiment,
      )
    )
      throw Error("실험 조건 불일치 " + split);
    if (
      meta.some(
        (m) => m.experiment && m.questions !== digest(Object.keys(key).sort()),
      )
    )
      throw Error("실험 문항 미완료");
    const win = index ? "second" : "first";
    const reasons = [];
    if (
      !checksum ||
      !protocol.assembly?.length ||
      protocol.assembly.length !== 2 ||
      protocol.assembly.some((a) => rows.some((r) => a[r.id] !== "matched"))
    )
      reasons.push("assembly");
    if (split === "contrast" && rows.length !== dataset.length)
      reasons.push("incomplete-contrast");
    if (split === "holdout" && rows.length !== dataset.length)
      reasons.push("incomplete-holdout");
    if (
      target.used > baseline.used ||
      target.used > target.budget ||
      target.costModel !== baseline.costModel
    )
      reasons.push("budget");
    const overall = paired(raters, win);
    const naturalness = axesVotes.naturalness
      ? paired(axesVotes.naturalness, win)
      : null;
    if (overall.questions < 30) reasons.push("sample");
    for (const [name, data] of Object.entries({ overall, naturalness })) {
      if (
        !data ||
        (split === "contrast"
          ? data.delta < 0
          : data.delta < 0.05 || !(data.bootstrap95?.[0] > 0))
      )
        reasons.push(name);
    }
    for (const axis of [
      "meaning",
      "technical",
      "format",
      ...(nuance ? ["tone"] : []),
    ]) {
      if (
        !axesVotes[axis] ||
        axesVotes[axis]
          .flat()
          .some((r) => r.result !== "tie" && r.result !== win)
      )
        reasons.push(axis);
    }
    const byId = new Map(dataset.map((r) => [r.id, r]));
    const regressions = [];
    for (const r of rows) {
      const row = byId.get(r.id);
      if (row.prompt !== r.prompt) throw Error("질문 변경");
      const first = key[r.id],
        second = first === "A" ? "B" : "A";
      const a = evaluate(row, r[index === 1 ? first : second]),
        b = evaluate(row, r[index === 1 ? second : first]);
      if (regressed(a, b)) regressions.push(row.id);
    }
    if (regressions.length) reasons.push("regression");
    return {
      host: meta[0].host,
      provider: meta[0].provider,
      raters: raters.length,
      overall,
      naturalness,
      reasons,
      regressions,
    };
  }
  const dev = compare(development, "development");
  const checks = counterexamples ? compare(counterexamples, "contrast") : null;
  const final = holdout ? compare(holdout, "holdout") : null;
  if (
    [checks, final].some(
      (r) => r && (dev.host !== r.host || dev.provider !== r.provider),
    )
  )
    throw Error("최종 평가 환경 불일치");
  const status =
    dev.reasons.length || final?.reasons.length || checks?.reasons.length
      ? "blocked"
      : nuance && !checks
        ? "needs-contrast"
        : final
          ? "review"
          : "needs-holdout";
  return {
    model,
    style,
    ...(preset ? { preset } : {}),
    candidate,
    status,
    development: dev,
    holdout: final,
    counterexamples: checks,
    delivery: "unknown",
    proposal:
      status === "blocked"
        ? null
        : {
            ...cases[candidate],
            needsHoldout: !final,
            ...(nuance ? { needsContrast: !checks } : {}),
          },
  };
}
if (import.meta.main) {
  const input = JSON.parse(readFileSync(process.argv[2], "utf8"));
  console.log(
    JSON.stringify(input.development ? assess(input) : effects(input), null, 2),
  );
}
