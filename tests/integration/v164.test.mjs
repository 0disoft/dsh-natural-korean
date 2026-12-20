import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import {
  prepareSuite,
  scoreSuite,
  blindTrial,
} from "../../benchmarks/suite.mjs";
import { schema, experimentId } from "../../benchmarks/experiment.mjs";
import { digest } from "../../benchmarks/session.mjs";
import { splits } from "../../benchmarks/datasets/registry.mjs";
import {
  positionReview,
  attributionReview,
} from "../../benchmarks/ordering-review.mjs";
import { reportFields } from "../../benchmarks/report-review.mjs";

const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const save = (file, data) => writeFileSync(file, JSON.stringify(data));

function fixture(index, trialId, dir, host = "offline") {
  const plan = schema.parse(read(join(dir, "plan.json")));
  const receipts = read(join(dir, "receipts.json"));
  const questions = splits[plan.split].rows;
  const results = join(dir, "results"),
    review = join(dir, "review");
  mkdirSync(results);
  for (const { id } of plan.arms) {
    const file = join(results, id + ".json"),
      receipt = receipts[id];
    const answers = {},
      assembly = {};
    for (const q of questions) {
      const answer = "private-marker " + id + " " + q.keep.join(" ");
      answers[q.id] = q.jsonAnswer ? JSON.stringify({ answer }) : answer;
      assembly[q.id] = {
        answer: digest(answers[q.id]),
        planId: receipt.planId,
        events: [{ hash: receipt.contentHash }],
      };
    }
    save(file, answers);
    save(file + ".assembly.json", assembly);
    save(file + ".meta.json", {
      host,
      model: plan.model,
      provider: plan.provider,
      variant: "natural",
      dataset: digest(questions),
      questions: digest(Object.keys(answers).sort()),
      experiment: experimentId(plan),
      plan: receipt,
      prompt: receipt.contentHash,
    });
  }
  const method = { positions: positionReview, attribution: attributionReview }[
    plan.split
  ];
  const reviewFile = blindTrial(index, trialId);
  assert.throws(() => blindTrial(index, trialId), /already exists/);
  if (method) {
    const run = method.loadOrdering(results);
    const rows = read(reviewFile),
      privateKey = read(join(review, "private.json"));
    const byToken = new Map(rows.map((row) => [row.token, row]));
    for (const [i, { arm, id }] of run.cells.entries()) {
      const row = byToken.get(privateKey.key[i]);
      if (plan.split === "positions") {
        row.judgment = {
          sequence: arm === "positions" ? "123" : "132",
          fact: true,
          omission: false,
          reversal: false,
        };
      } else {
        const q = questions.find((q) => q.id === id);
        row.judgment = {
          order: true,
          subjectCorrect: arm.startsWith("attribution"),
          attributes: q.constraints.expected.map((sign) => ({
            relation: ["less", "equal", "greater"][sign + 1],
            values: "correct",
          })),
        };
      }
    }

    save(join(review, "votes.json"), rows);
  } else {
    const rows = read(reviewFile),
      key = read(join(review, "key.json"));
    for (const row of rows) {
      row.vote = row.criteria.naturalness = key[row.id];
      row.criteria.meaning = "tie";
      row.review.coverage = "full";
      for (const [side, flags] of Object.entries(row.errors)) {
        for (const field of Object.keys(flags)) flags[field] = false;
        if (plan.split === "notices") Object.assign(flags, row.meaningChecks);
        if (plan.split === "reports") {
          for (const field of Object.keys(reportFields))
            flags[field] = "correct";
          flags.timeRole = row.meaningChecks.timeRole;
        }
        flags.status = side !== key[row.id];
      }
    }
    for (const name of ["first", "second", "consensus"])
      save(join(review, name + ".json"), rows);
  }
  return plan.maxCalls;
}

test("six separate decisions require all ten original trials and matched evidence", async (t) => {
  const index = await prepareSuite(),
    file = join(index, "suite.json"),
    manifest = read(file);
  const { trials } = manifest;
  const dirs = [index, ...Object.values(trials).map((t) => t.dir)];
  t.after(() =>
    dirs.forEach((d) => rmSync(d, { recursive: true, force: true })),
  );
  const score = () => scoreSuite(index);
  const empty = score();
  assert.equal(empty.complete, false);
  assert.equal(empty.candidates.length, 6);
  assert.ok(empty.candidates.every((c) => c.state === "pending"));
  assert.equal(Object.keys(trials).length, 10);
  let calls = 0;
  for (const [id, { dir }] of Object.entries(trials))
    calls += fixture(index, id, dir);
  assert.equal(calls, 1344);
  const full = score();
  assert.equal(full.complete, true);
  assert.ok(!JSON.stringify(full).includes("private-marker"));
  const [positions, ...others] = full.candidates;
  assert.equal(positions.state, "rejected");
  assert.equal(positions.trials[0].conditions.full.passed, true);
  assert.equal(positions.trials[0].conditions.standard.passed, false);
  assert.ok(others.every((c) => c.state === "eligible"));
  const requests = trials["requests-400"].dir;
  rmSync(join(requests, "review/consensus.json"));
  const changed = join(trials["reports-280"].dir, "results/candidate.json");
  const answers = read(changed);
  answers[Object.keys(answers)[0]] = "stale";
  save(changed, answers);
  const partial = score();
  assert.equal(partial.complete, false);
  const state = (split) =>
    partial.candidates.find((c) => c.split === split).state;
  assert.equal(state("requests"), "pending");
  assert.equal(state("reports"), "invalid");
  assert.equal(state("rewrites"), "eligible");
  const config = read(join(trials["reports-400"].dir, "plan.json")).arms[0]
    .config;
  const original = read(config);
  save(config, { ...original, budget: { maxTokens: 280 } });
  assert.throws(score, /Changed plan/);
  save(config, original);
  trials["requests-280"] = trials["requests-400"];
  save(file, manifest);
  assert.throws(score, /Mismatched trial condition/);
  delete trials["requests-280"];
  save(file, manifest);
  assert.throws(score, /Incomplete trial list/);
});
