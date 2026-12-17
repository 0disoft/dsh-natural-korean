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
import { full } from "../../benchmarks/datasets/full.mjs";
test("원 질문과 조건 변형을 합친 550개 평가 입력", () => {
  assert.equal(new Set(full.map((r) => r.id)).size, 550);
  assert.equal(new Set(full.map((r) => r.prompt)).size, 550);
  const reference = Object.fromEntries(
    full.map((r) => [
      r.id,
      r.json ? JSON.stringify({ value: r.keep[0] }) : r.prompt,
    ]),
  );
  assert.deepEqual(compare(full, reference), {
    n: 550,
    missing: 0,
    invalid: 0,
    signals: 0,
  });
});
test("숫자 경계, 단위, 명령 인수와 코드 변경", () => {
  for (const [key, value] of [
    ["0.02%", "10.02%"],
    ["401", "1401"],
    ["1.0", "11.0"],
    ["3.5°C", "-3.5°C"],
    ["npm ci", "npm ci --force"],
    ["git rebase", "git rebase main"],
    ["useEffect()", "myuseEffect()"],
  ]) {
    assert.deepEqual(evaluate({ keep: [key] }, value).missing, [key]);
    assert.deepEqual(evaluate({ keep: [key] }, key + "입니다.").missing, []);
  }
});
