import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { positionReview } from "../../benchmarks/ordering-review.mjs";
import { precisionStudy } from "../../benchmarks/precision.mjs";
import { currentRows } from "../../benchmarks/datasets/registry.mjs";
import {
  precisionCatalog,
  precisionInstruction,
} from "../../client/precision.js";
import { previewContext } from "../../dist/index.js";
import { digest } from "../../benchmarks/session.mjs";
const { questions, arms, blindOrdering, scoreOrdering } = positionReview;
const { plan, delivery } = precisionStudy("positions");

test("three-item prompts balance actual positions, directions and formats within each group", () => {
  const other = new Set(
    currentRows.filter((q) => q.split !== "positions").map((q) => q.prompt),
  );
  assert.equal(questions.length, 72);
  assert.equal(new Set(questions.map((q) => q.prompt)).size, 72);
  assert.ok(questions.every((q) => !other.has(q.prompt)));
  for (const rows of Object.values(Object.groupBy(questions, (q) => q.group))) {
    const frequencies = (key) =>
      Object.values(Object.groupBy(rows, key)).map((group) => group.length);
    assert.deepEqual(
      frequencies((q) => [q.reverse, q.numeric, q.jsonAnswer].join()),
      Array(8).fill(3),
    );
    assert.deepEqual(
      frequencies((q) =>
        q.constraints.check.match(/수 (같음|적음|많음)/g).join(),
      ),
      Array(6).fill(4),
    );
    assert.deepEqual(
      frequencies((q) =>
        q.constraints.orderedTerms
          .map((term) => q.prompt.indexOf(term))
          .map((x, _, all) => all.filter((y) => y < x).length)
          .join(),
      ),
      Array(6).fill(4),
    );
  }
  const triples = Object.values(Object.groupBy(questions, (q) => q.source));
  assert.equal(triples.length, 24);
  let tail = 0;
  for (const [a, b, c] of triples) {
    assert.deepEqual(a.keep, a.constraints.orderedTerms);
    assert.deepEqual(a.constraints, b.constraints);
    assert.notDeepEqual(a.keep, b.keep);
    assert.deepEqual(b.keep, c.keep);
    assert.deepEqual(c.keep, c.constraints.orderedTerms);
    assert.equal(
      a.prompt.replace(a.keep.join(", "), b.keep.join(", ")),
      b.prompt,
    );
    assert.equal(b.prompt.split("세 항목")[0], c.prompt.split("세 항목")[0]);
    assert.match(c.prompt, /목록 순서대로/);
    if (a.keep[0] === b.keep[0]) tail++;
  }
  assert.equal(tail, 12);
});

test("only the order clause changes at both caps, with identical delivered rules", () => {
  assert.equal(plan.maxCalls, 288);
  assert.equal(plan.emptyRetries, 0);
  const instruction = precisionInstruction("order", "subject");
  for (const suffix of ["", "_280"]) {
    const [control, trial] = ["subject", "positions"].map(
      (k) => plan.arms.find((a) => a.id === k + suffix).config,
    );
    assert.deepEqual(control.instructions, [instruction]);
    const candidate = trial.instructions[0];
    assert.ok(candidate.text.includes("명시한 경우에만"));
    assert.equal(
      candidate.text.split(". ")[0],
      instruction.text.split(". ")[0],
    );
    assert.ok(
      !Object.values(precisionCatalog.order.templates).some(
        (t) => t.text === candidate.text,
      ),
    );
    assert.deepEqual({ ...trial, instructions: [instruction] }, control);
    const [a, b] = [control, trial].map(
      (config) => previewContext(config).plan,
    );
    assert.equal(b.budget, suffix ? 280 : 464);
    assert.equal(b.text, a.text.replace(instruction.text, candidate.text));
    assert.deepEqual(b.decisions, a.decisions);
    assert.equal(delivery["positions" + suffix].status, "selected");
    assert.deepEqual(
      delivery["positions" + suffix],
      delivery["subject" + suffix],
    );
  }
});

test("blind sequence votes separate tail swaps from wrong starts, omissions and reversals", (t) => {
  const cells = arms.flatMap((arm) =>
    questions.map((q) => {
      const terms = q.constraints.orderedTerms;
      const answer = (
        arm.startsWith("subject") ? [terms[0], terms[2], terms[1]] : terms
      ).join(" ");
      return {
        arm,
        id: q.id,
        answer: q.jsonAnswer ? JSON.stringify({ answer }) : answer,
      };
    }),
  );
  const dir = mkdtempSync(join(tmpdir(), "positions-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const write = (f, x) => writeFileSync(f, JSON.stringify(x));
  for (const arm of arms) {
    const file = join(dir, arm + ".json"),
      record = positionReview.receipts[arm];
    const answers = Object.fromEntries(
      cells.filter((c) => c.arm === arm).map((c) => [c.id, c.answer]),
    );
    write(file, answers);
    write(file + ".meta.json", {
      provider: plan.provider,
      model: plan.model,
      host: "offline",
      variant: "natural",
      plan: record,
      prompt: record.contentHash,
      dataset: digest(questions),
      questions: digest(Object.keys(answers).sort()),
      experiment: digest("positions-test"),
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
  const run = positionReview.loadOrdering(dir);
  assert.deepEqual(run.cells, cells);
  const { rows, privateKey } = blindOrdering(run);
  const byToken = new Map(rows.map((r) => [r.token, r]));
  const vote = (i) => byToken.get(privateKey.key[i]).judgment;
  const score = () => scoreOrdering(run, privateKey, rows);
  assert.throws(score);
  for (const [i, c] of cells.entries()) {
    assert.ok(!("order" in vote(i)));
    Object.assign(vote(i), {
      sequence: c.arm.startsWith("subject") ? "132" : "123",
      fact: true,
      reversal: false,
      omission: false,
    });
  }
  const result = score();
  assert.equal(result.eligible, true);
  const full = result.results.full.report;
  assert.equal(full.subject.main.both, 0);
  assert.equal(full.subject.main.firstCorrectTailWrong.length, 72);
  assert.equal(full.positions.main.both, 72);
  assert.equal(full.positions.bySource.sources.length, 24);
  vote(0).sequence = "213";
  const first = score().results.full.report.subject;
  assert.equal(first.groups.aligned.firstCorrectTailWrong.length, 23);
  assert.equal(first.main.sequences["213"], 1);
  vote(0).sequence = "112";
  assert.throws(score);
  Object.assign(vote(0), { sequence: "123", fact: false, omission: true });
  assert.throws(score, /Omitted/);
  vote(0).sequence = "other";
  Object.assign(vote(cells.length - 1), { fact: false, reversal: true });
  const regressed = score();
  assert.ok(regressed.results.full.passed);
  assert.equal(regressed.eligible, false);
  assert.deepEqual(regressed.results.standard.regressions.reversal, [
    questions.at(-1).id,
  ]);
});
