// Offline only. No provider or generation code is invoked by this workflow.
import assert from "node:assert/strict";
import { randomInt, randomUUID } from "node:crypto";
import {
  closeSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { splits } from "./datasets/registry.mjs";
import { assemblyStatus, digest } from "./session.mjs";
import { verifyPair } from "./protocol.mjs";
import { precisionStudy } from "./precision.mjs";
import { evaluate } from "./evaluate.mjs";
import { attributionTemplate, judgeAttribution } from "./attribution.mjs";
import {
  shortReport,
  positionReport,
  attributionReport,
} from "./short-report.mjs";
import { orderingReport } from "./ordering-report.mjs";

const read = (path) => JSON.parse(readFileSync(path, "utf8"));

function reviewStudy(split) {
  const positions = split === "positions";
  const attribution = split === "attribution";
  const short = split === "orderingShort";
  const questions = splits[split].rows;
  const ids = questions.map((q) => q.id);
  const byId = new Map(questions.map((q) => [q.id, q]));
  const { plan, receipts, delivery } = precisionStudy(split);
  const arms = plan.arms.map((a) => a.id);
  function validateRun(meta, expected) {
    for (const arm of arms) {
      const m = meta[arm];
      assert.equal(m.provider, plan.provider);
      assert.equal(m.model, plan.model);
      assert.equal(m.variant, "natural");
      assert.equal(m.dataset, digest(questions));
      assert.equal(
        m.plan.planId,
        receipts[arm].planId,
        "Unexpected plan for " + arm,
      );
      assert.equal(m.experiment, expected, "Mixed experiment metadata");
      if (expected)
        assert.equal(
          m.questions,
          digest([...ids].sort()),
          "Unexpected question set",
        );
      verifyPair([meta[arms[0]], m], ids);
    }
  }

  function loadOrdering(dir) {
    const meta = {},
      cells = [];
    for (const arm of arms) {
      const f = join(dir, arm + ".json");
      const answers = read(f),
        assembly = read(f + ".assembly.json");
      meta[arm] = read(f + ".meta.json");
      for (const data of [answers, assembly])
        assert.deepEqual(
          Object.keys(data).sort(),
          [...ids].sort(),
          "Incomplete " + arm,
        );
      for (const id of ids) {
        const answer = answers[id];
        assert.ok(typeof answer === "string" && answer.trim());
        assert.equal(
          assemblyStatus(assembly[id], meta[arm], answer),
          "matched",
          "Unverified assembly " + arm + "/" + id,
        );
        cells.push({ arm, id, answer });
      }
    }
    assert.match(meta[arms[0]].experiment, /^[a-f0-9]{64}$/);
    validateRun(meta, meta[arms[0]].experiment);
    return { cells, run: digest({ meta, cells }) };
  }

  const judgment = z.strictObject({
    ...(positions
      ? {
          sequence: z.enum(["123", "132", "213", "231", "312", "321", "other"]),
        }
      : { order: z.boolean() }),
    fact: z.boolean(),
    omission: z.boolean(),
    ...(short || positions ? { reversal: z.boolean() } : {}),
  });
  const visible = (cell, token) => {
    const question = byId.get(cell.id);
    return {
      token,
      prompt: question.prompt,
      check: question.constraints.check,
      answer: cell.answer,
    };
  };

  function blindOrdering({ cells, run }) {
    const key = cells.map(() => randomUUID());
    const rows = cells.map((cell, i) => ({
      ...visible(cell, key[i]),
      judgment: attribution
        ? attributionTemplate()
        : {
            ...(positions ? { sequence: null } : { order: null }),
            fact: null,
            omission: null,
            ...(short || positions ? { reversal: null } : {}),
          },
    }));
    for (let i = rows.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [rows[i], rows[j]] = [rows[j], rows[i]];
    }
    return { rows, privateKey: { run, key, checksum: digest({ run, key }) } };
  }

  function scoreOrdering({ cells, run }, privateKey, rows) {
    const { key, checksum } = privateKey;
    assert.ok(
      privateKey.run === run && checksum === digest({ run, key }),
      "Review belongs to another run or key",
    );
    const reviews = new Map(rows.map((r) => [r.token, r]));
    assert.ok(
      rows.length === cells.length &&
        reviews.size === cells.length &&
        key.length === cells.length &&
        new Set(key).size === cells.length,
      "Incomplete or duplicate reviews",
    );
    const scores = cells.map((cell, i) => {
      const review = reviews.get(key[i]);
      assert.ok(review, "Unknown review ID");
      const { judgment: vote, ...rest } = review;
      assert.deepEqual(rest, visible(cell, key[i]), "Review content changed");
      if (attribution)
        return {
          ...cell,
          ...judgeAttribution(byId.get(cell.id), cell.answer, vote),
        };
      const verdict = judgment.parse(vote);
      if (positions) {
        assert.ok(
          !verdict.omission || verdict.sequence === "other",
          "Omitted attributes cannot form a permutation",
        );
        verdict.order = verdict.sequence === "123";
      }
      assert.ok(
        !verdict.omission || (!verdict.order && !verdict.fact),
        "An omitted attribute cannot satisfy both required comparisons",
      );
      assert.ok(
        !verdict.reversal || !verdict.fact,
        "Reversed facts cannot pass",
      );
      return { ...cell, ...verdict };
    });
    if (attribution) return attributionReport(scores, delivery);
    if (positions) return positionReport(scores, delivery);
    return short ? shortReport(scores, delivery) : orderingReport(scores, arms);
  }

  return {
    loadOrdering,
    blindOrdering,
    scoreOrdering,
    questions,
    arms,
    plan,
    receipts,
    validateRun,
    byId,
  };
}
const historical = reviewStudy("ordering");
export const { loadOrdering, blindOrdering, scoreOrdering } = historical;
export const shortReview = reviewStudy("orderingShort");
export const positionReview = reviewStudy("positions");
export const attributionReview = reviewStudy("attribution");

// The archived export has no host version, delivery sidecars or semantic omission votes.
// Validate the embedded prompts and receipts rather than claiming new assembly evidence.
export function importFlash200({ scope, receipts: archive, rows }) {
  const { questions, arms, plan, receipts, validateRun, byId } = historical;
  assert.deepEqual(scope.arms, arms);
  assert.equal(scope.n, questions.length);
  assert.equal(scope.limit, plan.maxCalls);
  assert.equal(scope.receipts, digest(archive));
  assert.deepEqual(archive, receipts, "Unexpected archived plans");
  const meta = Object.fromEntries(
    arms.map((arm) => [
      arm,
      {
        host: "unrecorded",
        provider: scope.provider,
        model: scope.model,
        variant: "natural",
        dataset: digest(questions),
        plan: archive[arm],
        prompt: archive[arm].contentHash,
      },
    ]),
  );
  validateRun(meta, undefined);
  const scores = rows.map((r) => {
    const q = byId.get(r.id);
    assert.ok(q && arms.includes(r.arm), "Unknown question or arm");
    for (const k of Object.keys(q))
      assert.deepEqual(r[k], q[k], "Question changed: " + r.id);
    assert.equal(r.hash, archive[r.arm].contentHash, "Mixed instruction plans");
    assert.equal(r.reason, "completed");
    assert.ok(typeof r.raw === "string" && r.raw.trim());
    assert.equal(
      r.body,
      q.jsonAnswer && evaluate(q, r.raw).valid
        ? JSON.parse(r.raw).answer
        : r.raw,
    );
    assert.equal(typeof r.order, "boolean");
    assert.equal(typeof r.fact, "boolean");
    return {
      arm: r.arm,
      id: r.id,
      answer: r.raw,
      order: r.order,
      fact: r.fact,
      omission: null,
    };
  });
  return orderingReport(scores, arms);
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const methods = new Map([
    ["--short", shortReview],
    ["--positions", positionReview],
    ["--attribution", attributionReview],
  ]);
  const method = methods.get(args[0]) ?? historical;
  if (method !== historical) args.shift();
  const { loadOrdering, blindOrdering, scoreOrdering } = method;
  const [mode, input, dir, file, ...extra] = args;
  if (!input || extra.length) throw Error("Expected mode and input");
  if (method === historical && mode === "import" && !dir)
    console.log(JSON.stringify(importFlash200(read(input)), null, 2));
  else if (mode === "prepare" && dir && !file) {
    const { rows, privateKey } = blindOrdering(loadOrdering(input));
    mkdirSync(dir, { mode: 0o700 });
    const created = [];
    try {
      for (const [name, data] of Object.entries({ private: privateKey, review: rows })) {
        const path = join(dir, name + ".json");
        const fd = openSync(path, "wx", 0o600);
        created.push(path);
        try {
          writeFileSync(fd, JSON.stringify(data, null, 2));
        } finally {
          closeSync(fd);
        }
      }
    } catch (error) {
      const failures = [error];
      for (const path of created) {
        try {
          unlinkSync(path);
        } catch (cleanup) {
          failures.push(cleanup);
        }
      }
      try {
        rmdirSync(dir);
      } catch (cleanup) {
        failures.push(cleanup);
      }
      if (failures.length > 1)
        throw new AggregateError(failures, "Could not roll back review files");
      throw error;
    }
  } else if (mode === "score" && dir && file) {
    const report = scoreOrdering(
      loadOrdering(input),
      read(join(dir, "private.json")),
      read(file),
    );
    console.log(JSON.stringify(report, null, 2));
  } else
    throw Error(
      "Expected import FILE, prepare RESULTS REVIEW_DIR or score RESULTS REVIEW_DIR VOTES",
    );
}
