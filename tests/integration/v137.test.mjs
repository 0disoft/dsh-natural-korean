import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
  existsSync,
} from "node:fs";
import { join } from "node:path";
import { audit } from "../../benchmarks/datasets/audit.mjs";
import { full, previousFull } from "../../benchmarks/datasets/full.mjs";
import { contrast } from "../../benchmarks/datasets/contrast.mjs";
import { experiments, presets } from "../../benchmarks/ablation.mjs";
import { experiment } from "../../benchmarks/experiment.mjs";
import { trends } from "../../benchmarks/trends.mjs";
import { verifyPair } from "../../benchmarks/protocol.mjs";
import { digest } from "../../benchmarks/session.mjs";
import { reviewFormat } from "../../benchmarks/format-review.mjs";
import { meaningChecks } from "../../benchmarks/evaluate.mjs";
import { previewContext, validateConfig, receipt } from "../../dist/index.js";
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const write = (file, value) => writeFileSync(file, JSON.stringify(value));
function temp(t) {
  const root = mkdtempSync(join(tmpdir(), "nk137-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}
test("six real preset plans include defaults and do not manufacture inactive removals", () => {
  const hashes = new Set();
  for (const preset of Object.keys(presets)) {
    const cases = experiments(undefined, undefined, preset);
    const { plan } = previewContext(
      validateConfig({ schemaVersion: 1, defaults: presets[preset] }),
    );
    assert.deepEqual(cases.all.receipt, receipt(plan));
    hashes.add(cases.all.receipt.contentHash);
    if (preset === "light") assert.deepEqual(Object.keys(cases), ["all"]);
    if (preset === "glossary") assert.equal(plan.glossaryUsage.included, 2);
  }
  assert.equal(hashes.size, 6);
});
test("the audit uses 200 independent sources, is never a partial review and keeps old hashes readable", () => {
  const combined = [...full, ...contrast, ...audit];
  assert.equal(audit.length, 200);
  assert.equal(Object.keys(Object.groupBy(audit, (r) => r.group)).length, 10);
  assert.ok(
    audit.every(
      (r) =>
        r.source === r.id &&
        r.split === "audit" &&
        r.keep.every((k) => r.prompt.includes(k)),
    ),
  );
  for (const field of ["prompt", "id"])
    assert.equal(
      new Set(combined.map((r) => r[field].normalize().replace(/\s/g, "")))
        .size,
      combined.length,
    );
  for (const rows of [audit, previousFull]) {
    const meta = {
      provider: "fake",
      model: "fake",
      host: "fake",
      variant: "base",
      prompt: null,
      dataset: digest(rows),
    };
    verifyPair(
      [meta, meta],
      rows.map((r) => r.id),
    );
    if (rows === audit)
      assert.throws(
        () => verifyPair([meta, meta], [rows[0].id]),
        /Incomplete audit/,
      );
  }
});
test("format checks survive rewording and semantic constraints stay manual", () => {
  const row = { ...audit[0], prompt: "다르게 표현한 요청" };
  assert.deepEqual(reviewFormat(row, "안녕하세요. 확인 부탁드립니다."), []);
  assert.deepEqual(reviewFormat(row, "한 문장입니다."), ["문장 1/2"]);
  assert.deepEqual(meaningChecks(row), {
    speakerRole: "requester",
    recipientRole: "issuer",
    allowInventedDeadline: false,
  });
  assert.deepEqual(
    reviewFormat(
      { constraints: { paragraphs: 2, endQuestion: true } },
      "가.\n\n나.",
    ),
    ["마지막 물음표 확인"],
  );
});
test("repeated dry runs cap blank retries, resume by round, and produce paired blind trends", (t) => {
  const root = temp(t),
    cli = join(root, "stub.mjs"),
    dir = join(root, "out"),
    counter = join(root, "calls");
  writeFileSync(
    cli,
    `import {readFileSync,appendFileSync,existsSync} from "node:fs";
 const a=process.argv,file=${JSON.stringify(counter)};
 if(a.includes("--version"))console.log("test");
 else if(a.includes("--dump-config"))console.log(readFileSync(a[a.indexOf("--patch")+1],"utf8"));
 else if(a.includes("--dump-config-schema"))console.log("한국어 문체 지침 사용");
 else {const n=existsSync(file)?readFileSync(file,"utf8").length:0;appendFileSync(file,"x");console.log(n===0?"":"answer "+n)}`,
  );
  const plan = {
    provider: "offline",
    model: "deepseek-flash",
    preset: "default",
    limit: 2,
    split: "development",
    rounds: 2,
    maxCalls: 15,
    emptyRetries: 1,
    arms: [
      { id: "candidate", variant: "natural", case: "grammar" },
      { id: "reference", variant: "base" },
    ],
  };
  assert.throws(() => experiment(cli, plan, dir, true), /한도/);
  assert.ok(!existsSync(counter));
  const summary = experiment(cli, { ...plan, maxCalls: 16 }, dir, true);
  assert.equal(summary.totalCalls, 8);
  assert.equal(summary.retryCeiling, 8);
  assert.equal(summary.maximumCalls, 16);
  assert.equal(readFileSync(counter, "utf8").length, 9);
  assert.equal(experiment(cli, plan, dir).remaining, 0);
  const reviews = [1, 2].map((round) => {
    const folder = join(dir, "round-" + round),
      review = join(folder, "review");
    execFileSync(process.execPath, [
      "benchmarks/blind.mjs",
      join(folder, "candidate.json"),
      join(folder, "reference.json"),
      review,
    ]);
    const key = read(join(review, "key.json")),
      rows = read(join(review, "rows.json"));
    for (const file of ["old", "new"]) {
      rows.forEach((r, i) => {
        const win = file === "old" ? i === 0 : i === 1;
        r.vote = win ? key[r.id] : key[r.id] === "A" ? "B" : "A";
      });
      write(join(review, file + ".json"), rows);
    }
    return { dir: review };
  });
  const list = (name) =>
    reviews.map((r) => ({ ...r, files: [name + ".json"] }));
  const current = list("new"),
    previous = list("old");
  const result = trends({ current, previous });
  assert.equal(result.rounds.length, 2);
  assert.equal(result.winsToLosses.length, 1);
  assert.deepEqual(result.newLosses, result.repeatedDeclines);
  assert.equal(result.repeatedImprovements.length, 1);
  assert.equal(result.sources.length, 2);
  assert.deepEqual(result.change.margin95, [-2, 2]);
  assert.throws(() => trends({ current: current.toReversed() }), /round/);
  assert.throws(() => trends({ current: current.slice(0, 1) }), /round/);
});

test("Single-round comparisons require the recorded question set in both arms", (t) => {
  const dir = temp(t);
  const files = ["base", "fluent"].map((variant) => join(dir, variant));
  const selected = contrast.slice(0, 2);
  const answers = (rows) =>
    Object.fromEntries(rows.map((r) => [r.id, r.prompt]));
  const meta = {
    provider: "mock",
    model: "mock",
    host: "mock",
    dataset: digest(contrast),
    experiment: digest("single"),
    questions: digest(selected.map((r) => r.id).sort()),
  };
  write(files[0] + ".meta.json", { ...meta, variant: "base", prompt: null });
  write(files[1] + ".meta.json", {
    ...meta,
    variant: "fluent",
    prompt: digest("fluent"),
  });
  const review = join(dir, "review");
  const run = (script, ...args) =>
    execFileSync(
      process.execPath,
      ["benchmarks/" + script + ".mjs", ...files, ...args],
      { stdio: "pipe" },
    );
  for (const rows of [selected.slice(0, 1), [selected[0], contrast[2]]]) {
    for (const file of files) write(file, answers(rows));
    assert.throws(() => run("regression"), /Incomplete or mismatched round/);
    assert.throws(() => run("blind", review), /Incomplete or mismatched round/);
    assert.equal(existsSync(review), false);
  }
  for (const file of files) write(file, answers([...selected].reverse()));
  run("regression");
  run("blind", review);
  assert.equal(read(join(review, "rows.json")).length, 2);
});
