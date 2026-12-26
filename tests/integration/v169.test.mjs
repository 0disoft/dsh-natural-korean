import test from "node:test";
import assert from "node:assert/strict";
import { previewContext, validateConfig } from "../../dist/index.js";
import { budgetPreview } from "../../dist/v1/planner.js";
import {
  comparisonBudgets,
  chooseComparison,
} from "../../client/comparison-budget.js";
import { editorPreview } from "../../client/editor-preview.js";

const config = (patch = {}) => validateConfig({ schemaVersion: 1, ...patch });
test("Global previews belong only to the validated draft and its saved document", () => {
  const before = config();
  const valid = config({ instructions: chooseComparison([], "subject") });
  const calls = [];
  const checked = editorPreview(valid, before, (...args) => {
    calls.push(args);
    return previewContext(...args);
  });
  assert.equal(checked.resolve(valid, {}).plan, checked.plan);
  assert.equal(
    checked.resolve(valid, { id: undefined, origin: undefined }).profile,
    checked.profile,
  );
  const previous = checked.resolve(before);
  assert.equal(checked.resolve(before).plan, previous.plan);
  assert.deepEqual(calls, [[valid], [before]]);
  assert.deepEqual(
    checked.budget,
    budgetPreview(checked.profile, checked.plan, previous.plan),
  );
  assert.ok(checked.budget.lost.length > 0);
  assert.deepEqual(
    comparisonBudgets(checked).find((row) => row.current).lost,
    [],
  );
  const replacement = config({ defaults: { tone: "casual" } });
  assert.deepEqual(checked.resolve(replacement), previewContext(replacement));
  assert.equal(calls.length, 3);
  assert.notEqual(editorPreview(valid, before).plan, checked.plan);
});

test("Invalid saved profiles do not block review of a repaired draft", () => {
  const before = { ...config(), defaults: { use: ["missing"] } };
  const valid = config();
  const checked = editorPreview(valid, before);
  assert.throws(() => checked.resolve(before), /missing/);
  assert.deepEqual(checked.plan, previewContext(valid).plan);
  assert.deepEqual(
    checked.budget,
    budgetPreview(checked.profile, checked.plan),
  );
});

test("Project, session, task and parent inputs never consume a global or stale delegated result", () => {
  const valid = config({
    children: "delegate",
    tasks: { reviewer: "review" },
    profiles: { review: { style: "review" } },
    projects: { "/work": { tone: "casual" } },
    sessions: {
      main: {
        instructions: [{ id: "note", text: "부모 지침", delegate: true }],
      },
      child: { length: "short" },
    },
  });
  const { resolve, plan } = editorPreview(valid);
  const child = { id: "child", origin: "subagent", cwd: "/work" };
  const parent = { id: "main", cwd: "/work" };
  for (const [header, source] of [
    [{ cwd: "/work" }],
    [{ id: "child" }],
    [{ agentPreset: "reviewer" }],
    [{ origin: "subagent" }],
    [{ parentSession: "main" }],
    [child, parent],
    [child, { ...parent, cwd: "/other" }],
    [child],
    [{}, parent],
  ]) {
    const result = resolve(valid, header, source);
    assert.notEqual(result.plan, plan);
    assert.deepEqual(result, previewContext(valid, header, source));
  }
  assert.match(resolve(valid, child, parent).plan.text, /부모 지침/);
  assert.doesNotMatch(resolve(valid, child).plan.text, /부모 지침/);
  assert.equal(resolve(valid).plan, plan);
});

test("Each six-row comparison plans only five alternatives with 0, 50 or 64 terms", () => {
  for (const n of [0, 50, 64]) {
    for (const version of [
      null,
      "1.48",
      "1.49",
      "list",
      "subject",
      "combined",
    ]) {
      const valid = config({
        instructions: chooseComparison([], version),
        defaults: {
          glossaryPolicy: "priority",
          glossary: Array.from({ length: n }, (_, i) => ({ term: "name" + i })),
        },
      });
      const checked = editorPreview(valid);
      const calls = [];
      const rows = comparisonBudgets(checked, (doc) => {
        calls.push(doc.instructions);
        return previewContext(doc);
      });
      assert.equal(rows.length, 6);
      assert.equal(calls.length, 5);
      assert.equal(rows.filter((r) => r.current).length, 1);
      assert.equal(rows.find((r) => r.current).version, version);
      assert.deepEqual(
        calls,
        rows
          .filter((r) => !r.current)
          .map((r) => chooseComparison(valid.instructions, r.version)),
      );
      for (const row of rows) {
        const { profile, plan } = previewContext({
          ...valid,
          instructions: chooseComparison(valid.instructions, row.version),
        });
        const budget = budgetPreview(profile, plan, checked.plan);
        assert.deepEqual(row, {
          version: row.version,
          current: row.version === version,
          used: plan.used,
          budget: plan.budget,
          ...budget,
          status: !row.version
            ? "disabled"
            : plan.decisions.some(
                  (d) =>
                    d.id === "instruction:nk-precision-order" &&
                    d.reason === "selected",
                )
              ? "precisionIncluded"
              : "precisionOmitted",
        });
      }
    }
  }
});
