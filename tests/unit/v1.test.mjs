import test from "node:test";
import assert from "node:assert/strict";
import {
  validateConfig,
  migrateConfig,
  parseConfig,
  compilePlan,
  resolveProfile,
  renderPrompt,
  inspect,
} from "../../dist/index.js";
export const make = (raw = {}, h = {}) =>
  compilePlan(resolveProfile(parseConfig({ schemaVersion: 1, ...raw }), h));
test("v0.10과 v0.19의 제외 및 replace 유지, 재변환 동일", () => {
  for (const legacy of [
    { disabled: "grammar" },
    { rule_grammar: true, disabled: "grammar,unknown", children: "동일" },
  ]) {
    const doc = migrateConfig({
      ...legacy,
      scopes: JSON.stringify({
        projects: { "/p": { tone: "반말" }, "/p/app": { length: "간결하게" } },
      }),
    });
    assert.deepEqual(migrateConfig(doc), doc);
    assert.equal(doc.rules.grammar, "off");
    assert.equal(resolveProfile(doc, { cwd: "/p/app" }).settings.tone, "auto");
    assert.ok(!compilePlan(resolveProfile(doc)).active.includes("grammar"));
  }
});
test("필수 지침은 절단 없이 거부하고 검증된 문서는 불변", () => {
  const doc = {
    schemaVersion: 1,
    instructions: [{ id: "one", text: "가".repeat(200) + "쓰지 마세요" }],
  };
  assert.throws(() => validateConfig(doc), /budget/);
  assert.throws(() => renderPrompt(make(doc)));
  assert.match(
    renderPrompt(make({ ...doc, budget: { maxTokens: 1000 } })),
    /쓰지 마세요/,
  );
  assert.throws(() => parseConfig({ schemaVersion: 2 }));
  assert.throws(() =>
    parseConfig({ schemaVersion: 1, rules: { fake: "off" } }),
  );
  const d = validateConfig({ schemaVersion: 1 });
  assert.ok(Object.isFrozen(d.defaults));
  assert.equal(inspect(make()).delivery, "unknown");
});
