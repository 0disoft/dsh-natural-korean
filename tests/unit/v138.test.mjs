import test from "node:test";
import assert from "node:assert/strict";
import {
  previewContext,
  validateConfig,
  receipt,
  replay,
} from "../../dist/index.js";
import { costs } from "../../dist/prompt/costs.js";
import { rules } from "../../dist/rules/registry.js";
import { extended } from "../../dist/v1/variants.js";
import { presets } from "../../dist/profiles/presets.js";
import { situations } from "../../benchmarks/datasets/situations.mjs";
import { audit } from "../../benchmarks/datasets/audit.mjs";
import { full } from "../../benchmarks/datasets/full.mjs";
import { contrast } from "../../benchmarks/datasets/contrast.mjs";
import { verifyPair } from "../../benchmarks/protocol.mjs";
import { summarize } from "../../benchmarks/score.mjs";
import { digest } from "../../benchmarks/session.mjs";
import { reviewFormat } from "../../benchmarks/format-review.mjs";
import { evaluate } from "../../benchmarks/evaluate.mjs";

function prompt(defaults = {}, options = {}) {
  const doc = validateConfig({ schemaVersion: 1, defaults, ...options });
  const { plan } = previewContext(doc);
  assert.deepEqual(plan.errors, []);
  assert.equal(replay(doc, {}, receipt(plan)).text, plan.text);
  return plan.text;
}
test("Business and reporting distinguish roles, open items and confirmed outcomes", () => {
  const mail = prompt({ style: "business" });
  assert.match(
    mail,
    /요청자와 수신자, 검토와 완료를 구분하고 일정과 담당자는 원문대로/,
  );
  assert.match(mail, /요청과 결정을 구분.*근거 없이 기한·연락을 약속하지/);
  const report = prompt({ style: "report" });
  assert.match(report, /확인 중과 완료를 구분/);
  assert.match(report, /검증 결과, 미결 사항 구분.*미실행 항목은 완료로 쓰지/);
  assert.doesNotMatch(prompt(), /업무 목적부터|미결 사항 구분/);
});
test("Reader level is conditional on the writing context and retains technical evidence", () => {
  const technical = prompt({ style: "technical" });
  assert.match(technical, /초보자에겐 원리와 예 하나, 숙련자에겐 조건과 예외/);
  assert.match(
    technical,
    /API 이름·식별자·경로·로그·주석 보존.*원인·조치·검증 구분/,
  );
  for (const adaptive of [false, true])
    assert.match(
      prompt({ mode: "detailed" }, { adaptive }),
      /초보자에겐 용어 풀이, 숙련자에겐 예외부터/,
    );
  assert.doesNotMatch(prompt({ style: "writing" }), /초보자|숙련자/);
  assert.doesNotMatch(prompt({ mode: "light" }), /초보자|숙련자/);
});
test("Short-copy guidance can be excluded independently of literal preservation", () => {
  const basic = prompt();
  assert.match(basic, /제목·버튼은 짧게, 서문 생략/);
  assert.match(basic, /단문은 본문만/);
  assert.match(basic, /직역·겹말 대신 익숙한 용어로.*다시 재시도→재시도/);
  assert.match(
    prompt({ mode: "detailed" }, { adaptive: true }),
    /제목·버튼·표는 존댓말로 늘리지/,
  );
  const off = prompt(
    {},
    { rules: { formatting: "off", grammar: "off", translationese: "off" } },
  );
  assert.doesNotMatch(off, /제목·버튼|단문은 본문만|다시 재시도/);
  assert.ok(off.includes(rules.preservation));
});
test("Revised instructions retain the 1.37 Flash costs individually", () => {
  const entries = [
    rules.report,
    rules.technical,
    rules.grammar,
    extended.grammar,
    rules.translationese,
    rules.formatting,
    rules.detail,
    presets.style.업무,
    presets.style.보고,
    presets.style.개발,
  ];
  assert.deepEqual(
    entries.map((x) => costs[x]),
    [33, 35, 57, 81, 56, 27, 100, 33, 12, 24],
  );
});
test("Situation pairs are kept intact and never pooled with the independent audit", () => {
  const ids = situations.map((r) => r.id);
  const combined = [...full, ...contrast, ...audit, ...situations];
  for (const field of ["id", "prompt"])
    assert.equal(new Set(combined.map((r) => r[field])).size, combined.length);
  assert.equal(ids.length, 24);
  for (const pair of Object.values(
    Object.groupBy(situations, (r) => r.source),
  )) {
    assert.equal(pair.length, 2);
    assert.notEqual(pair[0].prompt, pair[1].prompt);
  }
  const meta = {
    host: "test",
    model: "test",
    provider: "test",
    dataset: digest(situations),
    variant: "base",
    prompt: null,
  };
  verifyPair([meta, meta], ids);
  assert.throws(() => verifyPair([meta, meta], ids.slice(1)), /Incomplete/);
  const stats = summarize(
    situations.map((r, i) => ({ ...r, result: i % 2 ? "first" : "second" })),
  );
  assert.equal(stats.overall.questions, 12);
  assert.deepEqual(stats.overall.bootstrap95, [0.5, 0.5]);
  const question = situations.find((r) => r.constraints.endQuestion);
  assert.deepEqual(reviewFormat(question, "옥상 정원은 어때?"), []);
  assert.deepEqual(reviewFormat(question, "옥상 정원으로 바꿔."), [
    "마지막 물음표 확인",
  ]);
  const repeat = situations.find(
    (r) => r.constraints.repetition === "intentional",
  );
  assert.deepEqual(evaluate(repeat, "저장").missing, ["저장, 저장, 꼭 저장"]);
});
