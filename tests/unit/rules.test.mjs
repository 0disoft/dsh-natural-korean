import test from "node:test";
import assert from "node:assert/strict";
import { rules, ids } from "../../dist/rules/registry.js";
test("모든 규칙에 독립된 본문이 있다", () => {
  assert.ok(ids.every((id) => rules[id].trim()));
  assert.equal(new Set(Object.values(rules)).size, ids.length);
  assert.match(rules.grammar, /조사와 어미/);
  assert.match(rules.preservation, /수치/);
});
