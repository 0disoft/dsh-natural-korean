import test from "node:test";
import assert from "node:assert/strict";
import { compilePlan, parseConfig, resolveProfile } from "../../dist/index.js";
import { rules } from "../../dist/rules/registry.js";
import { compact, extended } from "../../dist/v1/variants.js";

function plan(options = {}) {
  return compilePlan(
    resolveProfile(parseConfig({ schemaVersion: 1, ...options })),
  );
}

test("기본 문체에서 결과물을 우선하고 지침 준수 설명과 불필요한 질문을 줄인다", () => {
  const p = plan();
  assert.match(p.text, /독자별 결과물 먼저/);
  assert.match(p.text, /필수 정보만 묻고 지침 준수 설명.*빼세요/);
  assert.ok(p.text.includes(rules.preservation));
  assert.ok(p.active.includes("formatting"));
  assert.equal(p.used, 280);
});

test("적응형 상세와 축약 문구도 결과물에 지침 설명을 붙이지 않도록 한다", () => {
  const detailed = plan({ adaptive: true, defaults: { mode: "detailed" } });
  assert.ok(detailed.text.includes(extended.discourse));
  assert.match(detailed.text, /초안을 쓸 수 있으면 되묻지 마세요/);
  assert.match(detailed.text, /필수 정보가 빠졌을 때만 물으세요/);
  const limited = plan({
    adaptive: true,
    budget: { maxTokens: 165, overflow: "reject" },
  });
  assert.ok(limited.text.includes(compact.discourse));
  assert.match(limited.text, /지침 설명 생략/);
  assert.ok(limited.text.includes(rules.preservation));
  assert.ok(limited.used <= 165);
});

test("경량 및 담화 규칙 제외 시 결과물 우선 지침만 공통으로 유지한다", () => {
  for (const p of [
    plan({ defaults: { mode: "light" } }),
    plan({ rules: { discourse: "off" } }),
  ]) {
    assert.ok(!p.active.includes("discourse"));
    assert.match(p.text, /독자별 결과물 먼저/);
    assert.doesNotMatch(p.text, /지침 준수 설명/);
  }
});
