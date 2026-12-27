import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import {
  mkdirSync,
  mkdtempSync,
  renameSync,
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
import { identity, verifyPair } from "../../benchmarks/protocol.mjs";
import { assemblyStatus, digest, resume } from "../../benchmarks/session.mjs";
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
// The host prints resolved plugin names, not JSON-escaped patch paths.
const dumpPlugins = String.raw`console.log(JSON.parse(readFileSync(a[a.indexOf("--patch")+1],"utf8"))
  .flatMap(layer=>layer.insert??[]).map(plugin=>plugin.name).join("\n"))`;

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
 else if(a.includes("--dump-config"))${dumpPlugins};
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

test("Recover the final answer after a failed rename without another generation", (t) => {
  const root = temp(t),
    dir = join(root, "out"),
    cli = join(root, "stub.mjs");
  const counter = join(root, "count"),
    file = join(dir, "candidate.json");
  writeFileSync(
    cli,
    `
    import { readFileSync, appendFileSync, mkdirSync, existsSync } from "node:fs";
    const a = process.argv, counter = ${JSON.stringify(counter)};
    if (a.includes("--version")) console.log("test");
    else if (a.includes("--dump-config")) ${dumpPlugins};
    else if (a.includes("--dump-config-schema")) console.log("한국어 문체 지침 사용");
    else {
      if (existsSync(counter)) mkdirSync(${JSON.stringify(file)});
      appendFileSync(counter, "x");
      console.log("completed");
    }
  `,
  );
  const plan = {
    model: "deepseek-flash",
    provider: "offline",
    limit: 1,
    split: "development",
    maxCalls: 2,
    arms: [
      { id: "reference", variant: "base" },
      { id: "candidate", variant: "natural" },
    ],
  };
  const planFile = join(root, "plan.json");
  write(planFile, plan);
  assert.throws(
    () =>
      execFileSync(
        process.execPath,
        ["benchmarks/experiment.mjs", cli, planFile, dir, "--execute"],
        { stdio: "pipe" },
      ),
    (error) => {
      assert.equal(error.status, 1);
      assert.match(error.stderr.toString(), /rename/);
      return true;
    },
  );
  rmSync(file, { recursive: true });
  const pending = file + ".pending.json";
  assert.ok(existsSync(pending));
  const recovery = { ...plan, maxCalls: 0 };
  assert.equal(experiment(cli, recovery, dir).remaining, 0);
  assert.equal(existsSync(file), false);
  assert.ok(existsSync(pending));
  experiment(cli, recovery, dir, true);
  assert.equal(readFileSync(counter, "utf8"), "xx");
  const answers = read(file);
  assert.deepEqual(Object.values(answers), ["completed"]);
  assert.equal(
    read(file + ".assembly.json")[Object.keys(answers)[0]].answer,
    digest("completed"),
  );
  assert.equal(existsSync(pending), false);
});

test("A truncated assembly log does not cause another generation on resume", (t) => {
  const dir = temp(t);
  const file = join(dir, "answers.json"),
    cli = join(dir, "host.mjs"),
    calls = join(dir, "calls");
  writeFileSync(
    cli,
    `
    import {readFileSync,writeFileSync,appendFileSync} from "node:fs";
    const a = process.argv;
    if (a.includes("--version")) console.log("test");
    else if (a.includes("--dump-config")) ${dumpPlugins};
    else if (a.includes("--dump-config-schema")) console.log("한국어 문체 지침 사용");
    else {
      appendFileSync(${JSON.stringify(calls)},"x");
      writeFileSync(process.env.NK_OBSERVATIONS,'{"hash":"first"}\\n{"hash":');
      console.log("completed");
    }
  `,
  );
  const run = () =>
    execFileSync(
      process.execPath,
      ["benchmarks/run.mjs", cli, "natural", "1", file],
      {
        encoding: "utf8",
        stdio: "pipe",
        env: {
          ...process.env,
          NK_SPLIT: "contrast",
          NK_VALIDATE_ONLY: "0",
          NK_EXPERIMENT: "",
        },
      },
    );
  const id = contrast[0].id;
  assert.throws(run, (error) => {
    assert.ok(error.stderr.includes("without assembly evidence for " + id));
    assert.match(error.stderr, /SyntaxError/);
    return true;
  });
  assert.deepEqual(read(file), { [id]: "completed" });
  const record = read(file + ".assembly.json")[id];
  assert.deepEqual(record.events, []);
  assert.equal(JSON.parse(run()).remaining, 0);
  assert.equal(readFileSync(calls, "utf8"), "x");
});

test("A failed assembly checkpoint preserves prior results and recovers the pending evidence exactly once", (t) => {
  const file = join(temp(t), "answers.json");
  const sidecar = file + ".assembly.json";
  const pending = file + ".pending.json";
  const plan = receipt(
    previewContext(validateConfig({ schemaVersion: 1 })).plan,
  );
  const settings = { plan, prompt: plan.contentHash, model: "offline" };
  const session = resume(file, settings);
  session.save("ko-1", "first", [{ hash: plan.contentHash }]);
  const prior = read(sidecar);
  const events = [{ hash: plan.contentHash, model: settings.model }];

  // Block just the assembly rename, leaving the answer destination writable.
  renameSync(sidecar, sidecar + ".saved");
  mkdirSync(sidecar);
  assert.throws(() => session.save("ko-2", "second", events), {
    syscall: "rename",
  });
  rmSync(sidecar, { recursive: true });
  renameSync(sidecar + ".saved", sidecar);
  const journal = read(pending);
  assert.deepEqual(session.answers, { "ko-1": "first" });
  assert.throws(() => session.save("ko-3", "third"), /Resume the pending/);
  assert.deepEqual(read(pending), journal);

  write(pending, { ...journal, entry: { ...journal.entry, text: "changed" } });
  for (const preview of [true, false]) {
    assert.throws(
      () => resume(file, settings, preview),
      /Pending answer does not match/,
    );
  }
  assert.equal(read(pending).entry.text, "changed");
  write(pending, journal);
  const expected = { "ko-1": "first", "ko-2": "second" };
  const preview = resume(file, settings, true);
  assert.equal(preview.recoveryPending, true);
  assert.deepEqual(preview.answers, expected);
  assert.deepEqual(read(file), { "ko-1": "first" });
  assert.deepEqual(read(sidecar), prior);
  assert.deepEqual(read(pending), journal);

  assert.deepEqual(resume(file, settings).answers, expected);
  assert.equal(existsSync(pending), false);
  const records = read(sidecar);
  assert.deepEqual(records["ko-1"], prior["ko-1"]);
  assert.deepEqual(records["ko-2"].events, events);
  assert.equal(assemblyStatus(records["ko-2"], settings, "second"), "matched");
  assert.deepEqual(resume(file, settings).answers, expected);
  assert.deepEqual(read(file), expected);
  assert.deepEqual(read(sidecar), records);
});

test("Exact ties across uneven review rounds do not count as new losses", (t) => {
  const root = temp(t);
  const { id, prompt } = full[0];
  const key = { [id]: "A" };
  const row = { id, prompt, A: "first", B: "second" };
  function review(name, votes) {
    return votes.map((roundVotes, i) => {
      const dir = join(root, name + i);
      mkdirSync(dir);
      const meta = {
        provider: "offline",
        model: "offline",
        host: "offline",
        dataset: digest(full),
        questions: digest([id]),
        experiment: digest(name),
        round: i + 1,
        rounds: votes.length,
      };
      const protocol = {
        metadata: [
          { ...meta, variant: "base", prompt: null },
          { ...meta, variant: "fluent", prompt: digest("reference") },
        ],
        identities: { [id]: identity(row) },
      };
      write(join(dir, "key.json"), key);
      write(join(dir, "protocol.json"), {
        ...protocol,
        checksum: digest({ key, protocol }),
      });
      const files = roundVotes.map((vote, j) => {
        const file = j + ".json";
        write(join(dir, file), [{ ...row, vote }]);
        return file;
      });
      return { dir, files };
    });
  }
  const previous = review("old", [["A"]]);
  const current = review("new", [
    ["B"],
    ["A", "tie", "tie"],
    ["A", "A", "tie"],
  ]);
  const result = trends({ current, previous });
  assert.equal(result.items[0].meanMargin, 0);
  assert.equal(result.items[0].transition, "win->tie");
  assert.deepEqual(result.newLosses, []);
  assert.deepEqual(result.winsToLosses, []);

  const loss = trends({
    previous,
    current: review("loss", [["B"], ["A", "tie", "tie"], ["A", "tie", "tie"]]),
  });
  assert.equal(loss.items[0].meanMargin, -1 / 9);
  assert.deepEqual(loss.winsToLosses, [id]);
});

test("A direct rule exclusion cannot silently disappear behind NK_CONFIG", (t) => {
  const dir = temp(t);
  const config = join(dir, "config.json");
  const cli = join(dir, "host.mjs");
  const output = join(dir, "answers.json");
  const { all } = experiments();
  write(config, all.config);
  writeFileSync(
    cli,
    `import {readFileSync} from "node:fs";
    const a = process.argv;
    if (a.includes("--version")) console.log("test");
    else if (a.includes("--dump-config")) ${dumpPlugins};
    else if (a.includes("--dump-config-schema")) console.log("한국어 문체 지침 사용");
    else throw Error("Unexpected generation");`,
  );
  function preview(file, excluded) {
    return JSON.parse(
      execFileSync(
        process.execPath,
        [
          "benchmarks/run.mjs", cli, "natural", "1", output,
          "offline", "deepseek-flash", excluded,
        ],
        {
          stdio: "pipe",
          encoding: "utf8",
          env: {
            ...process.env,
            NK_CONFIG: file,
            NK_SPLIT: "development",
            NK_VALIDATE_ONLY: "1",
          },
        },
      ),
    );
  }
  assert.throws(() => preview(config, "grammar"), /NK_CONFIG or a rule ID/);
  assert.equal(preview(config, "").planId, all.receipt.planId);
  const expected = receipt(
    previewContext(
      validateConfig({
        schemaVersion: 1,
        defaults: { style: "technical", mode: "detailed" },
        rules: { grammar: "off" },
      }),
    ).plan,
  );
  assert.equal(preview("", "grammar").planId, expected.planId);
});
