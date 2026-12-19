import test from "node:test";
import assert from "node:assert/strict";
import {
  compilePlan,
  parseConfig,
  resolveProfile,
  renderPrompt,
} from "../../dist/index.js";
import { optional, rules } from "../../dist/rules/registry.js";

function prompt(options = {}) {
  const config = parseConfig({ schemaVersion: 1, ...options });
  const plan = compilePlan(resolveProfile(config));
  assert.deepEqual(plan.errors, []);
  return renderPrompt(plan);
}

test("경량에서 선택 규칙을 모두 꺼도 사실과 약속 추가 금지 및 결과물 우선 지침을 유지한다", () => {
  const text = prompt({
    defaults: { mode: "light" },
    rules: Object.fromEntries(optional.map((id) => [id, "off"])),
  });
  assert.equal(text.trim(), [rules.core, rules.preservation].join("\n"));
  assert.match(text, /독자별 결과물 먼저/);
  assert.match(text, /없는 부정·사실·약속 금지/);
});

test("기본은 첨부와 확인 결과를 지어내지 않도록 하고 상세는 예시와 추정을 구분한다", () => {
  assert.match(prompt(), /주체·첨부 자료·확인 결과를 지어내지 마세요/);
  for (const adaptive of [true, false]) {
    const text = prompt({ adaptive, defaults: { mode: "detailed" } });
    assert.match(text, /가상의 예시와 추정은 사실과 구분하세요/);
    assert.match(text, /수치가 없으면 만들지 마세요/);
  }
});

test("업무 문구에서 요청과 결정은 구분하고 근거 없는 기한과 연락 약속만 제한한다", () => {
  const text = prompt({ defaults: { style: "business" } });
  assert.match(text, /요청과 결정을 구분/);
  assert.match(text, /근거 없이 기한·연락을 약속하지 마세요/);
  assert.ok(!prompt().includes(rules.business));
});
