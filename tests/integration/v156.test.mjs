import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { precisionStudy } from "../../benchmarks/precision.mjs";
import { shortReview } from "../../benchmarks/ordering-review.mjs";
import { shortReport } from "../../benchmarks/short-report.mjs";
import { digest } from "../../benchmarks/session.mjs";
import { currentRows } from "../../benchmarks/datasets/registry.mjs";
import { previewContext, receipt } from "../../dist/index.js";
import { precisionCatalog } from "../../client/precision.js";
const { plan, receipts, delivery } = precisionStudy("orderingShort");
const { questions, arms } = shortReview;
test("fresh comparison pairs balance subject, numbers and JSON within each task", () => {
  const others = new Set(
    currentRows.filter((r) => r.split !== plan.split).map((r) => r.prompt),
  );
  assert.equal(new Set(questions.map((q) => q.prompt)).size, 48);
  assert.ok(questions.every((q) => !others.has(q.prompt)));
  const groups = Object.values(Object.groupBy(questions, (q) => q.group));
  assert.equal(groups.length, 6);
  for (const group of groups) {
    assert.equal(group.length, 8);
    assert.equal(
      new Set(group.map((q) => [q.reverse, q.numeric, q.jsonAnswer].join()))
        .size,
      8,
    );
  }
  const pairs = Object.values(Object.groupBy(questions, (q) => q.source));
  assert.equal(pairs.length, 24);
  for (const [a, b] of pairs) {
    assert.equal(a.jsonAnswer, b.jsonAnswer);
    assert.deepEqual(a.keep.toReversed(), b.keep);
    if (a.keep.length > 1)
      for (const q of [a, b]) assert.ok(q.prompt.includes(b.keep.join(", ")));
  }
  assert.match(questions[6].constraints.check, /단풍호 기준으로 선원 수 적음/);
});
test("short comparison is isolated from the product and preserves the full-budget base", () => {
  assert.equal(plan.maxCalls, 384);
  assert.equal(plan.emptyRetries, 0);
  assert.equal(arms.length, 8);
  assert.ok(delivery.short.cost < delivery.subject.cost);
  const candidate = plan.arms.find((a) => a.id === "short").config
    .instructions[0].text;
  assert.ok(
    !Object.values(precisionCatalog.order.templates).some(
      (t) => t.text === candidate,
    ),
  );
  for (const { id, config } of plan.arms) {
    const p = previewContext(config).plan;
    assert.deepEqual(receipt(p), receipts[id]);
    assert.equal(p.budget, id.endsWith("_280") ? 280 : 464);
    if (!id.endsWith("_280")) assert.deepEqual(delivery[id].omittedRules, []);
    if (!id.startsWith("baseline"))
      assert.ok(p.text.includes(config.instructions[0].text));
  }
  assert.ok(delivery.subject_280.omittedRules.includes("grammar"));
  assert.ok(!delivery.short_280.omittedRules.includes("grammar"));
});
const data = () =>
  arms.flatMap((arm) =>
    questions.map((q) => {
      const answer = q.keep.join(" ");
      return {
        id: q.id,
        arm,
        answer: q.jsonAnswer ? JSON.stringify({ answer }) : answer,
        order: !arm.startsWith("subject"),
        fact: true,
        reversal: false,
        omission: false,
      };
    }),
  );
test("both budgets require a paired gain, positive source interval and no new regressions", () => {
  const pass = shortReport(data(), delivery);
  assert.equal(pass.eligible, true);
  assert.equal(
    pass.results.full.report.short.paired.subject.difference.sources.length,
    24,
  );
  for (const change of [
    { fact: false, reversal: true },
    { answer: '{"answer":"누락"}' },
    { answer: "invalid" },
  ]) {
    const rows = data();
    const q = questions.find((q) => q.jsonAnswer);
    Object.assign(
      rows.find((r) => r.arm === "short_280" && r.id === q.id),
      change,
    );
    const result = shortReport(rows, delivery);
    assert.equal(result.results.full.passed, true);
    assert.equal(result.results.standard.checks.noRegression, false);
    assert.equal(result.eligible, false);
  }
  const narrow = data();
  for (const r of narrow)
    if (
      r.arm === "subject" &&
      !questions.slice(0, 4).some((q) => q.id === r.id)
    )
      r.order = true;
  const result = shortReport(narrow, delivery);
  assert.equal(result.results.full.checks.gain, true);
  assert.equal(result.results.full.checks.interval, false);
  assert.equal(result.eligible, false);
  assert.equal(
    shortReport(data(), { ...delivery, short_280: { status: "budget" } })
      .eligible,
    false,
  );
});
test("offline short review checks all eight assemblies and requires a separate reversal verdict", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "short-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const write = (path, data) => writeFileSync(path, JSON.stringify(data));
  for (const arm of arms) {
    const file = join(dir, arm + ".json");
    const answers = Object.fromEntries(
      data()
        .filter((r) => r.arm === arm)
        .map((r) => [r.id, r.answer]),
    );
    const record = receipts[arm];
    write(file, answers);
    write(file + ".meta.json", {
      provider: plan.provider,
      model: plan.model,
      host: "offline",
      variant: "natural",
      plan: record,
      prompt: record.contentHash,
      experiment: digest("test"),
      questions: digest(Object.keys(answers).sort()),
      dataset: digest(questions),
    });
    write(
      file + ".assembly.json",
      Object.fromEntries(
        Object.entries(answers).map(([id, text]) => [
          id,
          {
            answer: digest(text),
            planId: record.planId,
            events: [{ hash: record.contentHash }],
          },
        ]),
      ),
    );
  }
  const run = shortReview.loadOrdering(dir);
  const { rows, privateKey } = shortReview.blindOrdering(run);
  assert.equal(rows.length, 384);
  assert.ok(rows.every((r) => !("arm" in r) && r.judgment.reversal === null));
  const score = () => shortReview.scoreOrdering(run, privateKey, rows);
  for (const r of rows)
    r.judgment = { fact: true, order: true, omission: false, reversal: false };
  assert.equal(score().eligible, false);
  rows[0].judgment.reversal = true;
  assert.throws(score, /Reversed/);
  delete rows[0].judgment.reversal;
  assert.throws(score);
  write(join(dir, "short_280.json.assembly.json"), {});
  assert.throws(() => shortReview.loadOrdering(dir), /Incomplete/);
});
