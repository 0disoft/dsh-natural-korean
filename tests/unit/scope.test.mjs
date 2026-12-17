import test from "node:test";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { parseScopes, createScope } from "../../dist/profiles/scope.js";
test("경로 경계와 세션 격리, 설정 초기화", () => {
  const f = createScope(),
    c = {
      tone: "자동",
      scopes: JSON.stringify({
        projects: {
          [resolve("a")]: { tone: "반말" },
          [resolve("a/b")]: { tone: "해요체" },
        },
        sessions: { s: { tone: "합니다체" } },
      }),
    };
  assert.equal(f(c, { cwd: resolve("a/b/c") }).config.tone, "해요체");
  assert.equal(f(c, { cwd: resolve("aa") }).config.tone, "자동");
  assert.equal(f(c, { cwd: resolve("a"), id: "s" }).config.tone, "합니다체");
  assert.equal(f(c, { cwd: resolve("a"), id: "b" }).config.tone, "반말");
  assert.equal(f(c, { origin: "subagent" }).config.mode, "경량");
  assert.equal(
    f({ ...c, children: "끄기" }, { origin: "subagent" }).config.enabled,
    false,
  );
  assert.equal(f({ ...c, scopes: "{" }, { id: "s" }).config.tone, "자동");
  assert.throws(() => parseScopes('{"sessions":{"s":{"enabled":true}}}'));
});
test("기본값으로 되돌린 뒤 이전 대화 설정이 남지 않는다", () => {
  const scope = createScope(),
    h = { id: "x" },
    settings = { scopes: '{"sessions":{"x":{"tone":"반말"}}}' };
  assert.equal(scope(settings, h).config.tone, "반말");
  assert.equal(scope({ ...settings, reset: true }, h).config.tone, undefined);
  assert.equal(scope(settings, h).config.tone, "반말");
  assert.equal(scope({}, h).scope, "전역");
});
import { inspect } from "../../dist/diagnostics/inspect.js";
test("다른 항목의 설정 오류는 정상 대화에 영향을 주지 않는다", () => {
  const settings = {
    rule_grammar: false,
    scopes: JSON.stringify({
      sessions: {
        a: { tone: "해요체" },
        b: { tone: "잘못된말투", style: "업무" },
      },
    }),
  };
  const a = inspect(settings, { id: "a" });
  assert.match(a.text, /해요체/);
  assert.equal(a.sources.tone, "대화");
  assert.ok(!a.active.includes("grammar"));
  assert.match(a.warnings.join(""), /sessions\[2\] tone/);
  assert.match(inspect(settings, { id: "b" }).text, /업무 목적/);
  assert.equal(inspect({ tone: "틀림" }).warnings.length, 1);
});
test("같은 경로라도 설정 교체 시 캐시를 비운다", () => {
  const select = createScope(),
    h = { cwd: resolve("a") };
  for (const tone of ["반말", "해요체"]) {
    const scopes = JSON.stringify({ projects: { [h.cwd]: { tone } } });
    assert.equal(select({ scopes }, h).config.tone, tone);
  }
});
import { migrate } from "../../dist/profiles/migrate.js";
test("v0.10 제외 목록을 스위치로 바꿔도 결과와 알 수 없는 ID 유지", () => {
  const original = { disabled: "grammar,formatting,unknown", tone: "반말" };
  const upgraded = migrate(original);
  assert.equal(upgraded.disabled, "unknown");
  assert.equal(upgraded.rule_grammar, false);
  assert.deepEqual(migrate(upgraded), upgraded);
  assert.equal(inspect(original).text, inspect(upgraded).text);
});
test("부모 경로 탐색은 정확한 디렉터리 경계를 따른다", () => {
  const root = resolve("p"),
    scopes = JSON.stringify({ projects: { [root]: { tone: "반말" } } });
  assert.match(inspect({ scopes }, { cwd: resolve("p/sub") }).text, /반말/);
  assert.doesNotMatch(
    inspect({ scopes }, { cwd: resolve("p2/sub") }).text,
    /반말/,
  );
});
