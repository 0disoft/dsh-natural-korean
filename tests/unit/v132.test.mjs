import assert from "node:assert/strict";
import test from "node:test";
import {
  compilePlan,
  parseConfig,
  resolveProfile,
  renderPrompt,
} from "../../dist/index.js";
import { rules } from "../../dist/rules/registry.js";

function plan(options = {}) {
  const p = compilePlan(
    resolveProfile(parseConfig({ schemaVersion: 1, ...options })),
  );
  assert.deepEqual(p.errors, []);
  return p;
}
test("기본 조립에서 원문 보존부터 예시 조건과 형식까지 함께 전달한다", () => {
  const p = plan();
  const text = renderPrompt(p);
  assert.equal(p.used, 280);
  for (const pattern of [
    /부정과 조건·의무·증감·비교 방향/,
    /필수 정보만 묻고 지침 준수 설명/,
    /첨부 자료·확인 결과를 지어내지/,
    /JSON 키·값·자료형/,
    /화자·독자/,
    /예시·조언, 조건·시점 점검/,
  ])
    assert.match(text, pattern);
});
test("상세에서 비교 단위와 현재 가능한 조언을 확인하고 가정과 사실을 구분한다", () => {
  for (const adaptive of [true, false]) {
    const text = renderPrompt(
      plan({ defaults: { mode: "detailed" }, adaptive }),
    );
    assert.equal(text.split("조건·시점 점검").length, 2);
    assert.match(text, /조건·원인·결과를 연결/);
    assert.match(text, /비교 기준과 단위를 맞추세요/);
    assert.match(text, /조언은 지금 실행 가능한지/);
    assert.match(text, /가상의 예시와 추정은 사실과 구분/);
  }
});
test("오류 문체만 증상과 원인 후보를 나누며 담화 지침 제외를 존중한다", () => {
  const p = plan({ defaults: { style: "error" }, rules: { discourse: "off" } });
  assert.match(
    p.text,
    /오류명을 되풀이하지 말고 증상과 원인 후보를 나눠 점검 순서/,
  );
  assert.ok(p.text.includes(rules.technical));
  assert.doesNotMatch(p.text, /조건·시점 점검/);
  assert.ok(!plan().text.includes(rules.error));
});
