import { formatDiagnostic } from "../../dist/plugin/diagnostic.js";
import test from "node:test";
import assert from "node:assert/strict";
import * as api from "../../dist/index.js";
import { compileText } from "../../dist/v1/planner.js";
import { glossaryPrefix } from "../../dist/v1/glossary.js";

const glossary = [
  { term: "Codex" },
  { term: "Repository", translation: "저장소" },
];
const config = (defaults, patch = {}) =>
  api.validateConfig({ schemaVersion: 1, defaults, ...patch });
const preview = (...args) => api.previewContext(config(...args));
test("the default keeps the full glossary, styleFirst protects style, and preview prices both together", () => {
  const base = preview({}).plan;
  const legacy = preview({ glossary });
  const explicit = preview({ glossary, glossaryPolicy: "all" }).plan;
  assert.deepEqual(explicit, {
    ...legacy.plan,
    sources: {
      __proto__: null,
      ...legacy.plan.sources,
      glossaryPolicy: "defaults",
    },
    trace: {
      __proto__: null,
      ...legacy.plan.trace,
      glossaryPolicy: ["defaults"],
    },
  });
  assert.deepEqual(legacy.plan.glossaryUsage, {
    included: 2,
    total: 2,
    fullCost: 92,
  });
  assert.deepEqual(api.budgetPreview(legacy.profile, legacy.plan, base), {
    lost: ["discourse", "translationese"],
    omitted: 0,
    fullBudget: 372,
    additional: 92,
  });
  const style = { glossary, glossaryPolicy: "styleFirst" };
  const { profile, plan } = preview(style);
  assert.equal(plan.text, base.text);
  assert.equal(plan.used, 280);
  assert.deepEqual(api.budgetPreview(profile, plan, base), {
    lost: [],
    omitted: 2,
    fullBudget: 372,
    additional: 92,
  });
  for (const maxTokens of [371, 372]) {
    const result = preview({ ...style, budget: { maxTokens } });
    assert.equal(result.plan.glossaryUsage.included, maxTokens === 372 ? 2 : 0);
    assert.equal(compileText(result.profile), result.plan.text);
  }
  assert.equal(
    api.impactDetails(config({ glossary }), config(style))[0].effects.main,
    "output",
  );
});

for (const costModel of ["flash-v4", "utf8"])
  test(
    costModel +
      " priority keeps complete escaped pairs at the exact boundary and skips oversized entries",
    () => {
      const row = { term: '가"🦊', translation: "나\\다", important: true };
      const list = JSON.stringify([[row.term, row.translation]]);
      const price =
        costModel === "utf8"
          ? Buffer.byteLength(glossaryPrefix + list) + 1
          : 56 + Buffer.byteLength(list);
      const mandatory = preview({ budget: { maxTokens: 65536 } }, { costModel })
        .plan.decisions.slice(0, 2)
        .reduce((n, d) => n + d.cost, 0);
      const defaults = {
        glossaryPolicy: "priority",
        glossary: [
          { term: "early" },
          { term: "x".repeat(100), important: true },
          row,
          { term: "late", important: true },
        ],
      };
      const run = (n, rows = defaults.glossary) =>
        config(
          { ...defaults, glossary: rows, budget: { maxTokens: mandatory + n } },
          { costModel },
        );
      const doc = run(price);
      const { plan, profile } = api.previewContext(doc);
      assert.equal(plan.used, mandatory + price);
      assert.equal(plan.glossaryUsage.included, 1);
      assert.ok(plan.text.endsWith(glossaryPrefix + list));
      assert.equal(compileText(profile), plan.text);
      const record = api.receipt(plan);
      const report = formatDiagnostic("cost", plan, "preview", "");
      assert.match(report, /용어집 1\/4개 적용 · 예산 부족으로 3개 생략/);
      assert.doesNotMatch(report, /🦊|early|late/);
      assert.doesNotMatch(JSON.stringify(record), /🦊|early|late/);
      assert.equal(api.replay(doc, {}, record).text, plan.text);
      const under = api.previewContext(run(price - 1, [row])).plan;
      assert.equal(under.glossaryUsage.included, 0);
      assert.ok(!under.text.includes(glossaryPrefix));
      assert.equal(
        under.decisions.find((d) => d.id === "glossary").reason,
        "budget",
      );
      const restored = api.previewContext(
        run(price + api.budgetPreview(profile, plan).additional),
      ).plan;
      assert.equal(restored.glossaryUsage.included, 4);
      assert.equal(restored.used, restored.budget);
    },
  );

test("equal priorities follow list order and required and preferred instructions retain precedence", () => {
  const defaults = {
    glossaryPolicy: "priority",
    glossary: [
      { term: "aaa" },
      { term: "bbb" },
      { term: "ccc", important: true },
    ],
    instructions: [
      { id: "a", text: "one" },
      { id: "b", text: "two", priority: "preferred" },
    ],
  };
  const { plan } = preview({
    ...defaults,
    budget: { maxTokens: 89 + 8 + 56 + 13 },
  });
  assert.ok(
    plan.text.endsWith("one\ntwo\n" + glossaryPrefix + '["aaa","ccc"]'),
  );
  assert.throws(
    () => config({ ...defaults, budget: { maxTokens: 92 } }),
    /budget/,
  );
});
test("policy inherits independently of terms, stays local to children and requires explicit sharing", () => {
  const doc = config(
    { glossaryPolicy: "priority" },
    {
      children: "delegate",
      projects: { "/app": { glossary } },
      sessions: { main: { glossaryPolicy: "styleFirst" } },
    },
  );
  const parent = { cwd: "/app", id: "main" };
  assert.equal(
    api.previewContext(doc, parent).profile.glossaryPolicy,
    "styleFirst",
  );
  const { profile } = api.previewContext(
    doc,
    { cwd: "/app", id: "child", origin: "subagent" },
    parent,
  );
  assert.equal(profile.glossaryPolicy, "priority");
  assert.equal(api.sharePreview(profile).profile.glossaryPolicy, undefined);
  assert.equal(
    api.sharePreview(profile, true).profile.glossaryPolicy,
    "priority",
  );
  assert.deepEqual(api.sharePreview(profile, true).profile.glossary, glossary);
  assert.throws(() => api.compatibleConfig(doc, 35), /glossaryPolicy/);
  assert.throws(
    () =>
      api.compatibleConfig(
        config({ glossary: [{ term: "x", important: false }] }),
        35,
      ),
    /glossaryPolicy/,
  );
  assert.deepEqual(api.compatibleConfig(doc, 36), doc);
  assert.equal(
    preview({ glossary, glossaryPolicy: "priority" }, { reset: true }).plan
      .glossaryUsage,
    undefined,
  );
});

test("adaptive preview prices full variants even when compact forms avoid omissions", () => {
  const { plan, profile } = preview(
    { budget: { maxTokens: 279 } },
    { adaptive: true },
  );
  assert.ok(plan.decisions.some((d) => d.variant === "compact"));
  assert.ok(!plan.decisions.some((d) => d.reason === "budget"));
  assert.deepEqual(api.budgetPreview(profile, plan), {
    lost: [],
    omitted: 0,
    fullBudget: 280,
    additional: 1,
  });
});
