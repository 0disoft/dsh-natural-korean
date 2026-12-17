import test from "node:test";
import assert from "node:assert/strict";
import { rules, ids } from "../../dist/rules/registry.js";
test("모든 규칙에 독립된 본문이 있다", () => {
  assert.ok(ids.every((id) => rules[id].trim()));
  assert.equal(new Set(Object.values(rules)).size, ids.length);
  assert.match(rules.grammar, /조사와 어미/);
  assert.match(rules.preservation, /수치/);
});
import { resolve } from "../../dist/rules/resolver.js";
test("보존 지침을 우선하고 선택 지침만 끌 수 있다", () => {
  assert.deepEqual(resolve(ids), ["core", "preservation"]);
  assert.ok(resolve().includes("discourse"));
  assert.ok(!resolve(["formatting"]).includes("formatting"));
});
