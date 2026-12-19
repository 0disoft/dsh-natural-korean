import test from "node:test";
import assert from "node:assert/strict";
import {
  archiveConfig,
  bundleId,
  previewContext,
  receipt,
  replay,
  restoreConfig,
  validateConfig,
} from "../../dist/index.js";
import {
  variants,
  variantNames,
  variantCosts,
  extended,
  compact,
} from "../../dist/v1/variants.js";
import { nuanceBundleId } from "../../dist/v1/history.js";
import { instructionCost } from "../../dist/v1/budget.js";
import { reservations } from "../../dist/v1/rule-order.js";
import { ids, rules } from "../../dist/rules/registry.js";
import { costs, nuanceCosts } from "../../dist/prompt/costs.js";

test("public variant names, measured wording and cost table order stay aligned", () => {
  assert.deepEqual(variantNames, [
    "compact",
    "standard",
    "detailed",
    "contextual",
    "nuance",
  ]);
  assert.equal(variants.find((v) => v.name === "detailed").texts, extended);
  for (const [bundle, table] of [
    ["standard", costs],
    ["nuance", nuanceCosts],
  ]) {
    const entries = variants
      .filter((v) => v.bundle === bundle)
      .sort((a, b) => a.costOrder - b.costOrder);
    assert.equal(new Set(entries.map((v) => v.costOrder)).size, entries.length);
    const keys = [...new Set(entries.flatMap((v) => Object.values(v.texts)))];
    assert.deepEqual(Object.keys(table).slice(0, keys.length), keys);
    for (const { name, texts } of entries) {
      assert.equal(variantCosts(name), table);
      for (const text of Object.values(texts)) {
        assert.ok(table[text] > 0);
        assert.equal(instructionCost("flash-v4", text, name), table[text] + 1);
        assert.equal(
          instructionCost("utf8", text, name),
          Buffer.byteLength(text) + 1,
        );
      }
    }
  }
});

test("required reservations use the selected fallback name and its actual text", () => {
  for (const id of ids) {
    const calls = [];
    const reserved = reservations(["core", id], 2, (text, name) => {
      calls.push([name, text]);
      return instructionCost("flash-v4", text, name);
    });
    assert.deepEqual(
      calls[0],
      compact[id] ? ["compact", compact[id]] : ["standard", rules[id]],
    );
    assert.deepEqual(reserved, [costs[compact[id] ?? rules[id]] + 1, 0]);
  }
});

test("archives follow requests while receipts follow budget and required-rule selection", () => {
  for (const [maxTokens, required, expected] of [
    [100, false, "compact"],
    [280, false, "nuance"],
    [280, true, "standard"],
  ]) {
    const doc = validateConfig({
      schemaVersion: 1,
      adaptive: true,
      budget: { maxTokens },
      children: "local",
      rules: required ? { grammar: "require" } : {},
      experiment: {
        model: "deepseek-flash",
        dataset: "a".repeat(64),
        variants: { grammar: "nuance" },
      },
    });
    const archive = archiveConfig(doc);
    assert.equal(archive.bundleId, nuanceBundleId);
    const { plan } = previewContext(doc);
    const item = plan.decisions.find((d) => d.id === "grammar");
    assert.equal(item.reason, "selected");
    assert.equal(item.variant, expected);
    const record = receipt(plan);
    assert.equal(
      record.bundleId,
      expected === "nuance" ? nuanceBundleId : bundleId,
    );
    assert.deepEqual(replay(restoreConfig(archive), {}, record), plan);
  }
});
