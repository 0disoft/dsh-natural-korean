import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { requestExample } from "../../client/request-examples.js";
import { examples } from "../../client/style-examples.js";
import { recommendations } from "../../client/preferences.js";
import { requests } from "../../benchmarks/datasets/requests.mjs";
import {
  selectDataset,
  currentRows,
} from "../../benchmarks/datasets/registry.mjs";
import { prepareRequests } from "../../benchmarks/requests.mjs";
import {
  requestTemplate,
  requestResults,
} from "../../benchmarks/request-review.mjs";
import { digest } from "../../benchmarks/session.mjs";
import { rules } from "../../dist/rules/registry.js";

test("request examples retain one action and deadline for every recipient, channel and preset", () => {
  const answers = new Set();
  for (const id of Object.keys(recommendations)) {
    assert.deepEqual(requestExample(id), {
      question: examples.colleague.question,
      answer: examples.colleague.answers[id],
    });
    for (const recipient of ["colleague", "partner"])
      for (const medium of ["chat", "email"]) {
        const { question, answer } = requestExample(id, recipient, medium);
        assert.ok(
          question.includes(recipient === "partner" ? "거래처 담당자" : "동료"),
        );
        assert.ok(question.includes(medium === "email" ? "이메일" : "메신저"));
        assert.equal(answer.startsWith("제목:"), medium === "email");
        assert.equal(
          answer.includes("담당자님"),
          recipient === "partner" && medium === "email",
        );
        for (const literal of ["오늘 오후 3시까지", "견적서", "수량", "단가"])
          assert.ok(answer.includes(literal));
        assert.equal(answer.split("오후 3시").length, 2);
        answers.add(answer);
      }
  }
  assert.equal(answers.size, 20);
});
test("each new request holds its facts fixed across a full audience and channel grid", () => {
  const ids = new Set(
    currentRows.filter((r) => r.split !== "requests").map((r) => r.prompt),
  );
  assert.throws(() => selectDataset("requests", 47));
  assert.equal(requests.length, 48);
  assert.equal(new Set(requests.map((r) => r.prompt)).size, 48);
  const clusters = Object.values(Object.groupBy(requests, (r) => r.source));
  assert.equal(clusters.length, 12);
  for (const rows of clusters) {
    assert.equal(
      new Set(rows.map((r) => r.prompt.split("존댓말로 써 줘. ")[1])).size,
      1,
    );
    assert.equal(
      new Set(rows.map((r) => r.constraints.reader + r.constraints.channel))
        .size,
      4,
    );
    for (const row of rows) {
      assert.ok(!ids.has(row.prompt));
      assert.ok(row.keep.every((t) => row.prompt.includes(t)));
      assert.deepEqual(row.keep, rows[0].keep);
    }
  }
  const records = requests.map((q) => ({
    ...q,
    ...q.constraints,
    candidate: [],
    baseline: [],
  }));
  const report = requestResults(
    records,
    requests.map((q) => ({
      id: q.id,
      result: q.group === "partner-chat" ? "second" : "first",
    })),
  );
  assert.equal(report.overall.margin, 0.5);
  assert.equal(report.groups["partner-chat"].margin, -1);
  assert.equal(report.passed, false);
});
test("both budgets preserve grammar and notice safeguards and blind scoring rejects new request errors", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "nk161-"));
  const dirs = [root];
  t.after(() =>
    dirs.forEach((d) => rmSync(d, { recursive: true, force: true })),
  );
  const read = (f) => JSON.parse(readFileSync(f, "utf8"));
  const write = (file, data) => writeFileSync(file, JSON.stringify(data));
  const run = (script, ...args) =>
    execFileSync(process.execPath, ["benchmarks/" + script + ".mjs", ...args], {
      encoding: "utf8",
      stdio: "pipe",
    });
  for (const budget of [280, 400]) {
    const dir = await prepareRequests(budget);
    dirs.push(dir);
    const plan = read(join(dir, "plan.json")),
      receipts = read(join(dir, "receipts.json"));
    assert.equal(plan.maxCalls, 96);
    assert.equal(plan.emptyRetries, 0);
    assert.equal(receipts.candidate.budget, budget);
    assert.deepEqual(receipts.baseline.decisions, receipts.candidate.decisions);
    for (const id of ["grammar", "preservation", "business"])
      assert.ok(
        receipts.candidate.decisions.some(
          (d) => d.id === id && d.reason === "selected",
        ),
      );
    const rule = (id) =>
      readFileSync(join(dir, "candidate", "rules", id + ".md"), "utf8").trim();
    for (const id of ["grammar", "preservation", "translationese"])
      assert.equal(rule(id), rules[id]);
    assert.notEqual(rule("business"), rules.business);
    assert.equal(
      rule("business").split(". ")[1],
      rules.business.split(". ")[1],
    );
  }
  const dir = dirs[1],
    receipts = read(join(dir, "receipts.json"));
  for (const arm of ["candidate", "baseline"]) {
    const f = join(root, arm + ".json"),
      p = receipts[arm];
    const answers = Object.fromEntries(
      requests.map((q) => [q.id, arm + " " + q.keep.join(" ")]),
    );
    write(f, answers);
    write(f + ".meta.json", {
      plan: p,
      provider: "deepseek-official",
      model: "deepseek-flash",
      host: "offline",
      variant: "natural",
      dataset: digest(requests),
      experiment: digest("test"),
      questions: digest(Object.keys(answers).sort()),
      prompt: p.contentHash,
    });
    write(
      f + ".assembly.json",
      Object.fromEntries(
        Object.entries(answers).map(([id, answer]) => [
          id,
          {
            answer: digest(answer),
            planId: p.planId,
            events: [{ hash: p.contentHash }],
          },
        ]),
      ),
    );
  }
  const review = join(root, "review");
  run(
    "blind",
    join(root, "candidate.json"),
    join(root, "baseline.json"),
    review,
  );
  const rows = read(join(review, "rows.json")),
    key = read(join(review, "key.json"));
  const save = (name) => write(join(review, name + ".json"), rows);
  const score = () => JSON.parse(run("requests", "score", dir, review));
  for (const row of rows) {
    row.vote = row.criteria.naturalness = key[row.id];
    row.criteria.meaning = "tie";
    row.review.coverage = "full";
    for (const flags of Object.values(row.errors)) {
      assert.deepEqual(flags, {
        sender: null,
        status: null,
        quantity: null,
        ...requestTemplate(),
      });
      for (const k of Object.keys(flags)) flags[k] = false;
    }
  }
  save("first");
  save("second");
  save("consensus");
  const report = score();
  assert.ok(report.eligible);
  assert.equal(report.requests.byReader.partner.n, 24);
  assert.equal(report.requests.byChannel.email.n, 24);
  const row = rows.find((r) => r.id === "request-style-1-partner-email");
  const side = row.errors[key[row.id]];
  for (const field of Object.keys(requestTemplate())) side[field] = true;
  save("consensus");
  assert.throws(score, /Consensus changed/);
  save("second");
  const regression = score();
  assert.equal(regression.disagreements, 1);
  assert.equal(regression.eligible, false);
  assert.equal(
    regression.requests.groups["partner-email"].candidate.repetition,
    1,
  );
  assert.deepEqual(regression.requests.regressions, [
    { id: row.id, added: Object.keys(requestTemplate()) },
  ]);
  side.honorific = null;
  save("consensus");
  assert.throws(score);
});
