import assert from "node:assert/strict";
import test from "node:test";
import {
  compilePlan,
  parseConfig,
  renderPrompt,
  resolveProfile,
} from "../../dist/index.js";
import { costs } from "../../dist/prompt/costs.js";
import { rules } from "../../dist/rules/registry.js";
import { extended } from "../../dist/v1/variants.js";

function prompt(options = {}) {
  const p = compilePlan(
    resolveProfile(parseConfig({ schemaVersion: 1, ...options })),
  );
  assert.deepEqual(p.errors, []);
  return renderPrompt(p);
}

test("기본 및 상세에서 요청한 대비와 역할을 보존하고 억지 대조만 억제한다", () => {
  for (const mode of ["standard", "detailed"])
    for (const adaptive of [true, false]) {
      const text = prompt({ defaults: { mode }, adaptive });
      assert.match(text, /송수신자 소유자 상태명과 요청한 대비 유지/);
      assert.match(text, /처리되어졌습니다→처리됐습니다/);
      assert.match(text, /군말·억지 반복 대조는 빼세요/);
      assert.doesNotMatch(text, /과장·반복 대조·뒷말/);
    }
});

test("번역투와 담화의 독립적인 제외 설정 및 필수 사실 보존을 지킨다", () => {
  const a = prompt({ rules: { discourse: "off" } });
  const b = prompt({ rules: { translationese: "off" } });
  assert.match(a, /요청한 대비/);
  assert.doesNotMatch(a, /억지 반복 대조/);
  assert.match(b, /억지 반복 대조/);
  assert.doesNotMatch(b, /처리되어졌습니다→처리됐습니다/);
  assert.match(b, /송수신자 소유자 상태명과 요청한 대비 유지/);
  for (const text of [a, b]) assert.ok(text.includes(rules.preservation));
});

test("두 규칙을 따로 선택해도 v1.32의 개별 Flash 비용을 유지한다", () => {
  assert.deepEqual(
    [rules.discourse, extended.discourse, rules.translationese].map(
      (text) => costs[text],
    ),
    [47, 69, 56],
  );
});
