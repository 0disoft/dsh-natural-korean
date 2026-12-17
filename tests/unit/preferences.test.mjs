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
