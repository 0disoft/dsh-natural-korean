import test from "node:test";
import assert from "node:assert/strict";
import { base } from "../../benchmarks/datasets/base.mjs";
import { compare } from "../../benchmarks/compare.mjs";
import { evaluate } from "../../benchmarks/evaluate.mjs";
test("110개 질문 및 수치와 JSON 변형 검출", () => {
  assert.equal(new Set(base.map((r) => r.prompt)).size, 110);
  const r = base.find((r) => r.json);
  assert.ok(evaluate(r, JSON.stringify({ value: r.keep[0] })).valid);
  assert.equal(evaluate(r, '{"value":3}').valid, false);
  assert.throws(() => compare(base, {}));
});
