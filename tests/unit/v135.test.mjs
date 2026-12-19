import test from "node:test";
import assert from "node:assert/strict";
import {
  previewContext,
  validateConfig,
  renderPrompt,
  receipt,
  replay,
} from "../../dist/index.js";
import { optional, rules } from "../../dist/rules/registry.js";
import { compact, contextual, nuance } from "../../dist/v1/variants.js";

const off = Object.fromEntries(optional.map((id) => [id, "off"]));
function checked(options, header = {}) {
  const doc = validateConfig({ schemaVersion: 1, ...options });
  const { plan } = previewContext(doc, header);
  const text = renderPrompt(plan);
  assert.equal(text.split(rules.preservation).length, 2);
  for (const phrase of [
    "인용 코드 명령 수치 단위",
    "부정과 조건·의무·증감·비교 방향",
    "송수신자",
    "소유자",
    "상태명",
    "요청한 대비",
    "없는 부정·사실·약속 금지",
    "JSON/YAML/CSV만: 설명·코드블록 금지",
  ]) {
    assert.ok(rules.preservation.includes(phrase), phrase);
    assert.equal(text.split(phrase).length, 2, phrase);
  }
  assert.ok(plan.used <= plan.budget);
  assert.equal(replay(doc, header, receipt(plan)).text, text);
  return plan;
}

test("Mandatory meaning survives optional rule removal and light subagents", () => {
  for (const origin of [undefined, "subagent"]) {
    const plan = checked({ rules: off }, { origin });
    assert.deepEqual(plan.active, ["core", "preservation"]);
    assert.equal(plan.used, 89);
    assert.equal(plan.budget, origin ? 120 : 280);
  }
  for (const [costModel, maxTokens] of [
    ["flash-v4", 89],
    ["utf8", 270],
  ]) {
    const plan = checked({
      rules: off,
      costModel,
      budget: { maxTokens },
      children: "local",
    });
    assert.equal(plan.used, maxTokens);
    assert.throws(
      () =>
        validateConfig({
          schemaVersion: 1,
          rules: off,
          costModel,
          budget: { maxTokens: maxTokens - 1 },
          children: "local",
        }),
      /budget:preservation/,
    );
  }
});

test("The project glossary can displace stylistic guidance without losing role or status instructions", () => {
  const plan = checked(
    {
      projects: {
        "/work/example": {
          glossary: [
            { term: "Codex" },
            { term: "Repository", translation: "저장소" },
          ],
        },
      },
    },
    { cwd: "/work/example" },
  );
  assert.equal(
    plan.decisions.find((d) => d.id === "glossary").reason,
    "selected",
  );
  for (const id of ["translationese", "discourse"])
    assert.equal(plan.decisions.find((d) => d.id === id).reason, "budget");
  assert.match(plan.text, /Repository.*저장소/);
});

test("Compact and experimental phrasing never own the shared preservation clause", () => {
  const small = checked({ adaptive: true, budget: { maxTokens: 220 } });
  assert.ok(small.text.includes(compact.translationese));
  for (const [variant, source] of [
    ["contextual", contextual],
    ["nuance", nuance],
  ]) {
    const p = checked({
      adaptive: true,
      defaults: { mode: "detailed" },
      experiment: {
        model: "deepseek-flash",
        dataset: "a".repeat(64),
        variants: { translationese: variant },
      },
    });
    assert.ok(p.text.includes(source.translationese));
  }
  assert.doesNotMatch(
    rules.translationese,
    /송수신자|소유자|상태명|요청한 대비/,
  );
});
