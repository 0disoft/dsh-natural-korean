import test from "node:test";
import assert from "node:assert/strict";
import {
  impactGroups,
  impactPage,
  validateConfig,
  previewContext,
} from "../../dist/index.js";
import { impactPageContexts } from "../../dist/v1/impact.js";
import { ruleChanges } from "../../dist/v1/rule-changes.js";
import { dictionaries } from "../../client/dictionary.js";
import { variantNames } from "../../dist/v1/variants.js";
const doc = (data = {}) => validateConfig({ schemaVersion: 1, ...data });
const change = (report, id) => report.changes.find((r) => r.id === id);
test("same-ID compact wording, omissions and restoration match the full eligible budget", () => {
  const a = doc(),
    b = doc({ adaptive: true, budget: { maxTokens: 100 }, children: "local" });
  const report = ruleChanges(a, b, {});
  assert.deepEqual(change(report, "grammar"), {
    id: "grammar",
    from: "standard",
    to: "compact",
    reason: "budget",
  });
  assert.equal(report.budget.additional, 180);
  assert.equal(report.budget.fullBudget, 280);
  assert.equal(report.changes.filter((x) => !x.to).length, 3);
  const reverse = ruleChanges(b, a, {});
  assert.equal(change(reverse, "grammar").reason, "budgetRestored");
  assert.equal(change(reverse, "formatting").from, undefined);
  assert.equal(change(reverse, "formatting").reason, "budget");
  const trial = doc({
    adaptive: true,
    experiment: {
      model: "deepseek-flash",
      dataset: "a".repeat(64),
      variants: { grammar: "compact" },
    },
  });
  const explicit = ruleChanges(doc({ adaptive: true }), trial, {});
  assert.equal(change(explicit, "grammar").reason, "variantTest");
  assert.equal(explicit.budget.additional, 0);
});
test("grouped page rows retain exact project, task and session identities without parsing scope labels", () => {
  const cwd = "/workspace · task:app",
    id = "id · session:2",
    agentPreset = "review";
  const a = doc(),
    b = doc({
      children: "local",
      adaptive: true,
      projects: { [cwd]: {}, [cwd + "/sub"]: {} },
      tasks: { review: "writer" },
      profiles: { writer: { rules: { grammar: "off" } } },
      sessions: { [id]: { rules: { translationese: "off" } } },
    });
  const groups = [...impactGroups(a, b)];
  const rows = impactPageContexts(groups);
  assert.deepEqual(
    rows.map((r) => r.change),
    impactPage(groups),
  );
  const header = { cwd: cwd + "/sub", agentPreset, id };
  const i = rows.findIndex((r) =>
    Object.keys(header).every((k) => r.header[k] === header[k]),
  );
  assert.ok(i >= 0);
  assert.deepEqual(impactPageContexts(groups, i, 1)[0].header, header);
  const report = ruleChanges(a, b, header);
  for (const key of ["grammar", "translationese"])
    assert.equal(change(report, key).reason, "off");
  assert.equal(report.after.used, previewContext(b, header).plan.used);
  const replace = doc({ ...b, sessions: { [id]: { inheritance: "replace" } } });
  assert.equal(change(ruleChanges(a, replace, header), "grammar"), undefined);
});
test("delegation, local fallback and disabled scopes show the plans actually applied", () => {
  const parent = { id: "main", cwd: "/app" };
  const header = { cwd: "/app", id: "worker", origin: "subagent" };
  const a = doc({
    children: "delegate",
    sessions: {
      main: {
        style: "technical",
        instructions: [
          { id: "note", text: "PRIVATE", priority: "required", delegate: true },
        ],
      },
    },
  });
  const b = doc({ ...a, childBudget: 1 });
  const report = ruleChanges(a, b, header, parent);
  assert.equal(report.after.diagnostics[0].code, "parentFallback");
  assert.equal(change(report, "technical").from, "standard");
  assert.equal(change(report, "technical").reason, "style");
  assert.equal(report.after.used, previewContext(b, header, parent).plan.used);
  assert.equal(report.after.budget, previewContext(b, header).plan.budget);
  assert.ok(!JSON.stringify(report).includes("PRIVATE"));
  const missing = ruleChanges(a, b, header);
  assert.equal(missing.before.diagnostics[0].code, "unavailable");
  assert.equal(missing.changes.length, 0);
  const disabled = ruleChanges(doc(), doc({ enabled: false }), {});
  assert.equal(change(disabled, "grammar").reason, "disabled");
  assert.equal(disabled.after.used, 0);
});
test("all six dictionaries cover every rule variant and preserve replacement slots", () => {
  for (const ui of Object.values(dictionaries)) {
    for (const name of variantNames) assert.ok(ui["variant_" + name]);
    assert.match(ui.previousReason, /\{reason\}/);
    assert.match(ui.extraBudget, /\{count\}/);
  }
});
