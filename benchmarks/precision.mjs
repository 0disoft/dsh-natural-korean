import { shortStudy, positionStudy, attributionStudy } from "./short-study.mjs";
import { splits } from "./datasets/registry.mjs";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { precisionInstruction } from "../client/precision.js";
import {
  validateConfig,
  previewContext,
  budgetPreview,
  receipt,
} from "../dist/index.js";

// All arms get the same cap. A missing default rule would confound the comparison.
function historicalStudy(split) {
  assert.ok(["precision", "focus", "ordering"].includes(split));

  // Pin each historical arm independently of the editor's initial selection.
  const roles = precisionInstruction("roles", "1.48");
  const order = precisionInstruction("order", "1.49");
  const sentence = precisionInstruction("sentence", "1.49");
  const all = [roles, order, sentence];
  const groups = {
    precision: {
      baseline: [],
      roles: [roles],
      order: [order],
      sentence: [sentence],
      combined: all,
    },
    focus: {
      baseline: [],
      order148: [precisionInstruction("order", "1.48")],
      order: [order],
      sentence148: [precisionInstruction("sentence", "1.48")],
      sentence: [sentence],
      combined: [order, sentence],
    },
    ordering: {
      baseline: [],
      order149: [order],
      list: [precisionInstruction("order", "list")],
      subject: [precisionInstruction("order", "subject")],
      combined: [precisionInstruction("order", "combined")],
    },
  }[split];
  const { profile, plan } = previewContext(
    validateConfig({
      schemaVersion: 1,
      instructions: split === "ordering" ? groups.combined : all,
    }),
  );
  const { fullBudget } = budgetPreview(profile, plan);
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
    return { id, variant: "natural", config };
  });
  return { receipts, arms };
}
const studies = new Map([
  ["orderingShort", shortStudy],
  ["positions", positionStudy],
  ["attribution", attributionStudy],
]);
export function precisionStudy(split = "precision") {
  const { arms, ...evidence } =
    studies.get(split)?.() ?? historicalStudy(split);
  const dataset = splits[split].rows;
  return {
    ...evidence,
    plan: {
      provider: "deepseek-official",
      model: "deepseek-flash",
      style: "general",
      split,
      limit: dataset.length,
      maxCalls: dataset.length * arms.length,
      emptyRetries: 0,
      arms,
    },
  };
}
export function preparePrecision(split = "precision") {
  const { receipts, plan, delivery } = precisionStudy(split);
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
  for (const arm of plan.arms) arm.config = write(arm.id, arm.config);
  if (delivery) write("delivery", delivery);
  write("receipts", receipts);
  write("plan", plan);
  return dir;
}
if (import.meta.main) console.log(preparePrecision(process.argv[2]));
