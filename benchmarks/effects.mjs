import {
  validateConfig,
  compilePlan,
  resolveProfile,
  receipt,
} from "../dist/index.js";
import { readFileSync } from "node:fs";
import { experiments } from "./ablation.mjs";
import { full } from "./datasets/full.mjs";
const development = new Set(
  full.filter((r) => r.split === "development").map((r) => r.id),
);
export function effects({ style, model, results }) {
  const cases = experiments(style, model);
  const scores = {},
    pairs = {},
    candidates = {};
  const keys = Object.keys(results.all.ratings).sort();
  if (!keys.length || keys.some((k) => !development.has(k)))
    throw Error("개발 집합만 허용");
  const groups = Object.values(
    Object.groupBy(keys, (id) => id.split("-").slice(0, 2).join("-")),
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
    if (
      key.includes(":") &&
      groups.length >= 30 &&
      score > scores.all &&
      cases[key].receipt.used <= cases.all.receipt.used
    ) {
      const [id, variant] = key.split(":");
      if (!candidates[id] || score > candidates[id].score)
        candidates[id] = { variant, score };
    }
  }
  const config = structuredClone(cases.all.config);
  let proposal = null;
  for (const [id, { variant }] of Object.entries(candidates).sort(
    (a, b) => b[1].score - a[1].score,
  )) {
    config.experiment.variants[id] = variant;
    const plan = compilePlan(resolveProfile(validateConfig(config)));
    if (
      plan.used > cases.all.receipt.used ||
      !Object.entries(config.experiment.variants).every(([k, v]) =>
        plan.decisions.some(
          (d) => d.id === k && d.variant === v && d.reason === "selected",
        ),
      )
    ) {
      delete config.experiment.variants[id];
      continue;
    }
    proposal = {
      config: structuredClone(config),
      receipt: receipt(plan),
      needsHoldout: true,
    };
  }
  return {
    model,
    style,
    questions: groups.length,
    scores,
    pairs,
    candidates,
    proposal,
  };
}
if (import.meta.main)
  console.log(
    JSON.stringify(
      effects(JSON.parse(readFileSync(process.argv[2], "utf8"))),
      null,
      2,
    ),
  );
