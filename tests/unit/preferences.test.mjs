import test from "node:test";
import assert from "node:assert/strict";
import { compile } from "../../dist/prompt/compiler.js";
test("실시간 설정 반영, 서식 중복 제거 및 사용자 지침 제한", () => {
  let tone = "해요체";
  const config = {
    tone: { get: () => tone },
    format: "최소",
    style: "업무",
    extra: "가".repeat(600),
  };
  assert.match(compile(config), /해요체/);
  tone = "반말";
  const text = compile(config);
  assert.match(text, /반말/);
  assert.match(text, /업무 목적/);
  assert.doesNotMatch(text, /가{501}|이모지는 아껴/);
  assert.equal(compile({ enabled: false }), "");
  assert.equal(compile({ tone: "constructor" }), compile({}));
});
test("기술 지침은 개발 문서에서만, 형식과 부정 조건은 항상 보존", () => {
  for (const style of ["일반", "업무", "글쓰기", "개발"]) {
    const t = compile({ style });
    assert.equal(t.includes("API 이름"), style === "개발");
    assert.match(t, /JSON, YAML, CSV/);
    assert.match(t, /부정과 조건/);
  }
});
import { createCompiler } from "../../dist/prompt/compiler.js";
test("캐시 갱신과 분량 모드", () => {
  const f = createCompiler(),
    c = { mode: "경량" };
  const light = f(c);
  c.mode = "기본";
  assert.ok(f(c).length > light.length);
  assert.ok(f({ ...c, mode: "상세" }).length > f(c).length);
  assert.equal(f({ enabled: false }), "");
  assert.equal(f(c), compile(c));
});
import { inspect } from "../../dist/diagnostics/inspect.js";
test("전문 유형과 기술 원문 보존의 결합", () => {
  for (const [style, id] of Object.entries({
    리뷰: "review",
    보고: "report",
    오류: "error",
    커밋: "commit",
    업무: "business",
    글쓰기: "writing",
  })) {
    const { active } = inspect({ style });
    assert.ok(active.includes(id));
    assert.equal(
      active.includes("technical"),
      !["업무", "글쓰기"].includes(style),
    );
    assert.ok(!inspect({ style, mode: "경량" }).active.includes(id));
  }
});
import { costs } from "../../dist/prompt/costs.js";
import { rules } from "../../dist/rules/registry.js";
import { presets } from "../../dist/profiles/presets.js";
test("규칙과 프리셋의 비용표 최신성, 필수 규칙과 추가 지침 유지", () => {
  for (const t of [
    ...Object.values(rules),
    ...Object.values(presets).flatMap(Object.values),
  ])
    assert.ok(Object.hasOwn(costs, t), t);
  for (const mode of ["경량", "기본", "상세"]) {
    const config = {
      mode,
      style: "리뷰",
      tone: "반말",
      length: "자세하게",
      format: "최소",
      emoji: "금지",
    };
    const result = inspect({ ...config, extra: "테스트" });
    assert.equal(result.extraChars, 3);
    assert.deepEqual(result.active, inspect(config).active);
    assert.deepEqual(result.active.slice(0, 2), ["core", "preservation"]);
  }
});
