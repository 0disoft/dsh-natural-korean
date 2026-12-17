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
test("명령, 코드, 인용과 조건의 변조 검출", () => {
  for (const text of [
    "npm ci",
    "useEffect()",
    "C:\\src\\test",
    "HTTP 401",
    "실패하지 않았다",
    "-3.5°C",
    'git commit -m "초기화"',
  ]) {
    const r = { keep: [text] };
    assert.deepEqual(evaluate(r, text).missing, []);
    assert.deepEqual(evaluate(r, text.slice(1)).missing, [text]);
  }
});
