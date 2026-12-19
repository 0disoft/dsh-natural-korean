import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import {
  guidance,
  previousGuidance,
  precisionOption,
} from "../../client/precision.js";
import { previewContext, validateConfig, receipt } from "../../dist/index.js";
import { preparePrecision } from "../../benchmarks/precision.mjs";
import { focus } from "../../benchmarks/datasets/focus.mjs";
import { verifyPair, reviewRows } from "../../benchmarks/protocol.mjs";
import { digest } from "../../benchmarks/session.mjs";
import { reviewFormat } from "../../benchmarks/format-review.mjs";

test("saved 1.48 wording keeps its original receipt until an explicit, reversible change", () => {
  const saved = Object.keys(guidance).map((key) => ({
    id: "nk-precision-" + key,
    priority: "preferred",
    delegate: false,
    text: previousGuidance[key] ?? guidance[key],
  }));
  const planFor = (instructions) =>
    previewContext(
      validateConfig({
        schemaVersion: 1,
        budget: { maxTokens: 696 },
        instructions,
      }),
    ).plan;
  const original = planFor(saved);
  assert.equal(
    receipt(original).planId,
    "8dfa0e6f20d5c0b3f4d5c48db3b487fc568643638fc1d6c925defe3dbf9e00cd",
  );
  assert.equal(precisionOption("roles", saved).canSwitch, false);
  for (const key of ["order", "sentence"]) {
    const old = precisionOption(key, saved);
    assert.ok(old.selected && old.canSwitch);
    assert.equal(old.version, "1.48");
    assert.equal(old.text, previousGuidance[key]);
    const changed = old.switchVersion();
    const updated = precisionOption(key, changed);
    assert.equal(updated.version, "1.49");
    assert.equal(
      planFor(changed).text,
      original.text.replace(old.text, guidance[key]),
    );
    assert.deepEqual(updated.switchVersion(), saved);
    assert.deepEqual(
      old.toggle(),
      saved.filter((row) => row.id !== old.id),
    );
    const target = saved.find((row) => row.id === old.id);
    for (const rows of [
      [target, target],
      [{ ...target, text: "내 지침" }],
      [{ ...target, delegate: true }],
      [{ ...target, priority: "required" }],
      [{ ...target, id: "custom" }],
    ]) {
      const option = precisionOption(key, rows);
      assert.ok(option.blocked && !option.selected);
      assert.equal(option.toggle(), rows);
      assert.equal(option.switchVersion(), rows);
    }
    const collision = [
      ...saved,
      { ...target, id: "custom", text: guidance[key] },
    ];
    assert.equal(precisionOption(key, collision).switchVersion(), collision);
  }
});

test("focus pairs require all 12 sources and isolate old and new wording", (t) => {
  const dir = preparePrecision("focus");
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const read = (p) => JSON.parse(readFileSync(p, "utf8"));
  const plan = read(join(dir, "plan.json"));
  assert.equal(plan.maxCalls, 72);
  assert.equal(plan.emptyRetries, 0);
  const configs = Object.fromEntries(
    plan.arms.map((a) => [a.id, read(a.config)]),
  );
  assert.equal(
    new Set(Object.values(configs).map((c) => c.budget.maxTokens)).size,
    1,
  );
  const base = previewContext(validateConfig(configs.baseline)).plan;
  assert.equal(base.active.length, 6);
  for (const [arm, extra] of Object.entries({
    order148: [previousGuidance.order],
    order: [guidance.order],
    sentence148: [previousGuidance.sentence],
    sentence: [guidance.sentence],
    combined: [guidance.order, guidance.sentence],
  })) {
    assert.equal(
      previewContext(validateConfig(configs[arm])).plan.text,
      [base.text, ...extra].join("\n"),
    );
  }
  const ids = focus.map((r) => r.id);
  const meta = {
    provider: "test",
    model: "test",
    host: "test",
    dataset: digest(focus),
    variant: "base",
    prompt: null,
  };
  verifyPair([meta, meta], ids);
  assert.throws(
    () => verifyPair([meta, meta], ids.slice(1)),
    /Incomplete focus/,
  );
  assert.deepEqual(
    reviewRows(Object.fromEntries(ids.map((id) => [id, true]))),
    focus,
  );
});

test("format hints distinguish omission, order and incomplete records from exact controls", () => {
  const json = (answer) => JSON.stringify({ answer });
  const match = (group) => focus.find((r) => r.group === group && r.jsonAnswer);
  const reverse = match("reverse");
  assert.deepEqual(
    reviewFormat(reverse, json("별팀은 솔팀과 실점은 같고 득점은 적다.")),
    [],
  );
  assert.deepEqual(
    reviewFormat(reverse, json("별팀은 솔팀보다 득점이 적고 실점은 같다.")),
    ["비교 항목 순서 확인"],
  );
  assert.deepEqual(
    reviewFormat(match("coverage"), json("봄반은 등록비가 같고 정원이 적다.")),
    ["비교 항목 누락: 대기자"],
  );
  assert.deepEqual(
    reviewFormat(match("sentence"), json("다음 달 목표 생산량 820개.")),
    ["수치 뒤 서술어 확인"],
  );
  assert.deepEqual(
    reviewFormat(match("sentence"), json("다음 달 목표 생산량은 820개입니다.")),
    [],
  );
  assert.deepEqual(
    reviewFormat(
      focus.find((r) => r.constraints.exactTitle),
      "마감까지 17일",
    ),
    [],
  );
});
