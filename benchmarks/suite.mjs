// Offline coordination only. Live generation remains a separate per-plan operation.
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import {
  existsSync,
  readFileSync,
  writeFileSync,
  rmSync,
  mkdirSync,
  mkdtempSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { splits } from "./datasets/registry.mjs";
import { experiment, experimentId, schema } from "./experiment.mjs";
import { caps } from "./short-study.mjs";
import { preparePrecision } from "./precision.mjs";
import { positionReview, attributionReview } from "./ordering-review.mjs";
import { prepareNotices } from "./notices.mjs";
import { prepareRequests } from "./requests.mjs";
import { prepareReports } from "./reports.mjs";
import { prepareRewrites } from "./rewrites.mjs";
import { workplaceReport } from "./workplace.mjs";
import { assemblyStatus, digest } from "./session.mjs";

const ordering = { positions: positionReview, attribution: attributionReview };
const studies = [
  ...Object.keys(ordering).map((split) => ({
    id: split,
    split,
    prepare: () => preparePrecision(split),
  })),
  ...Object.entries({
    notices: prepareNotices,
    requests: prepareRequests,
    reports: prepareReports,
    rewrites: prepareRewrites,
  }).flatMap(([split, prepare]) =>
    (split === "rewrites" ? ["business", "report"] : [280, 400]).map(
      (condition) => ({
        id: split + "-" + condition,
        split,
        prepare: () => prepare(condition),
      }),
    ),
  ),
];
const read = (dir, name) =>
  JSON.parse(readFileSync(join(dir, name + ".json"), "utf8"));
function inspect(dir, split, id) {
  const plan = schema.parse(read(dir, "plan")),
    receipts = read(dir, "receipts");
  assert.equal(plan.split, split);
  const rows = splits[split].rows;
  assert.equal(plan.limit, rows.length);
  assert.equal(plan.emptyRetries, 0);
  assert.equal(plan.rounds, 1);
  assert.equal(plan.maxCalls, rows.length * plan.arms.length);
  const configs = plan.arms.map((arm) =>
    JSON.parse(readFileSync(arm.config, "utf8")),
  );
  const study = read(dir, ordering[split] ? "delivery" : "study");
  if (!ordering[split]) {
    const condition = split === "rewrites" ? study.style : study.budget;
    assert.equal(id, split + "-" + condition, "Mismatched trial condition");
  }
  return {
    plan,
    receipts,
    signature: digest({
      plan,
      receipts,
      configs,
      study,
      dataset: digest(rows),
    }),
  };
}
export async function prepareSuite() {
  const root = resolve(import.meta.dirname, "../.local");
  mkdirSync(root, { recursive: true });
  const index = mkdtempSync(join(root, "suite-"));
  const created = [index];
  const trials = {};
  try {
    for (const { id, split, prepare } of studies) {
      const dir = await prepare();
      created.push(dir);
      const { signature } = inspect(dir, split, id);
      trials[id] = { dir, signature };
    }
    writeFileSync(
      join(index, "suite.json"),
      JSON.stringify({ version: 1, trials }, null, 2),
      { flag: "wx", mode: 0o600 },
    );
    return index;
  } catch (error) {
    for (const dir of created) rmSync(dir, { recursive: true, force: true });
    throw error;
  }
}
function load(index) {
  const { version, trials } = read(index, "suite");
  assert.equal(version, 1);
  assert.deepEqual(
    Object.keys(trials).sort(),
    studies.map((s) => s.id).sort(),
    "Incomplete trial list",
  );
  return studies.map(({ id, split }) => {
    const { dir, signature } = trials[id];
    const data = inspect(dir, split, id);
    assert.equal(data.signature, signature, "Changed plan or dataset: " + id);
    return { id, split, dir, ...data };
  });
}
export function preflight(index, cli) {
  const trials = load(index).map(({ id, dir, plan, receipts }) => {
    const check = experiment(cli, plan, join(dir, "results"), false, () => {});
    assert.ok(check.withinBudget);
    for (const a of check.arms) {
      assert.equal(a.plannedCalls, 0);
      assert.equal(
        a.planId,
        receipts[a.id].planId,
        "Unexpected instruction plan: " + id + "/" + a.id,
      );
    }
    return {
      id,
      dir,
      arms: check.arms.length,
      calls: check.totalCalls,
      remaining: check.remaining,
    };
  });
  const sum = (key) => trials.reduce((n, t) => n + t[key], 0);
  return {
    trials,
    arms: sum("arms"),
    calls: sum("calls"),
    remaining: sum("remaining"),
  };
}

function verifyRun(results, plan, receipts) {
  const hosts = new Set();
  const sources = {};
  for (const { id } of plan.arms) {
    const meta = read(results, id + ".json.meta");
    assert.equal(meta.experiment, experimentId(plan));
    assert.equal(meta.plan.planId, receipts[id].planId);
    assert.equal(meta.rounds ?? 1, 1);
    assert.equal(meta.dataset, digest(splits[plan.split].rows));
    assert.equal(meta.provider, plan.provider);
    assert.equal(meta.model, plan.model);
    hosts.add(meta.host);
    if (!ordering[plan.split]) {
      const answers = read(results, id),
        assembly = read(results, id + ".json.assembly");
      assert.equal(Object.keys(answers).length, plan.limit);
      for (const q of splits[plan.split].rows) {
        assert.ok(typeof answers[q.id] === "string" && answers[q.id].trim());
        assert.equal(
          assemblyStatus(assembly[q.id], meta, answers[q.id]),
          "matched",
        );
      }
      sources[id] = { answers, meta };
    }
  }
  assert.equal(hosts.size, 1);

  return { host: [...hosts][0], sources };
}
export function blindTrial(index, id) {
  const trial = load(index).find((t) => t.id === id);
  assert.ok(trial, "Unknown trial");
  const { dir, split, plan, receipts } = trial;
  const results = join(dir, "results"),
    review = join(dir, "review");
  assert.ok(!existsSync(review), "Review already exists");
  verifyRun(results, plan, receipts);
  const ordered = ordering[split];
  const args = ordered
    ? ["ordering-review.mjs", "--" + split, "prepare", results, review]
    : [
        "blind.mjs",
        join(results, "candidate.json"),
        join(results, "baseline.json"),
        review,
      ];
  const [script, ...params] = args;
  execFileSync(
    process.execPath,
    [join(import.meta.dirname, script), ...params],
    { stdio: "pipe" },
  );
  return join(review, ordered ? "review.json" : "rows.json");
}

function scoreTrial({ dir, split, plan, receipts }) {
  const review = join(dir, "review"),
    results = join(dir, "results");
  const method = ordering[split];
  const files = method
    ? ["private", "votes"]
    : ["key", "protocol", "first", "second", "consensus"];
  const missing = files.filter(
    (name) => !existsSync(join(review, name + ".json")),
  );
  if (missing.length) return { state: "pending", missing };
  const { host, sources } = verifyRun(results, plan, receipts);

  if (method) {
    const scored = method.scoreOrdering(
      method.loadOrdering(results),
      read(review, "private"),
      read(review, "votes"),
    );
    const conditions = Object.fromEntries(
      Object.entries(scored.results).map(
        ([cap, { report, checks, passed }]) => {
          const control = "subject" + caps[cap],
            candidate = split + caps[cap];
          const { margin, margin95 } =
            report[candidate].paired[control].difference;
          return [
            cap,
            {
              budget: report[candidate].delivery.budget,
              margin,
              margin95,
              checks,
              passed,
            },
          ];
        },
      ),
    );
    return { state: "scored", host, eligible: scored.eligible, conditions };
  }
  // The standalone workplace scorer reads a frozen review. Bind it to the
  // selected run too, so a copied review cannot stand in for new answers.
  const scored = workplaceReport(dir, review);
  const key = read(review, "key"),
    rows = read(review, "first"),
    protocol = read(review, "protocol");
  for (const [i, arm] of ["candidate", "baseline"].entries()) {
    const {
      answers,
      meta: { options, ...meta },
    } = sources[arm];
    assert.equal(digest(meta), digest(protocol.metadata[i]));
    for (const row of rows) {
      const answer = answers[row.id];
      const candidateSide = key[row.id];
      const baselineSide = candidateSide === "A" ? "B" : "A";
      assert.ok(
        answer === row[arm === "candidate" ? candidateSide : baselineSide],
      );
    }
  }
  const { eligible, naturalness, meaning, disagreements, budget, style } =
    scored;
  const details = scored[split];
  return {
    state: "scored",
    host,
    eligible,
    budget,
    style,
    naturalness,
    meaning,
    disagreements,
    regressions: details.regressions.length,
    ...(details.margin95
      ? { facts: { margin: details.margin, margin95: details.margin95 } }
      : {}),
  };
}

export function scoreSuite(index) {
  const trials = load(index).map((trial) => {
    const { id, split } = trial;
    try {
      return { id, split, ...scoreTrial(trial) };
    } catch (error) {
      const reason =
        error.code === "ENOENT"
          ? "missing-evidence"
          : error instanceof SyntaxError
            ? "malformed-json"
            : "verification-failed";
      return { id, split, state: "invalid", reason };
    }
  });
  const candidates = Object.entries(Object.groupBy(trials, (t) => t.split)).map(
    ([split, items]) => {
      const complete = items.every((t) => t.state === "scored");
      const mixed = complete && new Set(items.map((t) => t.host)).size > 1;
      const state =
        mixed || items.some((t) => t.state === "invalid")
          ? "invalid"
          : !complete
            ? "pending"
            : items.every((t) => t.eligible)
              ? "eligible"
              : "rejected";
      return {
        split,
        state,
        ...(mixed ? { reason: "mixed-hosts" } : {}),
        trials: items,
      };
    },
  );
  return {
    complete: candidates.every((c) =>
      ["eligible", "rejected"].includes(c.state),
    ),
    candidates,
  };
}

if (import.meta.main) {
  const [command, index, argument, ...extra] = process.argv.slice(2);
  if (command === "prepare" && !index) console.log(await prepareSuite());
  else if (command === "check" && index && argument && !extra.length)
    console.log(JSON.stringify(preflight(index, argument), null, 2));
  else if (command === "blind" && index && argument && !extra.length)
    console.log(blindTrial(index, argument));
  else if (command === "score" && index && !argument) {
    const summary = scoreSuite(index);
    console.log(JSON.stringify(summary, null, 2));
    if (!summary.complete) process.exitCode = 1;
  } else
    throw Error(
      "Expected prepare, check INDEX DSH_BIN_JS, blind INDEX TRIAL_ID or score INDEX",
    );
}
