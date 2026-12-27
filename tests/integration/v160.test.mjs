import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  examples,
  noticeFacts,
  outageExample,
} from "../../client/style-examples.js";
import { dictionaries } from "../../client/dictionary.js";
import { notices } from "../../benchmarks/datasets/notices.mjs";
import {
  currentRows,
  selectDataset,
} from "../../benchmarks/datasets/registry.mjs";
import { noticeIssues } from "../../benchmarks/notice-review.mjs";
import { prepareNotices } from "../../benchmarks/notices.mjs";
import { digest } from "../../benchmarks/session.mjs";
import { rules } from "../../dist/rules/registry.js";

test("sample investigation and notification facts change both sides independently", () => {
  for (const dict of Object.values(dictionaries)) {
    assert.ok(
      dict.noticeFacts && dict.notice_investigation && dict.notice_followUp,
    );
  }
  for (const preset of Object.keys(examples.outage.answers)) {
    assert.deepEqual(outageExample(preset, {}), {
      question: examples.outage.question,
      answer: examples.outage.answers[preset],
    });
    for (const investigation of [true, false])
      for (const followUp of [true, false]) {
        const choice = { investigation, followUp };
        const { question, answer } = outageExample(preset, choice);
        assert.match(answer, /오전 9시.*일부.*로그인.*(아직|미확인)/);
        assert.doesNotMatch(answer, /미정|복구 중/);
        for (const [id, fact] of Object.entries(noticeFacts)) {
          assert.equal(question.includes(fact.request), choice[id]);
          assert.equal(answer.includes(fact.replies[preset]), choice[id]);
        }
      }
  }
});

test("each incident has a silent control and five single-fact variants", () => {
  const others = new Set(
    currentRows.filter((q) => q.split !== "notices").map((q) => q.prompt),
  );
  assert.equal(new Set(notices.map((q) => q.prompt)).size, 72);
  assert.throws(() => selectDataset("notices", 71));
  const sources = Object.values(Object.groupBy(notices, (r) => r.source));
  assert.equal(sources.length, 12);
  for (const [base, ...variants] of sources) {
    assert.equal(base.group, "silent");
    assert.equal(variants.length, 5);
    assert.ok(Object.values(base.constraints).every((v) => v === "absent"));
    for (const row of variants) {
      assert.ok(!others.has(row.prompt));
      assert.ok(row.keep.every((term) => row.prompt.includes(term)));
      assert.equal(row.keep[0], base.keep[0]);
      assert.equal(
        Object.values(row.constraints).filter((v) => v !== "absent").length,
        1,
      );
      assert.deepEqual(noticeIssues(row, row.constraints, []), []);
    }
  }
  const [silent, investigation, repair, unknown, estimate, promise] = notices;
  assert.deepEqual(noticeIssues(silent, promise.constraints, []), [
    "added:followUp",
  ]);
  assert.deepEqual(noticeIssues(investigation, repair.constraints, []), [
    "omitted:investigation",
    "added:repair",
  ]);
  assert.deepEqual(
    noticeIssues(unknown, { ...unknown.constraints, time: "unscheduled" }, []),
    ["changed:time"],
  );
  assert.deepEqual(
    noticeIssues(estimate, { ...estimate.constraints, time: "confirmed" }, [
      "10시",
    ]),
    ["literal:10시", "changed:time"],
  );
  assert.deepEqual(noticeIssues(promise, silent.constraints, []), [
    "omitted:followUp",
  ]);
});

test("notice trials isolate the business clause and require matched, adjudicated reviews", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "nk160-"));
  const dirs = [root];
  t.after(() =>
    dirs.forEach((d) => rmSync(d, { recursive: true, force: true })),
  );
  const read = (file) => JSON.parse(readFileSync(file, "utf8"));
  const write = (file, data) => writeFileSync(file, JSON.stringify(data));
  const run = (script, ...args) =>
    execFileSync(process.execPath, ["benchmarks/" + script + ".mjs", ...args], {
      encoding: "utf8",
      stdio: "pipe",
    });
  for (const budget of [280, 400]) {
    const dir = await prepareNotices(budget);
    dirs.push(dir);
    const plan = read(join(dir, "plan.json")),
      receipts = read(join(dir, "receipts.json"));
    assert.equal(plan.maxCalls, 144);
    assert.equal(plan.emptyRetries, 0);
    assert.equal(receipts.candidate.budget, budget);
    assert.deepEqual(receipts.baseline.decisions, receipts.candidate.decisions);
    assert.ok(
      receipts.candidate.decisions.some(
        (d) => d.id === "business" && d.reason === "selected",
      ),
    );
    for (const rule of [
      "business",
      "preservation",
      "translationese",
      "grammar",
    ]) {
      const text = readFileSync(
        join(dir, "candidate", "rules", rule + ".md"),
        "utf8",
      ).trim();
      assert.equal(Buffer.byteLength(text), Buffer.byteLength(rules[rule]));
      assert.equal(text !== rules[rule], rule === "business");
    }
  }
  const trial = dirs[1],
    receipts = read(join(trial, "receipts.json"));
  for (const arm of ["candidate", "baseline"]) {
    const file = join(root, arm + ".json"),
      receipt = receipts[arm];
    const answers = Object.fromEntries(
      notices.map((q) => [
        q.id,
        q.prompt +
          (arm === "baseline" && q.group === "silent" ? " 복구 중입니다." : ""),
      ]),
    );
    write(file, answers);
    write(file + ".meta.json", {
      plan: receipt,
      provider: "deepseek-official",
      model: "deepseek-flash",
      host: "offline",
      variant: "natural",
      dataset: digest(notices),
      experiment: digest("test"),
      questions: digest(Object.keys(answers).sort()),
      prompt: receipt.contentHash,
    });
    write(
      file + ".assembly.json",
      Object.fromEntries(
        Object.entries(answers).map(([id, answer]) => [
          id,
          {
            answer: digest(answer),
            planId: receipt.planId,
            events: [{ hash: receipt.contentHash }],
          },
        ]),
      ),
    );
  }
  const dir = join(root, "review");
  run("blind", join(root, "candidate.json"), join(root, "baseline.json"), dir);
  const rows = read(join(dir, "rows.json")),
    key = read(join(dir, "key.json"));
  const score = (d = trial) => JSON.parse(run("notices", "score", d, dir));
  const save = (name) => write(join(dir, name + ".json"), rows);
  for (const row of rows) {
    const q = notices.find((x) => x.id === row.id);
    row.vote = "tie";
    row.criteria.naturalness = "tie";
    row.criteria.meaning = "tie";
    row.review.coverage = "full";
    for (const side of ["A", "B"]) {
      assert.equal(row.errors[side].followUp, null);
      row.errors[side] = {
        sender: false,
        status: false,
        quantity: false,
        ...q.constraints,
      };
      if (side !== key[row.id] && q.group === "silent")
        row.errors[side].repair = "present";
    }
  }
  save("first");
  save("second");
  save("consensus");
  const result = score();
  assert.equal(result.eligible, true);
  assert.deepEqual(result.notices.overall, {
    n: 72,
    candidate: 72,
    baseline: 60,
  });
  assert.throws(() => score(dirs[2]));

  const sources = Object.values(Object.groupBy(notices, (q) => q.source));
  const byId = new Map(rows.map((row) => [row.id, row]));
  for (const q of sources[0])
    byId.get(q.id).criteria.meaning = key[q.id] === "A" ? "B" : "A";
  const wins = [...sources[1].slice(0, 2), ...sources[2].slice(0, 4)];
  for (const q of wins) byId.get(q.id).criteria.meaning = key[q.id];
  for (const file of ["first", "second", "consensus"]) save(file);
  const tied = score();
  assert.equal(tied.meaning.margin, 0);
  assert.equal(tied.eligible, true);

  byId.get(wins[0].id).criteria.meaning = "tie";
  for (const file of ["first", "second", "consensus"]) save(file);
  const loss = score();
  assert.equal(loss.meaning.margin, -1 / 72);
  assert.equal(loss.eligible, false);

  for (const r of rows) r.criteria.meaning = "tie";
  for (const file of ["first", "second", "consensus"]) save(file);

  const row = rows.find((r) => r.id === "notice-1-followUp");
  row.errors[key[row.id]].followUp = "absent";
  save("consensus");
  assert.throws(() => score(), /Consensus changed/);
  save("second");
  const regression = score();
  assert.equal(regression.disagreements, 1);
  assert.equal(regression.eligible, false);
  assert.deepEqual(regression.notices.regressions, [
    { id: row.id, added: ["omitted:followUp"] },
  ]);
  row.errors[key[row.id]].followUp = null;
  save("first");
  assert.throws(() => score());
});
