import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  splits,
  selectDataset,
  currentRows,
} from "../../benchmarks/datasets/registry.mjs";
import { digest } from "../../benchmarks/session.mjs";
import { verifyPair } from "../../benchmarks/protocol.mjs";
import { precisionStudy } from "../../benchmarks/precision.mjs";
import {
  blindOrdering,
  loadOrdering,
  scoreOrdering,
  importFlash200,
} from "../../benchmarks/ordering-review.mjs";
import { schema } from "../../benchmarks/experiment.mjs";

const { plan, receipts } = precisionStudy("ordering");
const arms = plan.arms.map((a) => a.id);
const questions = splits.ordering.rows;
const answer = (q) => (q.jsonAnswer ? '{"answer":"예시"}' : "예시");
const scope = {
  arms,
  n: questions.length,
  limit: plan.maxCalls,
  provider: plan.provider,
  model: plan.model,
  receipts: digest(receipts),
};
const historical = () => ({
  scope,
  receipts,
  rows: arms.flatMap((arm) =>
    questions.map((q) => ({
      ...q,
      arm,
      raw: answer(q),
      body: "예시",
      reason: "completed",
      hash: receipts[arm].contentHash,
      order: true,
      fact: true,
      both: false,
    })),
  ),
});

test("execution and review use the same registered rows, limits and split order", () => {
  assert.deepEqual(schema.shape.split.options, Object.keys(splits));
  assert.equal(new Set(currentRows.map((r) => r.id)).size, currentRows.length);
  assert.throws(() => selectDataset("unknown", 1));
  for (const [name, { rows, complete }] of Object.entries(splits)) {
    assert.equal(selectDataset(name, rows.length), rows);
    assert.deepEqual(
      rows,
      currentRows.filter((r) => r.split === name),
    );
    const meta = {
      provider: "test",
      host: "test",
      model: "test",
      dataset: digest(rows),
      variant: "base",
      prompt: null,
    };
    const partial = () => verifyPair([meta, meta], [rows[0].id]);
    if (complete) {
      assert.throws(() => selectDataset(name, 1), /Incomplete/);
      assert.throws(partial, /Incomplete/);
    } else {
      assert.equal(selectDataset(name, 1), rows);
      partial();
    }
  }
  assert.equal(plan.maxCalls, 200);
  assert.equal(plan.emptyRetries, 0);
});

test("archive reports semantic scores, source clusters and controls independently of format hints", () => {
  const data = historical();
  data.rows[0].order = false;
  data.rows[0].both = true;
  const report = importFlash200(data);
  assert.equal(report.baseline.main.both, 35);
  assert.equal(report.baseline.main.omissions, null);
  assert.equal(report.baseline.groups.same.bothRate, 11 / 12);
  assert.equal(report.baseline.groups.control.both, 4);
  assert.equal(report.subject.main.both, 36);
  assert.ok(report.subject.main.formatFlags > 0);
  assert.equal(report.subject.bySource.sources.length, 12);
  const d = report.subject.paired.baseline;
  assert.deepEqual(d.wins, [questions[0].id]);
  assert.equal(d.losses.length, 0);
  assert.equal(d.ties.length, 35);
  assert.ok(Math.abs(d.difference.margin - 1 / 36) < 1e-10);
  assert.equal(report.baseline.paired.subject.losses.length, 1);
});
test("archive rejects missing rows, duplicates, changed prompts and mixed plans", () => {
  for (const edit of [
    (r) => r.pop(),
    (r) => (r[0] = r[1]),
    (r) => (r[0].prompt += "?"),
    (r) => (r[0].hash = receipts.subject.contentHash),
    (r) => delete r[0].fact,
    (r) => r.splice(0, 40),
  ]) {
    const data = historical();
    edit(data.rows);
    assert.throws(() => importFlash200(data));
  }
});

test("anonymous votes are bound to the run, question and complete response", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "nk153-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const write = (path, data) => writeFileSync(path, JSON.stringify(data));
  for (const arm of arms) {
    const file = join(dir, arm + ".json");
    const answers = Object.fromEntries(questions.map((q) => [q.id, answer(q)]));
    const meta = {
      provider: plan.provider,
      model: plan.model,
      host: "offline",
      variant: "natural",
      plan: receipts[arm],
      prompt: receipts[arm].contentHash,
      experiment: digest("run"),
      questions: digest(Object.keys(answers).sort()),
      dataset: digest(questions),
    };
    write(file, answers);
    write(file + ".meta.json", meta);
    write(
      file + ".assembly.json",
      Object.fromEntries(
        questions.map((q) => [
          q.id,
          {
            answer: digest(answer(q)),
            planId: meta.plan.planId,
            events: [{ hash: meta.prompt }],
          },
        ]),
      ),
    );
  }
  const run = loadOrdering(dir);
  const { rows, privateKey } = blindOrdering(run);
  assert.equal(rows.length, 200);
  assert.equal(new Set(rows.map((r) => r.token)).size, 200);
  assert.deepEqual(Object.keys(rows[0]).sort(), [
    "answer",
    "check",
    "judgment",
    "prompt",
    "token",
  ]);
  const score = (votes = rows) => scoreOrdering(run, privateKey, votes);
  assert.throws(() => score());
  for (const row of rows)
    row.judgment = { order: true, fact: true, omission: false };
  rows.find((r) => r.token === privateKey.key[0]).judgment = {
    order: false,
    fact: false,
    omission: true,
  };
  assert.equal(score(rows.toReversed()).baseline.main.omissions, 1);
  assert.throws(() => score(rows.slice(1)), /duplicate reviews/);
  assert.throws(() => score(rows.with(0, rows[1])), /duplicate reviews/);
  assert.throws(
    () => score(rows.with(0, { ...rows[0], answer: "edited" })),
    /content changed/,
  );
  assert.throws(
    () => scoreOrdering({ ...run, run: "other" }, privateKey, rows),
    /another run/,
  );
  const path = join(dir, "list.json.meta.json");
  const meta = JSON.parse(readFileSync(path, "utf8"));
  write(path, { ...meta, experiment: digest("another") });
  assert.throws(() => loadOrdering(dir), /Mixed experiment/);
  write(path, meta);
  write(join(dir, "list.json.assembly.json"), {});
  assert.throws(() => loadOrdering(dir), /Incomplete list/);
});
