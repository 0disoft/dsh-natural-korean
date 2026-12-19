import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import {
  comparisonVariants,
  precisionOption,
  guidance,
  previousGuidance,
} from "../../client/precision.js";
import {
  validateConfig,
  previewContext,
  receipt,
  budgetPreview,
} from "../../dist/index.js";
import { preparePrecision } from "../../benchmarks/precision.mjs";
import { ordering } from "../../benchmarks/datasets/ordering.mjs";
import { reviewFormat } from "../../benchmarks/format-review.mjs";
import { verifyPair, reviewRows } from "../../benchmarks/protocol.mjs";
import { digest } from "../../benchmarks/session.mjs";

const preview = (doc) =>
  previewContext(validateConfig({ schemaVersion: 1, ...doc }));
const option = (rows) => precisionOption("order", rows);
const saved = option(precisionOption("roles", []).toggle()).toggle();
test("comparison variants require explicit selection, survive serialization and revert independently", () => {
  assert.equal(option(saved).version, "1.49");
  assert.equal(precisionOption("sentence", []).versions.length, 2);
  const choices = {
    1.48: previousGuidance.order,
    1.49: guidance.order,
    ...comparisonVariants,
  };
  for (const [key, text] of Object.entries(choices)) {
    const rows = option(saved).switchVersion(key);
    const loaded = JSON.parse(JSON.stringify(rows));
    assert.equal(option(loaded).version, key);
    assert.equal(option(loaded).text, text);
    assert.deepEqual(option(loaded).switchVersion("1.49"), saved);
    assert.deepEqual(option(loaded).toggle(), saved.slice(0, 1));
    assert.equal(option(loaded).switchVersion("unknown"), loaded);
    for (const costModel of ["utf8", "flash-v4"]) {
      const doc = {
        instructions: loaded,
        costModel,
        budget: { maxTokens: costModel === "utf8" ? 1024 : 280 },
      };
      const { profile, plan } = preview(doc);
      const { fullBudget } = budgetPreview(profile, plan);
      const fit = preview({ ...doc, budget: { maxTokens: fullBudget } }).plan;
      assert.equal(
        fit.text,
        [
          preview({ costModel, budget: { maxTokens: fullBudget } }).plan.text,
          guidance.roles,
          text,
        ].join("\n"),
      );
    }
  }
});
test("edited comparison instructions and duplicate destinations cannot be overwritten", () => {
  const custom = { ...saved[1], text: "내가 수정한 지침" };
  const rows = [custom];
  assert.equal(option(rows).toggle(), rows);
  assert.equal(option(rows).switchVersion("combined"), rows);
  const extra = { ...custom, id: "personal", text: comparisonVariants.list };
  const collision = [...saved, extra];
  assert.deepEqual(option(collision).conflicts, ["list"]);
  assert.equal(option(collision).switchVersion("list"), collision);
  assert.equal(option(collision).switchVersion("subject")[2], extra);
  assert.ok(option([extra]).blocked);
});
test("ordering isolates the two clauses with identical base guidance and a shared cap", (t) => {
  const dir = preparePrecision("ordering");
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const read = (f) => JSON.parse(readFileSync(f, "utf8"));
  const plan = read(join(dir, "plan.json")),
    receipts = read(join(dir, "receipts.json"));
  assert.equal(plan.maxCalls, 200);
  assert.equal(plan.emptyRetries, 0);
  assert.equal(plan.limit, 40);
  assert.equal(plan.split, "ordering");
  const configs = Object.fromEntries(
    plan.arms.map((a) => [a.id, read(a.config)]),
  );
  assert.equal(
    new Set(Object.values(configs).map((c) => c.budget.maxTokens)).size,
    1,
  );
  assert.equal(
    comparisonVariants.combined,
    comparisonVariants.list + " " + comparisonVariants.subject,
  );
  const original = preview({}).plan;
  for (const [arm, text] of Object.entries({
    baseline: "",
    order149: guidance.order,
    ...comparisonVariants,
  })) {
    const { plan: p } = preview(configs[arm]);
    assert.deepEqual(receipt(p), receipts[arm]);
    assert.deepEqual(p.active, original.active);
    assert.equal(p.text, original.text + (text ? "\n" + text : ""));
  }
});
test("matched list conditions retain requested order and allow synonyms without a list", () => {
  const ids = ordering.map((r) => r.id);
  assert.equal(new Set(ids).size, 40);
  assert.equal(ordering.filter((r) => r.group === "control").length, 4);
  for (const same of ordering.filter((r) => r.group === "same")) {
    const [, opposite, none] = ordering.filter((r) => r.source === same.id);
    assert.equal(
      same.prompt.replace(
        same.keep.join(", "),
        [...same.keep].reverse().join(", "),
      ),
      opposite.prompt,
    );
    assert.equal(
      same.prompt.replace(
        " 다음 표현은 그대로 써 줘: " + same.keep.join(", ") + ".",
        "",
      ),
      none.prompt,
    );
    assert.deepEqual(none.keep, []);
    assert.deepEqual(same.constraints, opposite.constraints);
  }
  const row = ordering.find((r) => r.group === "opposite");
  assert.deepEqual(
    reviewFormat(row, "신관은 구관보다 층수가 많고 면적은 좁다."),
    [],
  );
  assert.deepEqual(
    reviewFormat(row, "신관은 구관보다 면적이 좁고 층수는 많다."),
    ["비교 항목 순서 확인"],
  );
  assert.deepEqual(
    reviewFormat(
      ordering.find((r) => r.group === "none"),
      "신관은 구관보다 층이 더 많고 더 좁다.",
    ),
    [],
  );
  const meta = {
    provider: "test",
    model: "test",
    host: "test",
    dataset: digest(ordering),
    variant: "base",
    prompt: null,
  };
  verifyPair([meta, meta], ids);
  assert.throws(
    () => verifyPair([meta, meta], ids.slice(1)),
    /Incomplete ordering/,
  );
  assert.deepEqual(
    reviewRows(Object.fromEntries(ids.map((id) => [id, true]))),
    ordering,
  );
});
