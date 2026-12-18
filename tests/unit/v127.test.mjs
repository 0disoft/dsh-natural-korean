import assert from "node:assert/strict";
import test from "node:test";
import {
  compilePlan,
  parseConfig,
  renderPrompt,
  resolveProfile,
} from "../../dist/index.js";
import { rules } from "../../dist/rules/registry.js";
import { costs } from "../../dist/prompt/costs.js";
import { labels } from "../../dist/v1/schema.js";

test("모든 문체와 분량에서 의미 보존 규칙을 한 번만 적용한다", () => {
  for (const mode of Object.keys(labels.mode))
    for (const style of Object.keys(labels.style))
      for (const adaptive of [true, false]) {
        const doc = parseConfig({
          schemaVersion: 1,
          defaults: { mode, style },
          adaptive,
        });
        const text = renderPrompt(compilePlan(resolveProfile(doc)));
        assert.equal(text.split(rules.preservation).length, 2);
        assert.match(text, /부정과 조건/);
        assert.match(text, /의무/);
        assert.match(text, /증감/);
        assert.match(text, /비교 방향/);
        assert.match(text, /없는 부정을 만들지 마세요/);
        assert.match(
          text,
          /JSON, YAML, CSV만 요청하면 설명과 코드 울타리는 빼세요/,
        );
      }
});
test("필수 지침은 v1.26과 같은 Flash 토큰 예산에 들어간다", () => {
  assert.equal(costs[rules.core] + costs[rules.preservation], 87);
});
