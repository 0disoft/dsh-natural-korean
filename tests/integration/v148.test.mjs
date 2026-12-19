import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { guidance, precisionOption } from "../../client/precision.js";
import { budgetField } from "../../client/preferences.js";
import {
  previewContext,
  validateConfig,
  receipt,
  budgetPreview,
} from "../../dist/index.js";
import { preparePrecision } from "../../benchmarks/precision.mjs";
import { precision } from "../../benchmarks/datasets/precision.mjs";
import { verifyPair, reviewRows } from "../../benchmarks/protocol.mjs";
import { reviewFormat } from "../../benchmarks/format-review.mjs";
import { digest } from "../../benchmarks/session.mjs";

const base = { schemaVersion: 1 };
const preview = (doc) => previewContext(validateConfig(doc));
const keys = Object.keys(guidance);
test("precision controls preserve edited instructions, the item cap and child sharing", () => {
  const original = [
    { id: "personal", text: "내 문체", priority: "required", delegate: true },
  ];
  const option = precisionOption("roles", original);
  const selected = option.toggle();
  assert.equal(selected[1].delegate, false);
  assert.deepEqual(precisionOption("roles", selected).toggle(), original);
  for (const patch of [
    { text: "사용자가 수정함" },
    { priority: "required" },
    { delegate: true },
    { id: "mine" },
  ]) {
    const items = [{ ...selected[1], ...patch }];
    const blocked = precisionOption("roles", items);
    assert.ok(blocked.blocked);
    assert.equal(blocked.toggle(), items);
  }
  const full = Array.from({ length: 64 }, (_, i) => ({
    id: String(i),
    text: "x",
  }));
  assert.equal(precisionOption("order", full).toggle(), full);
});

test("all eight combinations fit explicitly without displacing existing guidance", () => {
  const defaultPlan = preview(base).plan;
  assert.equal(
    receipt(defaultPlan).planId,
    "53ac1ade43381f37bf1861a198542d49bef9b076bdc2fc7178e5647fb6b41d43",
  );
  for (const costModel of ["flash-v4", "utf8"]) {
    for (let mask = 0; mask < 8; mask++) {
      const selected = keys.filter((_, i) => mask & (1 << i));
      const instructions = selected.reduce(
        (list, key) => precisionOption(key, list).toggle(),
        [],
      );
      const doc = {
        ...base,
        costModel,
        instructions,
        defaults: { use: ["team"] },
        profiles: { team: { budget: { maxTokens: 300 } } },
      };
      const { plan, profile } = preview(doc);
      const { fullBudget } = budgetPreview(profile, plan);
      const fitted = {
        ...doc,
        ...budgetField(doc, plan.budget).patch(fullBudget),
      };
      const result = preview(fitted).plan;
      assert.deepEqual(result.active, defaultPlan.active);
      assert.equal(
        result.text,
        [defaultPlan.text, ...selected.map((k) => guidance[k])].join("\n"),
      );
      assert.equal(result.used, fullBudget);
      assert.equal(result.budget, fullBudget);
      assert.equal(doc.profiles.team.budget.maxTokens, 300);
      const cleared = previewContext(
        validateConfig({ ...fitted, projects: { "/p": { instructions: [] } } }),
        { cwd: "/p" },
      ).plan;
      assert.equal(cleared.text, defaultPlan.text);
    }
  }
});

test("precision preflight keeps the six default rules and all three control groups", (t) => {
  const dir = preparePrecision();
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const read = (p) => JSON.parse(readFileSync(p, "utf8"));
  const plan = read(join(dir, "plan.json"));
  const receipts = read(join(dir, "receipts.json"));
  assert.equal(plan.maxCalls, 60);
  assert.equal(plan.emptyRetries, 0);
  assert.equal(new Set(Object.values(receipts).map((r) => r.planId)).size, 5);
  const caps = new Set();
  for (const arm of plan.arms) {
    const p = preview(read(arm.config)).plan;
    assert.equal(p.active.length, 6);
    assert.deepEqual(receipt(p), receipts[arm.id]);
    caps.add(p.budget);
  }
  assert.equal(caps.size, 1);
  const ids = precision.map((q) => q.id);
  const meta = {
    provider: "test",
    model: "test",
    host: "test",
    dataset: digest(precision),
    variant: "base",
    prompt: null,
  };
  verifyPair([meta, meta], ids);
  assert.throws(
    () => verifyPair([meta, meta], ids.slice(1)),
    /Incomplete precision/,
  );
  assert.deepEqual(
    reviewRows(Object.fromEntries(ids.map((id) => [id, true]))),
    precision,
  );
  for (const k of keys)
    assert.equal(precision.filter((r) => r.group === k).length, 4);
  const title = precision.find((r) => r.constraints.exactTitle);
  assert.deepEqual(reviewFormat(title, "정원 48명"), []);
  assert.ok(reviewFormat(title, "정원은 48명입니다.").length);
});
