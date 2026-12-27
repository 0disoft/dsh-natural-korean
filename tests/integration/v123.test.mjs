import { contrast } from "../../benchmarks/datasets/contrast.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
  existsSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { Context } from "@deepseek-ai/cordis";
import SystemPrompt from "@deepseek-ai/dsh-system-prompt";
import plugin from "../../dist/index.js";
import observer from "../../benchmarks/observer.mjs";
import { digest, resume, assemblyStatus } from "../../benchmarks/session.mjs";
import { experiments } from "../../benchmarks/ablation.mjs";
import { assess } from "../../benchmarks/effects.mjs";
import { full } from "../../benchmarks/datasets/full.mjs";
import { experiment } from "../../benchmarks/experiment.mjs";
import sample from "../../benchmarks/experiment.json" with { type: "json" };
const candidate = "grammar:compact",
  cases = experiments();
const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const write = (p, x) => writeFileSync(p, JSON.stringify(x));
function temp(t) {
  const dir = mkdtempSync(join(tmpdir(), "nk123-"));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  return dir;
}
test("DSH 조립 이벤트에서 실제 지침 해시만 관측", async (t) => {
  const ctx = new Context();
  const old = process.env.NK_OBSERVATIONS;
  process.env.NK_OBSERVATIONS = join(temp(t), "events");
  t.after(() => {
    if (old === undefined) delete process.env.NK_OBSERVATIONS;
    else process.env.NK_OBSERVATIONS = old;
  });
  await ctx.plugin(SystemPrompt, {});
  await ctx.plugin(observer, {});
  await ctx.plugin(plugin, { document: JSON.stringify(cases.all.config) });
  const agent = { session: { header: { id: "test" } } };
  await ctx.systemPrompt.assemble({ agent, scope: agent });
  assert.deepEqual(read(process.env.NK_OBSERVATIONS), {
    hash: cases.all.receipt.contentHash,
  });
  assert.equal(assemblyStatus(undefined, {}, "x"), "unknown");
  const plan = cases.all.receipt;
  assert.equal(
    assemblyStatus(
      { planId: plan.planId, answer: digest("x"), events: [{ hash: "other" }] },
      { plan, prompt: plan.contentHash },
      "x",
    ),
    "mismatch",
  );
});
function review(
  t,
  split,
  limit,
  { reverse = false, regress = false, unknown = false, trial = candidate } = {},
) {
  const root = temp(t),
    dir = join(root, "review");
  const dataset =
    split === "contrast" ? contrast : full.filter((r) => r.split === split);
  const paths = ["all", trial].map((name) => {
    const path = join(root, name.replaceAll(":", "-")),
      plan = cases[name].receipt;
    const session = resume(path, {
      provider: "test",
      host: "synthetic",
      model: sample.model,
      variant: "natural",
      dataset: digest(dataset),
      plan,
      prompt: plan.contentHash,
    });
    for (const row of dataset.slice(0, limit)) {
      const text = row.json
        ? JSON.stringify({ value: row.keep[0] })
        : row.keep.join(" ") || "합성";
      session.save(
        row.id,
        regress && name === trial && row.keep.length ? "누락" : text,
        unknown ? [] : [{ hash: plan.contentHash }],
      );
    }
    return path;
  });
  if (reverse) paths.reverse();
  execFileSync(process.execPath, ["benchmarks/blind.mjs", ...paths, dir]);
  const key = read(join(dir, "key.json")),
    rows = read(join(dir, "rows.json"));
  for (const r of rows) {
    r.vote = reverse ? key[r.id] : key[r.id] === "A" ? "B" : "A";
    Object.assign(r.criteria, {
      meaning: "tie",
      technical: "tie",
      tone: "tie",
      format: "tie",
      naturalness: r.vote,
    });
  }
  const files = ["one.json", "two.json"];
  for (const file of files) write(join(dir, file), rows);
  return { dir, files };
}
test("평가자별 역순 비교, 최종 집합 분리, 의미 회귀 및 키 변조", (t) => {
  const development = review(t, "development", 30, { reverse: true });
  const input = { candidate, development };
  const dev = assess(input);
  assert.equal(dev.status, "needs-holdout");
  assert.deepEqual(dev.development.overall.bootstrap95, [1, 1]);
  assert.throws(() => assess({ ...input, holdout: development }));
  assert.equal(
    assess({ ...input, holdout: review(t, "holdout", 30) }).status,
    "blocked",
  );
  assert.equal(
    assess({ ...input, holdout: review(t, "holdout", 330) }).status,
    "review",
  );
  const file = join(development.dir, "two.json"),
    rows = read(file);
  rows[0].criteria.meaning = rows[0].vote === "A" ? "B" : "A";
  write(file, rows);
  assert.deepEqual(assess(input).development.reasons, ["meaning"]);
  assert.throws(
    () =>
      assess({
        candidate,
        development: { ...development, files: ["one.json", "./one.json"] },
      }),
    /중복/,
  );
  rows[0].criteria.meaning = "tie";
  for (const row of rows) row.vote = row.vote === "A" ? "B" : "A";
  write(file, rows);
  const tied = assess(input).development;
  assert.equal(tied.overall.delta, 0);
  assert.deepEqual(tied.reasons, ["overall"]);
  const path = join(development.dir, "key.json"),
    key = read(path);
  key[rows[0].id] = "tie";
  write(path, key);
  assert.throws(() => assess(input), /키/);
});
test("근거 누락과 보존 회귀, 표본 부족 시 후보 보류", (t) => {
  for (const [limit, options, reason] of [
    [29, {}, "sample"],
    [40, { regress: true }, "regression"],
    [40, { regress: true, reverse: true }, "regression"],
    [30, { unknown: true }, "assembly"],
  ]) {
    const result = assess({
      candidate,
      development: review(t, "development", limit, options),
    });
    assert.equal(result.proposal, null);
    assert.ok(result.development.reasons.includes(reason));
  }
});
test("모의 호스트 사전 검사, 호출 한도와 중단 후 재개", (t) => {
  const root = temp(t),
    cli = join(root, "cli.mjs"),
    dir = join(root, "out");
  writeFileSync(
    cli,
    String.raw`import {readFileSync} from "node:fs";
 const args=process.argv;
 console.log(args.includes("--version")?"fake":args.includes("--dump-config")?JSON.parse(readFileSync(args[args.indexOf("--patch")+1],"utf8")).flatMap(layer=>layer.insert??[]).map(plugin=>plugin.name).join("\n"):args.includes("--dump-config-schema")?"한국어 문체 지침 사용":"응답");`,
  );
  const plan = { ...sample, limit: 1, maxCalls: 1 };
  assert.throws(() => experiment(cli, plan, dir, true), /한도/);
  assert.equal(existsSync(dir), false);
  plan.maxCalls = 2;
  experiment(cli, plan, dir, true);
  assert.equal(experiment(cli, plan, dir).remaining, 0);
  rmSync(join(dir, "compact.json"));
  assert.equal(experiment(cli, plan, dir).remaining, 1);
});

test("새 문구는 말투 검토와 반례 112건, 최종 330건을 모두 요구", (t) => {
  const trial = "grammar:nuance";
  const development = review(t, "development", 30, { trial });
  const input = { candidate: trial, development };
  assert.equal(assess(input).status, "needs-contrast");
  const partial = review(t, "contrast", 12, { trial });
  assert.ok(
    assess({
      ...input,
      counterexamples: partial,
    }).counterexamples.reasons.includes("incomplete-contrast"),
  );
  input.counterexamples = review(t, "contrast", 112, { trial });
  assert.equal(assess(input).status, "needs-holdout");
  input.holdout = review(t, "holdout", 330, { trial });
  assert.equal(assess(input).status, "review");
  const file = join(input.counterexamples.dir, "one.json"),
    rows = read(file);
  rows[0].criteria.tone = rows[0].vote === "A" ? "B" : "A";
  write(file, rows);
  assert.deepEqual(assess(input).counterexamples.reasons, ["tone"]);
});

test("The five-point paired threshold includes exactly six net wins in 120 votes", (t) => {
  const development = review(t, "development", 40);
  const { dir, files } = development;
  files.push("three.json");
  const rows = read(join(dir, files[0]));
  for (const [i, row] of rows.entries()) {
    if (i >= 6) row.vote = row.criteria.naturalness = "tie";
  }
  write(join(dir, files[0]), rows);
  for (const row of rows) row.vote = row.criteria.naturalness = "tie";
  for (const file of files.slice(1)) write(join(dir, file), rows);
  const result = assess({ candidate, development });
  assert.equal(result.development.overall.questions, 40);
  for (const metric of ["overall", "naturalness"]) {
    assert.equal(result.development[metric].delta, 0.05);
    assert.ok(result.development[metric].bootstrap95[0] > 0);
  }
  assert.equal(result.status, "needs-holdout");

  const first = read(join(dir, files[0]));
  first[5].vote = first[5].criteria.naturalness = "tie";
  write(join(dir, files[0]), first);
  const below = assess({ candidate, development });
  assert.equal(below.development.overall.delta, 5 / 120);
  assert.deepEqual(below.development.reasons, ["overall", "naturalness"]);
  assert.equal(below.status, "blocked");
});
