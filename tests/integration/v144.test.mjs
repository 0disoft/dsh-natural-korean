import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { technical } from "../../benchmarks/datasets/technical.mjs";
import {
  candidates,
  prepareTechnical,
  technicalReport,
} from "../../benchmarks/technical.mjs";
import { experiment } from "../../benchmarks/experiment.mjs";
import { verifyPair } from "../../benchmarks/protocol.mjs";
import { digest } from "../../benchmarks/session.mjs";
import { reviewFormat } from "../../benchmarks/format-review.mjs";
import { rules } from "../../dist/rules/registry.js";
const read = (f) => JSON.parse(readFileSync(f, "utf8"));
const write = (f, v) => writeFileSync(f, JSON.stringify(v));
async function prepare(t, preset) {
  const trial = await prepareTechnical(preset);
  t.after(() => rmSync(trial, { recursive: true, force: true }));
  return trial;
}
test("technical comparisons preserve the 40 prompts and pair both command intents", () => {
  const groups = Object.groupBy(technical, (r) => r.group);
  assert.equal(groups.explanation.length, 40);
  assert.equal(new Set(groups.explanation.map((r) => r.source)).size, 8);
  assert.equal(groups["command-only"].length, 10);
  assert.equal(groups["command-explained"].length, 10);
  for (const row of groups["command-only"]) {
    const other = groups["command-explained"].find(
      (x) => x.source === row.source,
    );
    const cmd = row.keep[0];
    assert.equal(other.keep[0], cmd);
    assert.deepEqual(reviewFormat(row, cmd), []);
    assert.ok(reviewFormat(row, cmd + "\n설명").length);
    assert.ok(reviewFormat(other, cmd).length);
    assert.deepEqual(reviewFormat(other, cmd + "\r\n설명"), []);
    for (const text of ["서문\n" + cmd + "\n설명", cmd + " --extra\n설명"])
      assert.ok(reviewFormat(other, text).length);
  }
  const meta = {
    dataset: digest(technical),
    variant: "base",
    provider: "test",
    model: "test",
    host: "test",
    prompt: null,
  };
  assert.throws(
    () =>
      verifyPair(
        [meta, meta],
        technical.slice(1).map((r) => r.id),
      ),
    /Incomplete technical/,
  );
});
test("each preset substitutes exactly one selected rule at the original cost", async (t) => {
  for (const [preset, { rule, candidate }] of Object.entries(candidates)) {
    const dir = await prepare(t, preset);
    const config = read(join(dir, "plan.json"));
    assert.equal(config.maxCalls, 120);
    assert.equal(config.emptyRetries, 0);
    assert.throws(
      () => experiment("", { ...config, limit: 59 }, dir),
      /Incomplete technical/,
    );
    const plans = await Promise.all(
      config.arms.map(async (a) => {
        const api = await import(pathToFileURL(a.entry));
        return api.previewContext(api.validateConfig(read(a.config))).plan;
      }),
    );
    const [before, after] = plans;
    assert.ok(before.active.includes(rule));
    assert.deepEqual(after.decisions, before.decisions);
    assert.equal(after.used, before.used);
    assert.equal(after.text, before.text.replace(rules[rule], candidate));
    assert.notEqual(after.text, before.text);
  }
});
test("technical decisions require matched assemblies, full positive votes and both command controls", async (t) => {
  const trial = await prepare(t, "default");
  const receipts = read(join(trial, "receipts.json"));
  const files = ["candidate", "baseline"].map((side) =>
    join(trial, side + ".json"),
  );
  const target = technical.find((r) => r.group === "command-only");
  function run(name, { bad = false, unknown = false, reverse = false } = {}) {
    for (const [i, path] of files.entries()) {
      const plan = i ? receipts.baseline : receipts.candidate;
      const answers = {},
        assembly = {};
      for (const r of technical) {
        let text = r.commandLine
          ? r.keep[0] + (r.constraints.commandOnly ? "" : "\n설명")
          : "설명 " + i;
        if (bad && !i && r.id === target.id) text += "\n설명";
        answers[r.id] = text;
        if (!unknown || i || r.id !== target.id)
          assembly[r.id] = {
            answer: digest(text),
            planId: plan.planId,
            events: [{ hash: plan.contentHash }],
          };
      }
      write(path, answers);
      write(path + ".assembly.json", assembly);
      write(path + ".meta.json", {
        provider: "deepseek-official",
        model: "deepseek-flash",
        host: "fixture",
        dataset: digest(technical),
        variant: "natural",
        plan,
        prompt: plan.contentHash,
      });
    }
    const dir = join(trial, name);
    execFileSync(process.execPath, [
      "benchmarks/blind.mjs",
      ...(reverse ? [...files].reverse() : files),
      dir,
    ]);
    const rows = read(join(dir, "rows.json")),
      key = read(join(dir, "key.json"));
    return (vote, coverage = "full") => {
      for (const r of rows) {
        r.vote = vote && r.id === technical[0].id ? key[r.id] : "tie";
        r.review.coverage = coverage;
      }
      write(join(dir, "reviewed.json"), rows);
      return technicalReport(trial, dir, "reviewed.json");
    };
  }
  const score = run("ok");
  assert.equal(score(true).eligible, true);
  assert.equal(score(true).explanations.net, 1 / 40);
  assert.equal(score(false).eligible, false);
  assert.equal(score(true, "excerpt").eligible, false);
  const fail = run("extra", { bad: true })(true);
  assert.equal(fail.eligible, false);
  assert.deepEqual(fail.controls["command-only"].candidateFailures, [
    target.id,
  ]);
  assert.equal(run("unknown", { unknown: true })(true).eligible, false);
  assert.throws(
    () => run("reverse", { reverse: true })(true),
    /candidate first/,
  );
});
