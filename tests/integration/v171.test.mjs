import { comparisonBudgets } from "../../client/comparison-budget.js";
import { dictionaries, sourceLabel } from "../../client/dictionary.js";
import test from "node:test";
import assert from "node:assert/strict";
import { validateConfig, previewContext } from "../../dist/index.js";
import { runtime } from "../../dist/v1/runtime.js";
import { editorContext } from "../../dist/v1/execution.js";
import {
  candidateTargets,
  candidatePatch,
  scopedCandidates,
} from "../../client/scoped-candidates.js";
import { precisionInstruction } from "../../client/precision.js";
import { precisionSummary } from "../../client/scoped-precision.js";

const item = (version) => precisionInstruction("order", version);
const doc = {
  schemaVersion: 1,
  instructions: [item("list")],
  budget: { maxTokens: 2000 },
  defaults: {
    glossaryPolicy: "priority",
    glossary: Array.from({ length: 50 }, (_, i) => ({ term: "name" + i })),
  },
  projects: {
    "/work/./": { budget: { maxTokens: 280 } },
    "/other": { instructions: [item("combined")] },
  },
  sessions: {
    review: { instructions: [item("subject")] },
    unrelated: { tone: "casual" },
  },
};
const setup = (raw, header, parent) => {
  const valid = validateConfig(raw);
  const base = editorContext(valid, header, parent);
  return { valid, header, parent, base };
};
test("Compare only one target, then round-trip every draft without rewriting sibling scopes", () => {
  const header = { cwd: "/work/sub", id: "review" };
  const ctx = setup(doc, header);
  const targets = candidateTargets(ctx.valid, header);
  assert.deepEqual(targets, [
    { group: "projects", id: "/work" },
    { group: "sessions", id: "review" },
  ]);
  const snapshot = structuredClone(doc);
  for (const target of targets) {
    let calls = 0;
    const rows = scopedCandidates(ctx, target, (...args) => {
      calls++;
      return editorContext(...args);
    });
    assert.equal(rows.length, 6);
    assert.equal(calls, 5);
    assert.equal(rows.find((r) => r.current).result, ctx.base);
    assert.deepEqual(doc, snapshot);
    for (const row of rows) {
      const draft = { ...doc, ...candidatePatch(doc, target, row.version) };
      assert.equal(draft.instructions, doc.instructions);
      assert.deepEqual(Object.keys(draft.projects), Object.keys(doc.projects));
      assert.equal(draft.projects["/other"], doc.projects["/other"]);
      assert.equal(draft.sessions.unrelated, doc.sessions.unrelated);
      if (target.group === "projects") {
        assert.equal(draft.sessions, doc.sessions);
        assert.equal(row.source, "session:review");
        assert.equal(row.overridden, !!row.version);
      } else {
        assert.equal(draft.projects, doc.projects);
        if (!row.version)
          assert.ok(!Object.hasOwn(draft.sessions.review, "instructions"));
      }
      const saved = validateConfig(JSON.parse(JSON.stringify(draft)));
      const actual = editorContext(saved, header);
      assert.deepEqual(actual.plan, row.result.plan);
      assert.deepEqual(actual.terms, row.result.terms);
      assert.deepEqual(
        previewContext(saved, header).plan.active,
        row.result.plan.active,
      );
    }
  }
});
test("Local budgets, explicit clears and manual entries remain distinct", () => {
  const ctx = setup(doc, { cwd: "/work" });
  const [target] = candidateTargets(ctx.valid, ctx.header);
  const rows = scopedCandidates(ctx, target);
  assert.equal(rows[0].source, "global");
  assert.equal(rows.find((r) => r.version === "combined").status, "budget");
  assert.ok(previewContext(ctx.valid).plan.text.includes(item("list").text));
  for (const instructions of [[], [{ ...item("list"), text: "custom" }]]) {
    const raw = { ...doc, projects: { "/work": { instructions } } };
    assert.deepEqual(scopedCandidates(setup(raw, ctx.header), target), []);
    assert.deepEqual(
      candidatePatch(raw, target, "subject").projects,
      raw.projects,
    );
  }
  const other = { id: "personal", text: "note" };
  const raw = {
    ...doc,
    projects: { "/work": { instructions: [other, item("list")] } },
  };
  assert.deepEqual(
    candidatePatch(raw, target, "").projects["/work"].instructions,
    [other],
  );
});
test("Session previews use actual parent delegation and report local fallback", () => {
  const raw = {
    schemaVersion: 1,
    children: "delegate",
    sessions: {
      child: {},
      main: { instructions: [{ ...item("subject"), delegate: true }] },
    },
  };
  const header = { cwd: "/work", id: "child", origin: "subagent" };
  const parent = { cwd: "/work", id: "main" };
  const target = { group: "sessions", id: "child" };
  const ctx = setup(raw, header, parent);
  const rows = scopedCandidates(ctx, target);
  assert.equal(rows[0].source, "parent");
  assert.equal(
    precisionSummary(rows[0].result, ctx.valid, header, parent)[0].source,
    "parent",
  );
  for (const row of rows.slice(1)) {
    assert.equal(row.source, "session:child");
    const saved = validateConfig({
      ...raw,
      ...candidatePatch(raw, target, row.version),
    });
    assert.deepEqual(
      previewContext(saved, header, parent).plan,
      row.result.plan,
    );
  }
  for (const row of scopedCandidates(setup(raw, header), target))
    assert.equal(row.result.diagnostics[0].code, "unavailable");
});

test("An identical defaults instruction overrides the global slot even when switched off", () => {
  const ctx = setup(
    {
      schemaVersion: 1,
      instructions: [item("list")],
      defaults: { instructions: [item("list")] },
    },
    {},
  );
  const rows = comparisonBudgets({ valid: ctx.valid, ...ctx.base });
  assert.equal(rows.length, 6);
  assert.ok(rows.every((row) => row.status === "comparisonOverride"));
  assert.equal(
    ctx.base.profile.sources["instruction:nk-precision-order"],
    "defaults",
  );
  for (const ui of Object.values(dictionaries)) {
    assert.equal(
      sourceLabel((k) => ui[k], "defaults"),
      ui.basic,
    );
    assert.equal(
      sourceLabel((k) => ui[k], "project:C:/work"),
      ui.projects + " · C:/work",
    );
  }
});

test("A replacing session cannot offer edits to an excluded project", () => {
  const raw = { ...doc, sessions: { review: { inheritance: "replace" } } };
  const ctx = setup(raw, { cwd: "/work/sub", id: "review" });
  const [session] = candidateTargets(ctx.valid, ctx.header);
  assert.deepEqual(candidateTargets(ctx.valid, ctx.header), [
    { group: "sessions", id: "review" },
  ]);
  assert.deepEqual(
    scopedCandidates(ctx, { group: "projects", id: "/work" }),
    [],
  );
  const inherited = scopedCandidates(ctx, session)[0];
  assert.equal(inherited.effective, "list");
  assert.equal(inherited.source, "global");
  const merged = setup(doc, ctx.header);
  const shadowed = scopedCandidates(merged, {
    group: "projects",
    id: "/work",
  }).find((r) => r.version === "combined");
  assert.equal(shadowed.effective, "subject");
  assert.equal(shadowed.overridden, true);
});

test("A project edit survives reload and removal restores global order without a session override", () => {
  const header = { cwd: "/work/sub" };
  const path = "/work/./";
  const layer = { budget: { maxTokens: 2000 }, tone: "casual" };
  const original = { ...doc, projects: { ...doc.projects, [path]: layer } };
  let draft = original;
  const input = { document: JSON.stringify(original) };
  const run = runtime(input);
  const initial = run(header);
  assert.ok(initial.plan.text.includes(item("list").text));
  for (const version of ["subject", "combined", ""]) {
    const ctx = setup(draft, header);
    const [target] = candidateTargets(ctx.valid, header);
    assert.deepEqual(target, { group: "projects", id: "/work" });
    const row = scopedCandidates(ctx, target).find((r) => r.version === version);
    assert.equal(row.status, "selected");
    const source = version ? "project:/work" : "global";
    assert.equal(row.source, source);
    draft = { ...draft, ...candidatePatch(draft, target, version) };
    assert.deepEqual(draft.projects, {
      ...original.projects,
      [path]: version ? { ...layer, instructions: [item(version)] } : layer,
    });
    input.document = JSON.stringify(draft);
    const applied = run(header);
    assert.equal(applied.error, "");
    assert.equal(applied.plan.sources["instruction:nk-precision-order"], source);
    assert.ok(applied.plan.text.includes(item(version || "list").text));
    assert.deepEqual(applied.plan, row.result.plan);
    draft = JSON.parse(input.document);
  }
  assert.deepEqual(draft, original);
  assert.deepEqual(run(header), initial);
});

test("Duplicate text cannot hide the current global or scoped comparison", () => {
  const instructions = [
    item("list"),
    { ...item("list"), id: "duplicate" },
    { ...item("subject"), id: "other" },
  ];
  const global = setup({ schemaVersion: 1, instructions }, {});
  const local = setup(
    { schemaVersion: 1, projects: { "/work": { instructions } } },
    { cwd: "/work" },
  );
  for (const rows of [
    comparisonBudgets({ valid: global.valid, ...global.base }),
    scopedCandidates(local, { group: "projects", id: "/work" }),
  ]) {
    assert.deepEqual(
      rows.filter((row) => row.current).map((row) => row.version),
      ["list"],
    );
    assert.ok(!rows.some((row) => row.version === "subject"));
    assert.ok(rows.some((row) => row.version === "combined"));
  }
});
