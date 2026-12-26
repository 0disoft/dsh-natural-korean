import { runtime } from "../../dist/v1/runtime.js";
import { compileText } from "../../dist/v1/planner.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  previewContext,
  validateConfig,
  receipt,
  sharePreview,
  renderPrompt,
} from "../../dist/index.js";
import { glossaryText } from "../../dist/v1/glossary.js";
import { editorPreview } from "../../client/editor-preview.js";

const names = (n) =>
  Array.from({ length: n }, (_, i) => ({ term: "name" + i }));
const config = (patch = {}) =>
  validateConfig({
    schemaVersion: 1,
    defaults: { glossary: names(50), glossaryPolicy: "priority" },
    ...patch,
  });
function check(doc, header = {}, parent) {
  const result = editorPreview(doc).resolve(doc, header, parent);
  const { profile, plan, terms = [] } = result;
  const runtime = previewContext(doc, header, parent);
  assert.deepEqual(plan, runtime.plan);
  assert.equal(renderPrompt(plan), compileText(profile));
  assert.equal("terms" in runtime, false);
  assert.equal("terms" in plan, false);
  assert.equal(terms.length, profile.glossary?.length ?? 0);
  const selected = (profile.glossary ?? []).filter(
    (_, i) => terms[i] === "selected",
  );
  assert.equal(selected.length, plan.glossaryUsage?.included ?? 0);
  if (selected.length) assert.ok(plan.text.endsWith(glossaryText(selected)));
  else assert.doesNotMatch(plan.text, /용어집을 따르세요/);
  return result;
}
test("Only the editor receives per-term decisions. Sharing and receipts stay private", () => {
  const { terms, profile, plan } = check(config());
  assert.deepEqual(terms, [
    ...Array(16).fill("selected"),
    ...Array(34).fill("termSkipped"),
  ]);
  assert.doesNotMatch(
    JSON.stringify(receipt(plan)),
    /name0|name49|termSkipped/,
  );
  assert.equal(sharePreview(profile).profile.glossary, undefined);
  assert.deepEqual(sharePreview(profile, true).profile.glossary, names(50));
  assert.deepEqual(
    check(config({ enabled: false })).terms,
    Array(50).fill("disabled"),
  );
});
test("Original indices match emitted JSON in both models and all policies", () => {
  for (const costModel of ["utf8", "flash-v4"])
    for (const glossaryPolicy of ["priority", "all", "styleFirst"]) {
      for (const n of [0, 64]) {
        const glossary = names(n);
        if (n) {
          glossary[0] = {
            term: "가".repeat(100),
            translation: "나".repeat(100),
            important: true,
          };
          glossary[63] = {
            term: '"파일"',
            translation: "문서",
            important: true,
          };
        }
        for (const maxTokens of [costModel === "utf8" ? 650 : 280, 4096]) {
          const { terms } = check(
            config({
              costModel,
              budget: { maxTokens },
              defaults: { glossary, glossaryPolicy },
            }),
          );
          if (!n) assert.equal(terms, undefined);
          else if (maxTokens === 4096)
            assert.ok(terms.every((t) => t === "selected"));
          else if (glossaryPolicy === "priority") {
            assert.equal(terms[0], "termSkipped");
            assert.equal(terms[63], "selected");
          } else assert.ok(terms.every((t) => t === "listSkipped"));
        }
      }
    }
});
test("Resolve inherited lists, replacements, clears and delegated previews independently", () => {
  const doc = config({
    children: "delegate",
    profiles: { local: { glossary: [{ term: "local" }] } },
    projects: { "/a": { use: ["local"] }, "/a/b": { glossary: [] } },
    sessions: { child: { glossary: [{ term: "child" }] } },
  });
  assert.equal(
    check(doc, { cwd: "/a/x" }).profile.sources.glossary,
    "profile:local",
  );
  assert.equal(check(doc, { cwd: "/a/b" }).terms, undefined);
  const child = check(
    doc,
    { cwd: "/a", id: "child", origin: "subagent" },
    { cwd: "/a", id: "main" },
  );
  assert.equal(child.profile.sources.glossary, "session:child");
  assert.equal(child.terms.length, 1);
  assert.equal(check(doc).profile.sources.glossary, "defaults");
});

test("Term decisions follow the applied child plan when delegation exceeds its budget", () => {
  const glossary = names(50);
  glossary[49].important = true;
  const parent = { id: "main", cwd: "/work" };
  const child = {
    id: "child",
    cwd: "/work",
    origin: "subagent",
    parentSession: "main",
  };
  for (const [childBudget, prefix] of [[200, 4], [1, 15]]) {
    const doc = config({
      children: "delegate",
      childBudget,
      defaults: { glossaryPolicy: "priority", glossary },
      sessions: {
        main: {
          instructions: [{ id: "note", text: "from-parent", delegate: true }],
        },
      },
    });
    const run = runtime({ document: JSON.stringify(doc) });
    assert.equal(run(parent).error, "");
    const applied = run(child);
    const result = check(doc, child, parent);
    assert.deepEqual(result.plan, applied.plan);
    if (childBudget === 1) {
      assert.equal(result.diagnostics[0].code, "parentFallback");
      assert.equal(applied.error, result.notice);
      assert.deepEqual(applied.plan, previewContext(doc, child).plan);
      assert.doesNotMatch(applied.plan.text, /from-parent/);
    } else {
      assert.equal(applied.error, "");
      assert.equal(applied.plan.budget, childBudget);
      assert.match(applied.plan.text, /from-parent/);
    }
    assert.deepEqual(result.terms, [
      ...Array(prefix).fill("selected"),
      ...Array(49 - prefix).fill("termSkipped"),
      "selected",
    ]);
  }
});
