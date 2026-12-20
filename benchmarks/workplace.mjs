import { reportFields, reportIssues } from "./report-review.mjs";
import {
  rewriteFields,
  preferenceResults,
  requestFields,
  requestIssues,
  requestResults,
} from "./request-review.mjs";
import { noticeFields, noticeIssues, noticeResults } from "./notice-review.mjs";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { rules } from "../dist/rules/registry.js";
import { splits } from "./datasets/registry.mjs";
import { preparePair } from "./rule-pair.mjs";
import { digest } from "./session.mjs";
import { readReview } from "./score.mjs";
import { cluster } from "./trends.mjs";
import { evaluate } from "./evaluate.mjs";

const candidates = {
  grammar: ["general", "화자·독자별 조사와 어미.", "주체에 맞는 조사·높임말."],
  report: [
    "report",
    "독자에 맞게 변경점과 검증 결과, 미결 사항 구분.",
    "변경점, 검증 결과, 미결 사항을 구분해서 쓰세요.",
  ],
  translationese: [
    "business",
    "직역·겹말 대신 익숙한 용어로.",
    "겹말·이중 피동은 줄여 쓰세요.",
  ],
};
const read = (dir, file) => JSON.parse(readFileSync(join(dir, file), "utf8"));
function dataset() {
  assert.ok(
    splits.workplace,
    "Set NK_WORKPLACE_FILE to an unpublished question file",
  );
  return splits.workplace.rows;
}
export async function prepareWorkplace(rule) {
  const rows = dataset();
  assert.ok(
    Object.hasOwn(candidates, rule),
    "Choose grammar, report or translationese",
  );
  const [style, original, phrase] = candidates[rule];
  assert.equal(rules[rule].split(original).length, 2);
  const dir = await preparePair({
    rule,
    candidate: rules[rule].replace(original, phrase),
    split: "workplace",
    limit: rows.length,
    document: {
      schemaVersion: 1,
      defaults: { style },
      budget: { maxTokens: 400 },
    },
  });
  writeFileSync(
    join(dir, "study.json"),
    JSON.stringify({ rule, style, dataset: digest(rows) }),
    { flag: "wx", mode: 0o600 },
  );
  return dir;
}

export async function prepareBusinessTrial(split, candidate, budget) {
  assert.ok(["requests", "notices"].includes(split));
  return prepareStageTrial(split, candidate, budget);
}

export async function prepareStageTrial(
  split,
  candidate,
  budget,
  rewriteStyle,
) {
  assert.ok(["requests", "notices", "reports", "rewrites"].includes(split));
  const questions = splits[split].rows;
  assert.ok([280, 400].includes(budget), "Choose 280 or 400");
  const rewrite = split === "rewrites";
  if (rewrite) {
    assert.ok(
      ["business", "report"].includes(rewriteStyle),
      "Choose business or report",
    );
    assert.equal(budget, 400);
  }
  const rule = rewrite
      ? "translationese"
      : split === "reports"
        ? "report"
        : "business",
    style = rewrite ? rewriteStyle : rule;
  const dir = await preparePair({
    rule,
    candidate,
    split,
    limit: questions.length,
    document: {
      schemaVersion: 1,
      defaults: { style },
      budget: { maxTokens: budget },
    },
  });
  writeFileSync(
    join(dir, "study.json"),
    JSON.stringify({
      rule,
      style,
      split,
      budget,
      dataset: digest(questions),
    }),
    { flag: "wx", mode: 0o600 },
  );
  return dir;
}

const fields = ["sender", "status", "quantity"];

const files = ["first.json", "second.json", "consensus.json"];
const axes = ["naturalness", "meaning"];
const value = { first: 1, second: -1, tie: 0 };

export function workplaceReport(trial, dir) {
  const study = read(trial, "study.json");
  const incident = study.split === "notices";
  const request = study.split === "requests";
  const rewrite = study.split === "rewrites";
  const report = study.split === "reports";
  const factIssues = incident ? noticeIssues : report ? reportIssues : null;
  const extras = {
    notices: noticeFields,
    requests: requestFields,
    reports: reportFields,
    rewrites: rewriteFields,
  }[study.split];
  const questions = extras ? splits[study.split].rows : dataset();
  const flags = z.strictObject({
    sender: z.boolean(),
    status: z.boolean(),
    quantity: z.boolean(),
    ...extras,
  });
  const errors = z.strictObject({ A: flags, B: flags });
  const records = [];
  assert.equal(study.dataset, digest(questions));
  const receipts = read(trial, "receipts.json");
  const { protocol, checksum, key, raters, axesVotes, rows } = readReview(
    dir,
    files,
  );
  assert.ok(
    checksum && axes.every((axis) => axesVotes[axis]),
    "Both review axes required",
  );
  const votes = files.map(
    (file) =>
      new Map(read(dir, file).map((r) => [r.id, errors.parse(r.errors)])),
  );
  for (const [i, arm] of ["candidate", "baseline"].entries()) {
    const m = protocol.metadata[i];
    assert.equal(m.dataset, study.dataset);
    if (extras) {
      assert.equal(m.plan.budget, study.budget);
      assert.equal(m.provider, "deepseek-official");
      assert.equal(m.model, "deepseek-flash");
      assert.equal(m.rounds ?? 1, 1);
    }
    assert.equal(m.variant, "natural");
    assert.equal(m.plan.planId, receipts[arm].planId);
    assert.ok(m.experiment && m.experiment === protocol.metadata[0].experiment);
    assert.equal(m.questions, digest(questions.map((q) => q.id).sort()));
  }
  const totals = () => ({ sender: 0, status: 0, quantity: 0, literal: 0 });
  const candidate = totals(),
    baseline = totals();
  const answers = new Map(rows.map((r) => [r.id, r]));
  let disagreements = 0;
  for (const [i, q] of questions.entries()) {
    const row = answers.get(q.id);
    assert.equal(row.prompt, q.prompt);
    assert.ok(
      raters.every((r) => r[i].review.coverage === "full"),
      "Full review required",
    );
    assert.ok(
      [0, 1].every((k) => protocol.assembly[k][q.id] === "matched"),
      "Missing assembly evidence",
    );
    const judgments = axes.map((axis) =>
      axesVotes[axis].map((r) => r[i].result),
    );
    const record = {
      id: q.id,
      source: q.source,
      group: q.group,
      ...(request || rewrite ? q.constraints : {}),
    };
    for (const side of ["A", "B"]) {
      const total = key[q.id] === side ? candidate : baseline;
      for (const field of fields) {
        const values = votes.map((v) => v.get(q.id)[side][field]);
        judgments.push(values);
        total[field] += Number(values[2]);
      }
      const missing = evaluate(q, row[side]).missing;
      total.literal += Number(missing.length > 0);
      if (extras) {
        for (const field of Object.keys(extras))
          judgments.push(votes.map((v) => v.get(q.id)[side][field]));
        const observed = votes[2].get(q.id)[side];
        record[key[q.id] === side ? "candidate" : "baseline"] = factIssues
          ? factIssues(q, observed, missing)
          : requestIssues(observed, missing);
      }
    }
    if (extras) records.push(record);
    if (judgments.some(([a, b]) => a !== b)) disagreements++;
    assert.ok(
      judgments.every(([a, b, c]) => a !== b || a === c),
      "Consensus changed an agreed judgment",
    );
  }
  const summarize = (axis) => {
    const { margin, margin95 } = cluster(
      axesVotes[axis][2],
      (r) => value[r.result],
    );
    return { margin, margin95 };
  };
  const naturalness = summarize("naturalness"),
    meaning = summarize("meaning");
  const facts = factIssues ? noticeResults(records) : undefined;
  const rewrites = rewrite
    ? preferenceResults(records, axesVotes.naturalness[2], {
        byActor: "actor",
        byState: "state",
      })
    : undefined;
  const requests = request
    ? requestResults(records, axesVotes.naturalness[2])
    : undefined;
  return {
    ...(facts ? { budget: study.budget, [study.split]: facts } : {}),
    ...(rewrite ? { budget: study.budget, rewrites } : {}),
    ...(request ? { budget: study.budget, requests } : {}),
    rule: study.rule,
    style: study.style,
    n: questions.length,
    disagreements,
    naturalness,
    meaning,
    candidate,
    baseline,
    eligible:
      (facts
        ? facts.passed && naturalness.margin >= 0
        : naturalness.margin95[0] > 0) &&
      (!rewrite || rewrites.passed) &&
      (!request || requests.passed) &&
      meaning.margin >= 0 &&
      Object.keys(candidate).every((k) => candidate[k] <= baseline[k]),
  };
}
if (import.meta.main) {
  const [mode, a, b] = process.argv.slice(2);
  if (mode === "score")
    console.log(JSON.stringify(workplaceReport(a, b), null, 2));
  else console.log(await prepareWorkplace(mode));
}
