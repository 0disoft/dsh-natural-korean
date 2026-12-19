import {
  compilePlan,
  modelCost,
  resolveProfile,
  validateConfig,
  receipt,
} from "../dist/index.js";
import { optional } from "../dist/rules/registry.js";
import { full } from "./datasets/full.mjs";
import { digest } from "./session.mjs";
export const presets = {
  default: {},
  light: { mode: "light" },
  detailed: { mode: "detailed" },
  business: { style: "business" },
  development: { style: "technical" },
  glossary: {
    glossary: [
      { term: "Codex" },
      { term: "Repository", translation: "저장소" },
    ],
  },
};
export function experiments(
  style = "technical",
  model = "deepseek-flash",
  preset,
) {
  if (preset !== undefined && !Object.hasOwn(presets, preset))
    throw Error("Unknown preset");
  const dataset = digest(full.filter((x) => x.split === "development"));
  const common = {
    schemaVersion: 1,
    adaptive: preset === undefined,
    ...(modelCost(model) === "utf8"
      ? { costModel: "utf8", budget: { maxTokens: 1500 } }
      : {}),
    ...(preset
      ? { defaults: presets[preset] }
      : { children: "local", defaults: { style, mode: "detailed" } }),
  };
  function sample(disabled, variants = {}) {
    const config = validateConfig({
      ...common,
      experiment: { model, dataset, variants },
      rules: Object.fromEntries(disabled.map((id) => [id, "off"])),
    });
    const plan = compilePlan(resolveProfile(config));
    return { config, receipt: receipt(plan) };
  }
  const all = sample([]),
    selected = all.receipt.decisions
      .filter((d) => optional.includes(d.id) && d.reason === "selected")
      .map((d) => d.id);
  const cases = { all };
  for (const [i, id] of selected.entries()) {
    cases[id] = sample([id]);
    for (const other of selected.slice(i + 1))
      cases[id + "+" + other] = sample([id, other]);
    if (!common.adaptive) continue;
    for (const variant of [
      "compact",
      "standard",
      "detailed",
      "contextual",
      "nuance",
    ]) {
      const result = sample([], { [id]: variant });
      // A shorter variant can cause the planner to expand another rule.
      // Exclude these confounded comparisons from single-rule trials.
      if (
        variant === "nuance" &&
        result.receipt.decisions.some(
          (d, i) =>
            d.id !== id &&
            (d.variant !== all.receipt.decisions[i].variant ||
              d.reason !== all.receipt.decisions[i].reason),
        )
      )
        continue;
      if (
        result.receipt.contentHash !== all.receipt.contentHash &&
        result.receipt.decisions.some(
          (d) => d.id === id && d.variant === variant,
        )
      )
        cases[id + ":" + variant] = result;
    }
  }
  return cases;
}
if (import.meta.main)
  console.log(
    JSON.stringify(
      experiments(process.argv[2], process.argv[3], process.argv[4]),
      null,
      2,
    ),
  );
