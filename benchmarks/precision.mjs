import { ordering } from "./datasets/ordering.mjs";
import { focus } from "./datasets/focus.mjs";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { precisionOption } from "../client/precision.js";
import {
  validateConfig,
  previewContext,
  budgetPreview,
  receipt,
} from "../dist/index.js";
import { precision } from "./datasets/precision.mjs";

// All arms get the same cap. A missing default rule would confound the comparison.
export function preparePrecision(split = "precision") {
  assert.ok(["precision", "focus", "ordering"].includes(split));
  const dataset = { precision, focus, ordering }[split];
  const keys = ["roles", "order", "sentence"];
  const all = keys.map((key) => precisionOption(key, []).toggle()[0]);
  const [roles, order, sentence] = all;
  const comparison = precisionOption("order", [order]);
  const groups =
    split === "ordering"
      ? {
          baseline: [],
          order149: [order],
          list: comparison.switchVersion("list"),
          subject: comparison.switchVersion("subject"),
          combined: comparison.switchVersion("combined"),
        }
      : split === "focus"
        ? {
            baseline: [],
            order148: precisionOption("order", [order]).switchVersion(),
            order: [order],
            sentence148: precisionOption("sentence", [
              sentence,
            ]).switchVersion(),
            sentence: [sentence],
            combined: [order, sentence],
          }
        : {
            baseline: [],
            roles: [roles],
            order: [order],
            sentence: [sentence],
            combined: all,
          };
  const { profile, plan } = previewContext(
    validateConfig({
      schemaVersion: 1,
      instructions: split === "ordering" ? groups.combined : all,
    }),
  );
  const { fullBudget } = budgetPreview(profile, plan);
  const root = resolve(import.meta.dirname, "../.local");
  mkdirSync(root, { recursive: true });
  const dir = mkdtempSync(join(root, "precision-"));
  const write = (name, data) => {
    const file = join(dir, name + ".json");
    writeFileSync(file, JSON.stringify(data, null, 2), {
      flag: "wx",
      mode: 0o600,
    });
    return file;
  };
  const original = previewContext(validateConfig({ schemaVersion: 1 })).plan;
  const receipts = {};
  const arms = Object.entries(groups).map(([id, instructions]) => {
    const config = validateConfig({
      schemaVersion: 1,
      budget: { maxTokens: fullBudget },
      instructions,
    });
    const { plan } = previewContext(config);
    assert.deepEqual(plan.active, original.active);
    assert.equal(
      plan.text,
      [original.text, ...instructions.map((i) => i.text)].join("\n"),
    );
    receipts[id] = receipt(plan);
    return { id, variant: "natural", config: write(id, config) };
  });
  write("receipts", receipts);
  write("plan", {
    provider: "deepseek-official",
    model: "deepseek-flash",
    style: "general",
    split,
    limit: dataset.length,
    maxCalls: dataset.length * arms.length,
    emptyRetries: 0,
    arms,
  });
  return dir;
}
if (import.meta.main) console.log(preparePrecision(process.argv[2]));
