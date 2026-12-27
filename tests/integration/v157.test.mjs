import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { examples } from "../../client/style-examples.js";
import {
  recommendations,
  applyRecommendation,
} from "../../client/preferences.js";
import { dictionaries } from "../../client/dictionary.js";
import { previewContext, validateConfig } from "../../dist/index.js";
import { digest } from "../../benchmarks/session.mjs";
import { workplaceRows } from "../../benchmarks/datasets/workplace.mjs";

test("all five presets cover the same situations without adding prompt text", () => {
  for (const [scene, { question, answers }] of Object.entries(examples)) {
    for (const dict of Object.values(dictionaries))
      assert.ok(dict["scene_" + scene] && dict.sampleScene);
    assert.deepEqual(Object.keys(answers), Object.keys(recommendations));
    assert.equal(new Set(Object.values(answers)).size, 5);
    for (const [id, answer] of Object.entries(answers)) {
      const defaults = applyRecommendation({}, id);
      assert.deepEqual(defaults, recommendations[id].values);
      const { plan } = previewContext(
        validateConfig({ schemaVersion: 1, defaults }),
      );
      assert.ok(!plan.text.includes(question) && !plan.text.includes(answer));
      if (scene === "inspection")
        assert.match(
          answer,
          /12개.*(?:8개.*검수 완료|검수 완료.*8개).*(?:4개.*검수 요청|검수 요청.*4개)/,
        );
      if (scene === "colleague")
        for (const word of ["오늘", "오후 3시", "수량", "단가"])
          assert.ok(answer.includes(word));
      if (scene === "outage")
        assert.match(answer, /오전 9시.*일부.*로그인.*(아직|미정)/);
    }
  }
});
test("private comparisons isolate one rule and require two full reviews plus adjudication", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "nk157-"));
  const write = (file, data) => writeFileSync(file, JSON.stringify(data));
  const read = (file) => JSON.parse(readFileSync(file, "utf8"));
  const env = { ...process.env, NK_WORKPLACE_FILE: join(root, "data.json") };
  const raw = ["request", "decline", "outage", "inspection"].map(
    (group, i) => ({ group, prompt: "sample " + i, keep: [String(i)] }),
  );
  write(env.NK_WORKPLACE_FILE, raw);
  const questions = workplaceRows(env.NK_WORKPLACE_FILE, []);
  assert.throws(() => workplaceRows(env.NK_WORKPLACE_FILE, [raw[0]]));
  const run = (script, ...args) =>
    execFileSync(process.execPath, ["benchmarks/" + script + ".mjs", ...args], {
      env,
      encoding: "utf8",
      stdio: "pipe",
    }).trim();
  const dirs = [root];
  t.after(() =>
    dirs.forEach((d) => rmSync(d, { recursive: true, force: true })),
  );
  for (const rule of ["grammar", "report", "translationese"]) {
    const trial = run("workplace", rule);
    dirs.push(trial);
    const plan = read(join(trial, "plan.json"));
    assert.equal(plan.maxCalls, 8);
    assert.equal(plan.emptyRetries, 0);
    for (const name of [
      "grammar",
      "report",
      "translationese",
      "preservation",
    ]) {
      const file = (arm) =>
        readFileSync(join(trial, arm, "rules", name + ".md"), "utf8");
      assert.equal(file("baseline") !== file("candidate"), name === rule);
    }
  }
  const trial = dirs[1],
    receipts = read(join(trial, "receipts.json"));
  const review = join(root, "blind");
  for (const arm of ["candidate", "baseline"]) {
    const file = join(root, arm + ".json"),
      record = receipts[arm];
    const answers = Object.fromEntries(
      questions.map((q) => [q.id, arm + " " + q.keep[0]]),
    );
    write(file, answers);
    write(file + ".meta.json", {
      provider: "deepseek-official",
      model: "deepseek-flash",
      host: "offline",
      variant: "natural",
      dataset: digest(questions),
      experiment: digest("test"),
      questions: digest(Object.keys(answers).sort()),
      plan: record,
      prompt: record.contentHash,
    });
    write(
      file + ".assembly.json",
      Object.fromEntries(
        Object.entries(answers).map(([id, text]) => [
          id,
          {
            answer: digest(text),
            planId: record.planId,
            events: [{ hash: record.contentHash }],
          },
        ]),
      ),
    );
  }
  run(
    "blind",
    join(root, "candidate.json"),
    join(root, "baseline.json"),
    review,
  );
  const rows = read(join(review, "rows.json")),
    key = read(join(review, "key.json"));
  const score = () => JSON.parse(run("workplace", "score", trial, review));
  for (const row of rows) {
    row.vote = key[row.id];
    row.review.coverage = "full";
    row.criteria.naturalness = row.vote;
    row.criteria.meaning = "tie";
    for (const flags of Object.values(row.errors))
      for (const k in flags) flags[k] = false;
  }
  const save = (file) => write(join(review, file + ".json"), rows);
  save("first");
  save("consensus");
  assert.throws(score);
  save("second");
  assert.equal(score().eligible, true);
  rows[0].criteria.naturalness = "tie";
  save("consensus");
  assert.throws(score, /Consensus changed/);
  save("second");
  assert.equal(score().disagreements, 1);
  for (const field of ["sender", "quantity", "status"]) {
    const flags = rows[0].errors[rows[0].vote];
    flags[field] = true;
    save("second");
    save("consensus");
    assert.equal(score().eligible, false);
    flags[field] = false;
  }
  for (const row of rows) row.criteria.naturalness = "tie";
  save("second");
  save("consensus");
  assert.equal(score().eligible, false);
  rows[0].review.coverage = "excerpt";
  save("second");
  assert.throws(score, /Full review/);
});

test("Dry runs apply the selected dataset's size and completeness rules", (t) => {
  const root = mkdtempSync(join(tmpdir(), "nk-workplace-limit-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const file = join(root, "data.json");
  const host = join(root, "host.mjs");
  const groups = ["request", "decline", "outage", "inspection"];
  const rows = Array.from({ length: 1651 }, (_, i) => ({
    group: groups[i % groups.length],
    prompt: "안내문에 접수 번호 " + i + "를 포함해 주세요.",
    keep: [String(i)],
  }));
  writeFileSync(file, JSON.stringify(rows));
  writeFileSync(
    host,
    'if (!process.argv.includes("--version") && !process.argv.includes("--dump-config")) throw Error("Unexpected generation"); console.log("test");',
  );
  const preview = (split, count) =>
    JSON.parse(
      execFileSync(
        process.execPath,
        ["benchmarks/run.mjs", host, "base", String(count), join(root, "out.json")],
        {
          encoding: "utf8",
          stdio: "pipe",
          env: {
            ...process.env,
            NK_WORKPLACE_FILE: file,
            NK_VALIDATE_ONLY: "1",
            NK_SPLIT: split,
          },
        },
      ),
    );
  const status = preview("workplace", rows.length);
  assert.equal(status.remaining, rows.length);
  assert.equal(status.plannedCalls, 0);
  assert.throws(() => preview("workplace", rows.length - 1), /Incomplete workplace/);
  assert.throws(() => preview("", rows.length), /평가 집합과 요청 개수/);
});
