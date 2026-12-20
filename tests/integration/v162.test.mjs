import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { reportExamples } from "../../client/report-examples.js";
import { dictionaries } from "../../client/dictionary.js";
import { reports } from "../../benchmarks/datasets/reports.mjs";
import {
  currentRows,
  selectDataset,
} from "../../benchmarks/datasets/registry.mjs";
import { reportIssues } from "../../benchmarks/report-review.mjs";
import { prepareReports } from "../../benchmarks/reports.mjs";
import { digest } from "../../benchmarks/session.mjs";
import { rules } from "../../dist/rules/registry.js";

test("report previews keep both stages and distinguish checkpoints from approval", () => {
  for (const dict of Object.values(dictionaries))
    for (const key of [
      "sampleReport",
      "reportCounts",
      "reportPending",
      "reportApproved",
    ])
      assert.ok(dict[key]);
  for (const [stage, { question, answers }] of Object.entries(reportExamples)) {
    assert.equal(Object.keys(answers).length, 5);
    for (const text of [question, ...Object.values(answers)]) {
      for (const term of [
        "검수팀",
        "운영팀",
        "자막 파일 12개",
        "어제 밤 11시",
        "오늘 오전 7시",
        "검수 완료",
        stage === "pending" ? "승인 대기" : "승인 완료",
      ])
        assert.ok(text.includes(term), term);
      assert.equal(text.includes("기준"), stage === "pending");
      assert.ok(
        !text.includes(stage === "pending" ? "승인 완료" : "승인 대기"),
      );
    }
  }
});

test("report tasks cross actor swaps with approval state at fixed times", () => {
  assert.equal(new Set(reports.map((q) => q.prompt)).size, 48);
  assert.throws(() => selectDataset("reports", 47));
  assert.equal(new Set(currentRows.map((q) => q.id)).size, currentRows.length);
  const sources = Object.values(Object.groupBy(reports, (q) => q.source));
  assert.equal(sources.length, 12);
  for (const rows of sources) {
    assert.deepEqual(
      rows.map((q) => q.group),
      [
        "direct-pending",
        "direct-approved",
        "swapped-pending",
        "swapped-approved",
      ],
    );
    const base = rows[0].constraints;
    for (const q of rows) {
      const c = q.constraints;
      assert.ok(q.keep.every((term) => q.prompt.includes(term)));
      assert.equal(
        c.reviewActor,
        q.group.startsWith("direct") ? base.reviewActor : base.approvalActor,
      );
      assert.equal(
        c.approvalActor,
        q.group.startsWith("direct") ? base.approvalActor : base.reviewActor,
      );
      assert.equal(c.reviewTime, base.reviewTime);
      assert.equal(c.approvalTime, base.approvalTime);
      assert.equal(
        c.timeRole,
        q.group.endsWith("pending") ? "checkpoint" : "event",
      );
    }
  }
  assert.deepEqual(
    reportIssues(
      reports[0],
      {
        reviewActor: "swapped",
        approvalActor: "swapped",
        reviewTime: "swapped",
        approvalTime: "swapped",
        reviewLabel: "correct",
        approvalLabel: "changed",
        timeRole: "event",
      },
      ["승인 대기"],
    ),
    [
      "literal:승인 대기",
      "swapped:reviewActor",
      "swapped:approvalActor",
      "swapped:reviewTime",
      "swapped:approvalTime",
      "changed:approvalLabel",
      "event:timeRole",
    ],
  );
});

test("report trials isolate the report clause and require matched, adjudicated reviews", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "nk162-"));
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
    const dir = await prepareReports(budget);
    dirs.push(dir);
    const plan = read(join(dir, "plan.json")),
      receipts = read(join(dir, "receipts.json"));
    assert.equal(plan.maxCalls, 96);
    assert.equal(plan.emptyRetries, 0);
    assert.equal(receipts.candidate.budget, budget);
    assert.deepEqual(receipts.baseline.decisions, receipts.candidate.decisions);
    assert.ok(
      receipts.candidate.decisions.some(
        (d) => d.id === "report" && d.reason === "selected",
      ),
    );
    for (const rule of [
      "report",
      "preservation",
      "translationese",
      "grammar",
    ]) {
      const text = readFileSync(
        join(dir, "candidate", "rules", rule + ".md"),
        "utf8",
      ).trim();
      assert.equal(Buffer.byteLength(text), Buffer.byteLength(rules[rule]));
      assert.equal(text !== rules[rule], rule === "report");
    }
  }
  const trial = dirs[1],
    receipts = read(join(trial, "receipts.json"));
  for (const arm of ["candidate", "baseline"]) {
    const file = join(root, arm + ".json"),
      receipt = receipts[arm];
    const answers = Object.fromEntries(
      reports.map((q) => [
        q.id,
        q.prompt +
          (arm === "baseline" && q.group === "direct-pending"
            ? " 이 시각에 승인했습니다."
            : ""),
      ]),
    );
    write(file, answers);
    write(file + ".meta.json", {
      plan: receipt,
      provider: "deepseek-official",
      model: "deepseek-flash",
      host: "offline",
      variant: "natural",
      dataset: digest(reports),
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
  const score = (d = trial) => JSON.parse(run("reports", "score", d, dir));
  const save = (name) => write(join(dir, name + ".json"), rows);
  for (const row of rows) {
    const q = reports.find((x) => x.id === row.id);
    row.vote = "tie";
    row.criteria.naturalness = "tie";
    row.criteria.meaning = "tie";
    row.review.coverage = "full";
    for (const side of ["A", "B"]) {
      assert.equal(row.errors[side].timeRole, null);
      row.errors[side] = {
        sender: false,
        status: false,
        quantity: false,
        reviewActor: "correct",
        approvalActor: "correct",
        reviewTime: "correct",
        approvalTime: "correct",
        reviewLabel: "correct",
        approvalLabel: "correct",
        timeRole: q.constraints.timeRole,
      };
      if (side !== key[row.id] && q.group === "direct-pending")
        row.errors[side].timeRole = "event";
    }
  }
  save("first");
  save("second");
  save("consensus");
  const result = score();
  assert.equal(result.eligible, true);
  assert.deepEqual(result.reports.overall, {
    n: 48,
    candidate: 48,
    baseline: 36,
  });
  assert.throws(() => score(dirs[2]));
  const row = rows.find((r) => r.id === "stage-report-1-swapped-approved");
  row.errors[key[row.id]].reviewActor = "swapped";
  save("consensus");
  assert.throws(() => score(), /Consensus changed/);
  save("second");
  const regression = score();
  assert.equal(regression.disagreements, 1);
  assert.equal(regression.eligible, false);
  assert.deepEqual(regression.reports.regressions, [
    { id: row.id, added: ["swapped:reviewActor"] },
  ]);
  row.errors[key[row.id]].reviewActor = null;
  save("first");
  assert.throws(() => score());
});
