import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { guidance, precisionOption } from "../client/precision.js";
import {
  validateConfig,
  previewContext,
  budgetPreview,
  receipt,
} from "../dist/index.js";
import { precision } from "./datasets/precision.mjs";

// All arms get the same cap. A missing default rule would confound the comparison.
export function preparePrecision() {
  const keys = Object.keys(guidance);
  const all = keys.map((key) => precisionOption(key, []).toggle()[0]);
  const { profile, plan } = previewContext(
    validateConfig({ schemaVersion: 1, instructions: all }),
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
  const arms = ["baseline", ...keys, "combined"].map((id) => {
    const instructions =
      id === "baseline"
        ? []
        : id === "combined"
          ? all
          : [all[keys.indexOf(id)]];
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
    split: "precision",
    limit: precision.length,
    maxCalls: precision.length * arms.length,
    emptyRetries: 0,
    arms,
  });
  return dir;
}
if (import.meta.main) console.log(preparePrecision());
