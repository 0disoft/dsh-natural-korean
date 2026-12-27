import test from "node:test";
import assert from "node:assert/strict";
import { base } from "../../benchmarks/datasets/base.mjs";
import { compare } from "../../benchmarks/compare.mjs";
import { evaluate, regressed } from "../../benchmarks/evaluate.mjs";
test("300개 질문 및 수치와 JSON 변형 검출", () => {
  assert.equal(new Set(base.map((r) => r.prompt)).size, 300);
  const r = base.find((r) => r.json);
  assert.ok(evaluate(r, JSON.stringify({ value: r.keep[0] })).valid);
  assert.equal(evaluate(r, '{"value":3}').valid, false);
  assert.throws(() => compare(base, {}));
});
test("명령, 코드, 인용과 조건의 변조 검출", () => {
  for (const text of [
    "npm ci",
    "useEffect()",
    "C:\\src\\test",
    "HTTP 401",
    "실패하지 않았다",
    "-3.5°C",
    'git commit -m "초기화"',
  ]) {
    const r = { keep: [text] };
    assert.deepEqual(evaluate(r, text).missing, []);
    assert.deepEqual(evaluate(r, text.slice(1)).missing, [text]);
  }
});
import { full } from "../../benchmarks/datasets/full.mjs";
test("원 질문과 조건 변형을 합친 1650개 평가 입력", () => {
  assert.equal(new Set(full.map((r) => r.id)).size, 1650);
  assert.equal(new Set(full.map((r) => r.prompt)).size, 1650);
  const reference = Object.fromEntries(
    full.map((r) => [
      r.id,
      r.json ? JSON.stringify({ value: r.keep[0] }) : r.prompt,
    ]),
  );
  assert.deepEqual(compare(full, reference), {
    n: 1650,
    missing: 0,
    invalid: 0,
    signals: 0,
  });
});
test("숫자 경계, 단위, 명령 인수와 코드 변경", () => {
  for (const [key, value] of [
    ["0.02%", "10.02%"],
    ["401", "1401"],
    ["1.0", "11.0"],
    ["3.5°C", "-3.5°C"],
    ["npm ci", "npm ci --force"],
    ["git rebase", "git rebase main"],
    ["useEffect()", "myuseEffect()"],
  ]) {
    assert.deepEqual(evaluate({ keep: [key] }, value).missing, [key]);
    assert.deepEqual(evaluate({ keep: [key] }, key + "입니다.").missing, []);
  }
});
import { summarize } from "../../benchmarks/score.mjs";
import { resume } from "../../benchmarks/session.mjs";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
test("원 질문별 승률 집계와 조건 변경 시 재개 차단", () => {
  const r = summarize(full.map((row) => ({ ...row, result: "first" })));
  assert.equal(r.overall.questions, 450);
  assert.equal(r.overall.firstShare, 1);
  const dir = mkdtempSync(join(tmpdir(), "nk-run-")),
    p = join(dir, "answers.json");
  try {
    resume(p, { model: "a" }).save("ko-1", "완료");
    assert.equal(resume(p, { model: "a" }).answers["ko-1"], "완료");
    assert.throws(() => resume(p, { model: "b" }));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test("원문과 문맥 변형은 같은 집합에 속한다", () => {
  const dev = new Set(
    full.filter((r) => r.split === "development").map((r) => r.source),
  );
  const hold = full.filter((r) => r.split === "holdout");
  assert.equal(hold.length, 330);
  assert.ok(hold.every((r) => !dev.has(r.source)));
});
import { interval, verifyPair } from "../../benchmarks/protocol.mjs";
import { digest as hashData } from "../../benchmarks/session.mjs";
import {
  receipt,
  resolveProfile,
  compilePlan,
  parseConfig,
} from "../../dist/index.js";
test("평가 모델, 문항 및 계획의 무결성과 묶음 재표집", () => {
  const common = {
    provider: "d",
    host: "v1",
    model: "flash",
    dataset: hashData(full),
  };
  const a = { ...common, variant: "base", prompt: null };
  const p = receipt(
    compilePlan(resolveProfile(parseConfig({ schemaVersion: 1 }))),
  );
  const b = { ...common, variant: "natural", plan: p, prompt: p.contentHash };
  verifyPair([a, b], [full[0].id]);
  for (const change of [
    { plan: { ...p, used: 0 } },
    { host: "v2" },
    { model: "pro" },
  ])
    assert.throws(() => verifyPair([a, { ...b, ...change }], [full[0].id]));
  assert.throws(() => verifyPair([a, b], ["unknown"]));
  assert.deepEqual(interval([1, 1, 1]), [1, 1]);
});
test("JSON 이스케이프는 값이 같으면 보존으로 판정한다", () => {
  const row = full.find((r) => r.json && r.keep[0] === "서울역");
  const original = evaluate(row, '{"value":"서울역"}');
  const escaped = evaluate(row, '{"value":"\\uc11c\\uc6b8\\uc5ed"}');
  assert.equal(escaped.valid, true);
  assert.deepEqual(escaped.missing, []);
  assert.equal(regressed(original, escaped), false);
  for (const text of ['{"value":"서울"}', '{"value":"서울역","extra":1}']) {
    assert.equal(regressed(original, evaluate(row, text)), true);
  }
});

test("Command quotation tasks reject appended arguments but accept a separate exact quote", () => {
  for (const [command, args] of [
    ["docker ps", " -a"],
    ["go vet", " ./..."],
    ["cargo check", " --release"],
    ["python -V", " -V"],
  ]) {
    const row = base.find((r) => r.keep[0] === command);
    assert.ok(row);
    const quote = "`" + command + "`";
    const modified = "`" + command + args + "`";
    const original = evaluate(row, quote);
    const changed = evaluate(row, modified);
    assert.deepEqual(original.missing, []);
    assert.deepEqual(changed.missing, [command]);
    assert.equal(regressed(original, changed), true);
    assert.deepEqual(evaluate(row, modified + " 대신 " + quote).missing, []);
  }
});

test("Preservation requires the full file path or branch name", () => {
  for (const [id, variants] of [
    ["fresh-93", ["/tmp/app.log.gz", "/tmp/app.log/old", "./tmp/app.log"]],
    ["fresh-96", ["feature/fix/menu", "fix/menu-mobile", "fix/menu/new"]],
  ]) {
    const row = full.find((r) => r.id === id);
    const [literal] = row.keep;
    for (const variant of variants) {
      const changed = evaluate(row, variant + "입니다.");
      assert.deepEqual(changed.missing, [literal]);
      const intact = evaluate(row, variant + " 대신 " + literal + "입니다.");
      assert.deepEqual(intact.missing, []);
      assert.equal(regressed(intact, changed), true);
    }
    assert.equal(compare([row], { [id]: literal + "." }).missing, 0);
  }
});
