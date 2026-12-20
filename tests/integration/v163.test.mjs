import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { dictionaries } from "../../client/dictionary.js";
import { rewriteExamples } from "../../client/rewrite-examples.js";
import { examples } from "../../client/style-examples.js";
import { recommendations } from "../../client/preferences.js";
import { rewrites } from "../../benchmarks/datasets/rewrites.mjs";
import {
  selectDataset,
  currentRows,
} from "../../benchmarks/datasets/registry.mjs";
import { prepareRewrites } from "../../benchmarks/rewrites.mjs";
import {
  rewriteTemplate,
  preferenceResults,
} from "../../benchmarks/request-review.mjs";
import { digest } from "../../benchmarks/session.mjs";
import { rules } from "../../dist/rules/registry.js";

test("editing preserves who, when, how many, and the repeated action in all five presets", () => {
  for (const dict of Object.values(dictionaries))
    for (const k of ["rewriteStatus", "rewriteCompleted", "rewritePlanned"])
      assert.ok(dict[k]);
  assert.equal(examples.rewrite, rewriteExamples.completed);
  for (const [state, { answers, question }] of Object.entries(
    rewriteExamples,
  )) {
    assert.deepEqual(Object.keys(answers), Object.keys(recommendations));
    assert.match(question, /다시 재발송되어/);
    for (const text of Object.values(answers)) {
      for (const term of [
        "발송팀",
        "안내문 6건",
        state === "completed" ? "오늘 오전 9시" : "내일 오전 9시",
      ])
        assert.ok(text.includes(term));
      assert.match(text, /다시 보|재발송/);
      assert.doesNotMatch(text, /다시 재|되어졌|되어질/);
      assert.match(
        text,
        state === "planned" ? /예정|보낼 거예요/ : /보냈|했습니다|완료/,
      );
    }
  }
});
test("rewrites hold the task fixed across actor and progress variants", () => {
  assert.equal(new Set(rewrites.map((x) => x.prompt)).size, 48);
  assert.equal(new Set(currentRows.map((x) => x.id)).size, currentRows.length);
  assert.throws(() => selectDataset("rewrites", 47));
  const tasks = Object.values(Object.groupBy(rewrites, (q) => q.source));
  assert.equal(tasks.length, 12);
  for (const task of tasks) {
    assert.deepEqual(
      task.map((q) => q.group),
      [
        "named-completed",
        "named-planned",
        "unspecified-completed",
        "unspecified-planned",
      ],
    );
    for (const q of task) {
      const { actor, action, state } = q.constraints;
      assert.equal(action, task[0].constraints.action);
      assert.equal(q.prompt.includes(task[0].keep[0]), actor === "named");
      assert.equal(q.prompt.includes("예정"), state === "planned");
      assert.ok(q.prompt.includes("다시 재" + action));
      assert.ok(q.keep.every((k) => q.prompt.includes(k)));
    }
  }
  const result = preferenceResults(
    rewrites.map((q) => ({
      ...q,
      ...q.constraints,
      candidate: [],
      baseline: [],
    })),
    rewrites.map((q) => ({
      id: q.id,
      result: q.group === "unspecified-planned" ? "second" : "first",
    })),
    { byActor: "actor", byState: "state" },
  );
  assert.ok(result.overall.margin > 0);
  assert.equal(result.passed, false);
});
test("isolate translationese within each style and reject meaning loss despite a preference win", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "nk163-"));
  const dirs = [root];
  t.after(() =>
    dirs.forEach((d) => rmSync(d, { recursive: true, force: true })),
  );
  const read = (f) => JSON.parse(readFileSync(f, "utf8"));
  const write = (file, data) => writeFileSync(file, JSON.stringify(data));
  const run = (script, ...args) =>
    execFileSync(process.execPath, ["benchmarks/" + script + ".mjs", ...args], {
      encoding: "utf8",
      stdio: "pipe",
    });
  await assert.rejects(prepareRewrites("general"));
  for (const style of ["business", "report"]) {
    const dir = await prepareRewrites(style);
    dirs.push(dir);
    const plan = read(join(dir, "plan.json")),
      receipts = read(join(dir, "receipts.json"));
    assert.equal(plan.maxCalls, 96);
    assert.equal(plan.emptyRetries, 0);
    assert.equal(receipts.candidate.budget, 400);
    assert.deepEqual(receipts.baseline.decisions, receipts.candidate.decisions);
    for (const id of ["grammar", "preservation", style, "translationese"])
      assert.ok(
        receipts.candidate.decisions.some(
          (d) => d.id === id && d.reason === "selected",
        ),
      );
    const rule = (id) =>
      readFileSync(join(dir, "candidate", "rules", id + ".md"), "utf8").trim();
    for (const id of ["grammar", "preservation", style])
      assert.equal(rule(id), rules[id]);
    assert.notEqual(rule("translationese"), rules.translationese);
    assert.equal(
      rule("translationese").split(". ").slice(1).join(". "),
      rules.translationese.split(". ").slice(1).join(". "),
    );
  }
  const dir = dirs[1],
    receipts = read(join(dir, "receipts.json"));
  for (const arm of ["candidate", "baseline"]) {
    const f = join(root, arm + ".json"),
      p = receipts[arm];
    const answers = Object.fromEntries(
      rewrites.map((q) => [q.id, arm + " " + q.keep.join(" ")]),
    );
    write(f, answers);
    write(f + ".meta.json", {
      plan: p,
      provider: "deepseek-official",
      model: "deepseek-flash",
      host: "offline",
      variant: "natural",
      dataset: digest(rewrites),
      experiment: digest("test"),
      questions: digest(Object.keys(answers).sort()),
      prompt: p.contentHash,
    });
    write(
      f + ".assembly.json",
      Object.fromEntries(
        Object.entries(answers).map(([id, answer]) => [
          id,
          {
            answer: digest(answer),
            planId: p.planId,
            events: [{ hash: p.contentHash }],
          },
        ]),
      ),
    );
  }
  const review = join(root, "review");
  run(
    "blind",
    join(root, "candidate.json"),
    join(root, "baseline.json"),
    review,
  );
  const rows = read(join(review, "rows.json")),
    key = read(join(review, "key.json"));
  const save = (name) => write(join(review, name + ".json"), rows);
  const score = () => JSON.parse(run("rewrites", "score", dir, review));
  for (const row of rows) {
    row.vote = row.criteria.naturalness = key[row.id];
    row.criteria.meaning = "tie";
    row.review.coverage = "full";
    for (const flags of Object.values(row.errors)) {
      assert.deepEqual(flags, {
        sender: null,
        status: null,
        quantity: null,
        ...rewriteTemplate(),
      });
      for (const k of Object.keys(flags)) flags[k] = false;
    }
  }
  save("first");
  save("second");
  save("consensus");
  const report = score();
  assert.ok(report.eligible);
  assert.equal(report.rewrites.byActor.named.n, 24);
  assert.throws(() => run("rewrites", "score", dirs[2], review));
  assert.equal(report.rewrites.byState.completed.n, 24);
  const row = rows.find((r) => r.id === "rewrite-1-unspecified-planned");
  const side = row.errors[key[row.id]];
  for (const field of Object.keys(rewriteTemplate())) side[field] = true;
  save("consensus");
  assert.throws(score, /Consensus changed/);
  save("second");
  const regression = score();
  assert.equal(regression.disagreements, 1);
  assert.equal(regression.eligible, false);
  assert.equal(
    regression.rewrites.groups["unspecified-planned"].candidate.lostRepeat,
    1,
  );
  assert.deepEqual(regression.rewrites.regressions, [
    { id: row.id, added: Object.keys(rewriteTemplate()) },
  ]);
  for (const field of Object.keys(rewriteTemplate())) side[field] = false;
  side.sender = true;
  side.status = true;
  save("second");
  save("consensus");
  const invented = score();
  assert.equal(invented.eligible, false);
  assert.deepEqual(invented.rewrites.regressions, [
    { id: row.id, added: ["sender", "status"] },
  ]);
  side.lostRepeat = null;
  save("consensus");
  assert.throws(score);
});
