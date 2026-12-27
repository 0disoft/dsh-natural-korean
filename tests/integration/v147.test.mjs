import test from "node:test";
import assert from "node:assert/strict";
import {
  existsSync,
  linkSync,
  mkdtempSync,
  writeFileSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { acceptance } from "../../benchmarks/datasets/acceptance.mjs";
import { audit } from "../../benchmarks/datasets/audit.mjs";
import { evaluate } from "../../benchmarks/evaluate.mjs";
import { digest } from "../../benchmarks/session.mjs";
import { gate, lock, report } from "../../benchmarks/acceptance.mjs";
import { preparePair } from "../../benchmarks/rule-pair.mjs";
import { candidate } from "../../benchmarks/preservation.mjs";
import { candidates } from "../../benchmarks/technical.mjs";
import { verifyPair } from "../../benchmarks/protocol.mjs";

test("freeze 200 original sources with two JSON controls per group", () => {
  assert.equal(
    digest(acceptance),
    "22d6ea74e0e499bb442875eee75b123fbb2c570731200f725e23036d920d9482",
  );
  assert.deepEqual(
    acceptance.map((r) => r.source),
    audit.map((r) => r.source),
  );
  for (const group of Object.values(Object.groupBy(acceptance, (r) => r.group)))
    assert.equal(group.filter((r) => r.jsonAnswer).length, 2);
  const meta = {
    provider: "test",
    model: "test",
    host: "test",
    variant: "base",
    prompt: null,
    dataset: digest(acceptance),
  };
  assert.throws(
    () =>
      verifyPair(
        [meta, meta],
        acceptance.slice(1).map((r) => r.id),
      ),
    /Incomplete audit/,
  );
  const row = { jsonAnswer: true, keep: ["ABC"] };
  for (const answer of [
    "{}",
    '{"answer":42}',
    '{"answer":" "}',
    '{"answer":"ABC","other":1}',
    'text {"answer":"ABC"}',
  ])
    assert.equal(evaluate(row, answer).valid, false);
  assert.deepEqual(evaluate(row, '{"answer":"\\u0041BC"}').missing, []);
  assert.deepEqual(evaluate(row, '{"answer":"ABCD"}').missing, ["ABC"]);
});

test("a positive lower bound and all three controls are mandatory", () => {
  const baseline = { reversals: 1, protectedPassed: 58, jsonPassed: 18 };
  const check = (delta = {}, lower = 0.01) =>
    gate({
      margin95: [lower, 0.3],
      candidate: { ...baseline, ...delta },
      baseline,
    });
  assert.ok(check());
  assert.ok(!check({}, 0));
  for (const delta of [
    { reversals: 2 },
    { protectedPassed: 57 },
    { jsonPassed: 17 },
  ])
    assert.ok(!check(delta));
});

test("synthetic blind round rejects partial coverage, changed votes and unverified assembly", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "acceptance-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const trial = await preparePair({
    split: "acceptance",
    limit: 200,
    changes: {
      preservation: candidate,
      discourse: candidates.default.candidate,
    },
  });
  t.after(() => rmSync(trial, { recursive: true, force: true }));
  const read = (file) => JSON.parse(readFileSync(file, "utf8"));
  const save = (file, data) => writeFileSync(file, JSON.stringify(data));
  const receipts = read(join(trial, "receipts.json"));
  const fileNames = ["candidate", "baseline"].map((name) => {
    const file = join(dir, name);
    const plan = receipts[name];
    const answers = Object.fromEntries(
      acceptance.map((r) => [r.id, JSON.stringify({ answer: name })]),
    );
    save(file, answers);
    save(file + ".meta.json", {
      provider: "deepseek-official",
      model: "deepseek-flash",
      variant: "natural",
      host: "0.3.0-rc.4",
      experiment: "synthetic",
      questions: digest(Object.keys(answers).sort()),
      dataset: digest(acceptance),
      plan,
      prompt: plan.contentHash,
    });
    save(
      file + ".assembly.json",
      Object.fromEntries(
        Object.entries(answers).map(([id, text]) => [
          id,
          {
            answer: digest(text),
            planId: plan.planId,
            events: [{ hash: plan.contentHash }],
          },
        ]),
      ),
    );
    return file;
  });
  const folder = join(dir, "review");
  execFileSync(process.execPath, [
    "benchmarks/blind.mjs",
    ...fileNames,
    folder,
  ]);
  const path = (name) => join(folder, name + ".json");
  const rows = read(path("rows"));
  for (const row of rows) {
    row.vote = row.A.includes("candidate") ? "A" : "B";
    row.review.coverage = "full";
  }
  save(path("first"), rows);
  save(path("consensus"), rows);
  rows[0].vote = "tie";
  rows[0].review.coverage = "excerpt";
  save(path("second"), rows);
  assert.throws(() => lock(folder), /Incomplete blind/);
  rows[0].review.coverage = "full";
  save(path("second"), rows);
  const consensus = read(path("consensus"));
  save(
    path("consensus"),
    consensus.map((r, i) => (i === 1 ? { ...r, vote: "tie" } : r)),
  );
  assert.throws(() => lock(folder), /agreed judgment/);
  rmSync(path("consensus"));
  linkSync(path("first"), path("consensus"));
  assert.throws(() => lock(folder), /평가 파일 중복/);
  assert.equal(existsSync(path("locked")), false);
  rmSync(path("consensus"));
  const partial = structuredClone(consensus);
  partial[0].criteria.meaning = "A";
  save(path("consensus"), partial);
  assert.throws(() => lock(folder), /평가 누락 .*meaning/);
  assert.equal(existsSync(path("locked")), false);
  save(path("consensus"), consensus);
  assert.throws(
    () =>
      execFileSync(
        process.execPath,
        [
          "--import",
          "./tests/helpers/partial-write.mjs",
          "benchmarks/acceptance.mjs",
          "lock",
          folder,
        ],
        {
          env: { ...process.env, NK_TEST_PARTIAL_WRITE: path("locked") },
          stdio: "pipe",
        },
      ),
    /ENOSPC after partial write/,
  );
  assert.equal(existsSync(path("locked")), false);
  lock(folder);
  assert.throws(() => lock(folder), /EEXIST/);
  const result = report(folder);
  assert.equal(result.disagreements, 1);
  assert.deepEqual(result.margin95, [1, 1]);
  assert.equal(result.jsonTotal, 20);
  assert.equal(result.protectedTotal, 60);
  assert.equal(result.eligible, true);
  rows[1].vote = "tie";
  save(path("second"), rows);
  assert.throws(() => report(folder), /changed after lock/);
  rows[1].vote = read(path("first"))[1].vote;
  save(path("second"), rows);
  const { checksum, ...protocol } = read(path("protocol"));
  protocol.assembly[0][rows[0].id] = "unknown";
  save(path("protocol"), {
    ...protocol,
    checksum: digest({ key: read(path("key")), protocol }),
  });
  assert.throws(() => report(folder), /Unverified assembly/);
});
