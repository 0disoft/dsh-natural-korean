import test from "node:test";
import assert from "node:assert/strict";
import { rules, ids } from "../../dist/rules/registry.js";
test("모든 규칙에 독립된 본문이 있다", () => {
  assert.ok(ids.every((id) => rules[id].trim()));
  assert.equal(new Set(Object.values(rules)).size, ids.length);
  assert.match(rules.grammar, /조사와 어미/);
  assert.match(rules.preservation, /수치/);
});
import { resolve } from "../../dist/legacy/resolver.js";
test("보존 지침을 우선하고 선택 지침만 끌 수 있다", () => {
  assert.deepEqual(resolve(ids), ["core", "preservation"]);
  assert.ok(resolve().includes("discourse"));
  assert.ok(!resolve(["formatting"]).includes("formatting"));
});
import { meta, optional } from "../../dist/rules/registry.js";
test("필수 규칙과 의존 순서, 모드 및 서식 충돌", () => {
  for (const id of ids)
    for (const parent of meta[id].requires ?? [])
      assert.ok(meta[parent].priority > meta[id].priority);
  assert.deepEqual(resolve(optional, "상세", "개발"), ["core", "preservation"]);
  assert.ok(!resolve([], "기본", "일반", ["format"]).includes("formatting"));
  assert.ok(resolve([], "상세", "개발").includes("technical"));
});
test("한국어 지침은 제목 예외와 번역투 예시를 포함한다", () => {
  assert.match(rules.grammar, /제목·버튼/);
  assert.match(rules.translationese, /처리됐습니다/);
  assert.match(rules.preservation, /비교 방향/);
});
test("짧은 대화와 장문에서 보조 지침을 구분한다", () => {
  assert.match(rules.discourse, /반복 대조/);
  assert.ok(resolve().includes("discourse"));
  assert.ok(!resolve().includes("detail"));
  assert.ok(resolve([], "상세").includes("detail"));
});
import { category } from "../../scripts/check-upstream.mjs";
test("외부 변경을 문서, 규칙, 검증, 라이선스로 분류", () => {
  for (const [path, kind] of [
    ["README.md", "문서"],
    ["plugins/a/output-styles/b.md", "문체 규칙"],
    ["skills/humanize-korean/references/empirical-validation.md", "검증"],
    ["LICENSE", "라이선스"],
  ])
    assert.equal(category(path), kind);
});
