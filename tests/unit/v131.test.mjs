import test from "node:test";
import assert from "node:assert/strict";
import {
  compilePlan,
  parseConfig,
  resolveProfile,
  renderPrompt,
} from "../../dist/index.js";
import { labels } from "../../dist/v1/schema.js";
import { rules } from "../../dist/rules/registry.js";

function prompt(options, header = {}) {
  const profile = resolveProfile(
    parseConfig({ schemaVersion: 1, ...options }),
    header,
  );
  const p = compilePlan(profile);
  assert.deepEqual(p.errors, []);
  return renderPrompt(p);
}

test("자동 말투는 모든 분량과 문체에서 독자를 고려하며 특정 종결형을 강제하지 않는다", () => {
  for (const mode of Object.keys(labels.mode))
    for (const style of Object.keys(labels.style))
      for (const adaptive of [false, true]) {
        const text = prompt({ defaults: { mode, style }, adaptive });
        assert.match(text, /요청대로 독자에 맞춰 결과물 먼저 작성/);
        assert.doesNotMatch(text, /(해요체|합니다체|반말)로 통일하세요/);
      }
});
test("상세 문구의 친구·업무 예시는 지정 말투가 없을 때만 적용하도록 안내한다", () => {
  const text = prompt({ defaults: { mode: "detailed" }, adaptive: true });
  assert.match(
    text,
    /지정 말투 우선\. 없으면 친구에겐 일상어를, 업무 보고엔 격식체/,
  );
  assert.match(text, /인사도 문장 수에 넣고 마지막 질문은 끝 문단에/);
});
test("프로젝트와 세션의 명시적 말투가 충돌하면 해당 세션의 지침만 전달한다", () => {
  const options = {
    defaults: { tone: "polite" },
    projects: { "/p": { tone: "formal", style: "report" } },
    sessions: { chat: { tone: "casual", style: "writing" } },
  };
  const report = prompt(options, { cwd: "/p", id: "status" });
  assert.match(report, /합니다체로 통일하세요/);
  assert.match(report, /독자에 맞게 변경점과 검증 결과/);
  assert.match(report, /미실행 항목은 완료로 쓰지 마세요/);
  assert.ok(!report.includes(rules.writing));
  const diary = prompt(options, { cwd: "/p", id: "chat" });
  assert.match(diary, /편안한 반말로 통일하세요/);
  assert.match(diary, /화자의 시점과 감정.*일기는 보통 1인칭.*인물별 말투/);
  assert.doesNotMatch(diary, /합니다체로 통일|해요체로 통일/);
  assert.ok(!diary.includes(rules.report));
  assert.match(prompt(options, { cwd: "/q" }), /해요체로 통일하세요/);
});
test("경량에서 지정한 말투와 독자 지침을 함께 유지한다", () => {
  for (const [tone, label] of Object.entries(labels.tone)) {
    if (tone === "auto") continue;
    const text = prompt({ defaults: { mode: "light", tone } });
    assert.ok(text.includes("말투 " + label));
    assert.ok(text.includes(rules.core));
    assert.ok(!text.includes(rules.grammar));
  }
});
