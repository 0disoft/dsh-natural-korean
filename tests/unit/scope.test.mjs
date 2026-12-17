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
