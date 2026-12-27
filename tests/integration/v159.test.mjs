import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { precisionStudy } from "../../benchmarks/precision.mjs";
import { attribution } from "../../benchmarks/datasets/attribution.mjs";
import { currentRows } from "../../benchmarks/datasets/registry.mjs";
import {
  judgeAttribution,
  attributionTemplate,
} from "../../benchmarks/attribution.mjs";
import { precisionInstruction } from "../../client/precision.js";
import { previewContext } from "../../dist/index.js";
import { digest } from "../../benchmarks/session.mjs";

const { plan, delivery, receipts } = precisionStudy("attribution");
const vote = (q) => ({
  subjectCorrect: true,
  order: true,
  attributes: q.constraints.expected.map((n) => ({
    relation: ["less", "equal", "greater"][1 + n],
    values: "correct",
  })),
});

test("subject switch preserves both values and equality in 24 fresh pairs", () => {
  const pairs = Object.values(Object.groupBy(attribution, (r) => r.source));
  assert.equal(pairs.length, 24);
  const others = new Set(
    currentRows.filter((q) => q.split !== "attribution").map((q) => q.prompt),
  );
  assert.equal(new Set(attribution.map((q) => q.prompt)).size, 48);
  for (const [a, b] of pairs) {
    assert.ok(!others.has(a.prompt) && !others.has(b.prompt));
    assert.equal(
      a.prompt.replace(a.keep[0] + " 쪽을", a.keep[1] + " 쪽을"),
      b.prompt,
    );
    assert.deepEqual(a.keep, b.keep);
    assert.deepEqual(a.constraints.orderedTerms, b.constraints.orderedTerms);
    assert.deepEqual(
      a.constraints.expected.map((n) => (n ? -n : 0)),
      b.constraints.expected,
    );
    for (const row of [a, b]) {
      for (const term of row.keep)
        assert.ok(
          row.prompt.includes(term) && row.constraints.check.includes(term),
        );
      const values = [...row.constraints.check.matchAll(/(\d+)/g)].map((m) =>
        Number(m[0]),
      );
      assert.deepEqual(
        [Math.sign(values[0] - values[1]), Math.sign(values[2] - values[3])],
        row.constraints.expected,
      );
    }
  }
  const cells = Object.values(
    Object.groupBy(attribution, (q) =>
      [q.group, q.paired, q.jsonAnswer].join(),
    ),
  );
  assert.equal(cells.length, 8);
  for (const rows of cells)
    assert.equal(
      new Set(rows.map((q) => q.constraints.expected.join())).size,
      6,
    );
});

test("switching the experimental clause preserves ordering, costs and rule selection", () => {
  assert.equal(plan.maxCalls, 192);
  assert.equal(plan.emptyRetries, 0);
  for (const suffix of ["", "_280"]) {
    const [a, b] = ["subject", "attribution"].map(
      (name) => plan.arms.find((arm) => arm.id === name + suffix).config,
    );
    const control = precisionInstruction("order", "subject");
    assert.deepEqual(a.instructions, [control]);
    const text = b.instructions[0].text;
    assert.notEqual(text, control.text);
    assert.equal(text.split(". ")[1], control.text.split(". ")[1]);
    assert.deepEqual(
      { ...b, instructions: [{ ...b.instructions[0], text: control.text }] },
      a,
    );
    const left = previewContext(a).plan,
      right = previewContext(b).plan;
    assert.equal(right.text, left.text.replace(control.text, text));
    assert.deepEqual(right.decisions, left.decisions);
    assert.equal(right.budget, suffix ? 280 : 464);
    assert.equal(delivery["attribution" + suffix].status, "selected");
  }
});

test("correct literals do not excuse swapped owners, wrong subjects or broken equality", () => {
  const q = attribution[1],
    answer =
      "누림반은 가온반보다 출석이 24명 대 25명으로 적고 결석은 6명 대 5명으로 많습니다.";
  assert.ok(judgeAttribution(q, answer, vote(q)).fact);
  assert.throws(() => judgeAttribution(q, answer, attributionTemplate()));
  const wrong = vote(q);
  wrong.subjectCorrect = false;
  wrong.attributes[0].values = "swapped";
  wrong.attributes[1].relation = "less";
  const result = judgeAttribution(
    q,
    answer.replace("24명 대 25명", "25명 대 24명"),
    wrong,
  );
  assert.deepEqual(result.errors, ["subject", "swapped-0", "direction-1"]);
  assert.ok(result.reversal && !result.fact);
  assert.deepEqual(
    judgeAttribution(q, answer.replace("24명", "124명"), vote(q)).errors,
    ["numericLiteral"],
  );
  const equal = attribution[4],
    v = vote(equal);
  assert.ok(judgeAttribution(equal, equal.keep.join(" "), v).fact);
  v.attributes[0].relation = "greater";
  v.attributes[1].relation = "missing";
  const r = judgeAttribution(equal, equal.keep.join(" "), v);
  assert.deepEqual(r.errors, ["equality-0", "omission-1"]);
  assert.ok(r.omission && r.reversal && !r.order);
});

test("blind CLI groups subject pairs, isolates caps and rejects a new attribution error", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "attr-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const write = (path, data) => writeFileSync(path, JSON.stringify(data));
  const run = (...args) =>
    execFileSync(
      process.execPath,
      ["benchmarks/ordering-review.mjs", "--attribution", ...args],
      { encoding: "utf8", stdio: "pipe" },
    );
  const blind = join(dir, "blind"),
    file = join(dir, "votes.json");
  for (const { id } of plan.arms) {
    const path = join(dir, id + ".json");
    const p = receipts[id];
    const answers = Object.fromEntries(
      attribution.map((q) => {
        const text =
          (id.startsWith("subject") ? "control " : "trial ") + q.keep.join(" ");
        return [q.id, q.jsonAnswer ? JSON.stringify({ answer: text }) : text];
      }),
    );
    write(path, answers);
    write(path + ".meta.json", {
      provider: plan.provider,
      model: plan.model,
      host: "offline",
      variant: "natural",
      plan: p,
      prompt: p.contentHash,
      experiment: digest("fixture"),
      questions: digest(Object.keys(answers).sort()),
      dataset: digest(attribution),
    });
    write(
      path + ".assembly.json",
      Object.fromEntries(
        Object.entries(answers).map(([k, v]) => [
          k,
          {
            answer: digest(v),
            planId: p.planId,
            events: [{ hash: p.contentHash }],
          },
        ]),
      ),
    );
  }
  for (const name of ["private.json", "review.json"]) {
    assert.throws(
      () =>
        execFileSync(
          process.execPath,
          [
            "--import",
            "./tests/helpers/partial-write.mjs",
            "benchmarks/ordering-review.mjs",
            "--attribution",
            "prepare",
            dir,
            blind,
          ],
          {
            env: { ...process.env, NK_TEST_PARTIAL_WRITE: join(blind, name) },
            stdio: "pipe",
          },
        ),
      /ENOSPC after partial write/,
    );
    assert.equal(existsSync(blind), false);
  }
  run("prepare", dir, blind);
  assert.throws(() => run("prepare", dir, blind), /EEXIST/);
  const rows = JSON.parse(readFileSync(join(blind, "review.json")));
  assert.equal(rows.length, 192);
  const keys = JSON.parse(readFileSync(join(blind, "private.json"))).key;
  const byToken = new Map(rows.map((r) => [r.token, r]));
  for (const row of rows) {
    assert.deepEqual(row.judgment, attributionTemplate());
    assert.ok(!("arm" in row));
    row.judgment = vote(attribution.find((q) => q.prompt === row.prompt));
    if (row.answer.includes("control")) row.judgment.subjectCorrect = false;
  }
  const score = () => {
    write(file, rows);
    return JSON.parse(run("score", dir, blind, file));
  };
  assert.ok(score().eligible);
  const last = byToken.get(keys.at(-1));
  last.judgment.attributes[0].values = "ambiguous";
  const report = score();
  assert.ok(!report.eligible && report.results.full.passed);
  const {
    report: { attribution_280: trial },
    regressions,
  } = report.results.standard;
  assert.equal(trial.bothSubjectsCorrect, 23);
  assert.equal(trial.groups.retain.both, 24);
  assert.deepEqual(trial.groups.reverse.attributionErrors.ambiguous, [
    attribution.at(-1).id,
  ]);
  assert.deepEqual(regressions.attribution, [
    { id: attribution.at(-1).id, added: ["ambiguous-0"] },
  ]);
});
