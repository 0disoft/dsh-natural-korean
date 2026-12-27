import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  archiveConfig,
  checkArchive,
  diagnosticsOf,
  previewContext,
  previewImport,
  receipt,
  replay,
  restoreConfig,
  validateConfig,
} from "../../dist/index.js";
import { fingerprint } from "../../dist/v1/history.js";
import { dictionaries } from "../../client/dictionary.js";
import { describe } from "../../client/diagnostics.js";
const config = (patch = {}) => validateConfig({ schemaVersion: 1, ...patch });
function capture(input) {
  try {
    validateConfig(input);
  } catch (error) {
    return diagnosticsOf(error);
  }
  assert.fail("Expected invalid configuration");
}
function foreign(document) {
  const bundleId = "f".repeat(64);
  return {
    kind: "natural-korean/archive-v1",
    bundleId,
    document,
    checksum: fingerprint([bundleId, document]),
  };
}
test("Scope names matching token fields do not trigger budget diagnostics", () => {
  for (const name of ["childBudget", "maxTokens"]) {
    for (const group of ["tasks", "sessions", "profiles"]) {
      const issues = capture({ schemaVersion: 1, [group]: { [name]: 3 } });
      assert.deepEqual(issues, [
        { code: "invalidField", path: [group, name], params: {} },
      ]);
    }
  }
  for (const patch of [
    { childBudget: 0 },
    { budget: { maxTokens: 65537 } },
    { sessions: { childBudget: { budget: { maxTokens: 0 } } } },
  ]) {
    const [problem] = capture({ schemaVersion: 1, ...patch });
    assert.equal(problem.code, "rangeField");
    assert.deepEqual(problem.params, { min: 1, max: 65536 });
  }
});
test("Diagnostics survive language switches and retain original validation messages", () => {
  const doc = {
    schemaVersion: 1,
    projects: { "/docs": { budget: { maxTokens: 4 } } },
  };
  assert.throws(() => validateConfig(doc), /budget:preservation/);
  const issues = capture(doc);
  assert.deepEqual(
    issues.map((i) => i.ruleId),
    ["core", "preservation"],
  );
  assert.deepEqual(issues[1].path, ["project:/docs", "budget"]);
  assert.equal(issues[1].params.needed, 89);
  assert.equal(issues[1].params.cwd, "/docs");
  const missing = capture({ schemaVersion: 1, defaults: { use: ["team"] } });
  assert.equal(missing[0].code, "missingProfile");
  const all = [
    ...issues,
    ...missing,
    ...capture("{"),
    ...capture({ schemaVersion: 1, childBudget: 0 }),
    ...capture({
      schemaVersion: 1,
      defaults: { glossary: [{ term: "a" }, { term: "a" }] },
    }),
  ];
  const messages = new Set();
  for (const [language, dict] of Object.entries(dictionaries)) {
    const result = describe((id) => dict[id], all);
    assert.match(result, /team/);
    assert.match(result, /89/);
    assert.match(result, /65536/);
    assert.doesNotMatch(result, /undefined|\{\w+\}/);
    if (language !== "ko") assert.doesNotMatch(result, /[가-힣]/);
    messages.add(result);
  }
  assert.equal(messages.size, 6);
});
test("Delegation keeps the legacy notice and identifies the blocked rule and source", () => {
  const doc = config({
    children: "delegate",
    sessions: {
      parent: { rules: { grammar: "require" } },
      child: { rules: { grammar: "off" } },
    },
  });
  const header = { id: "child", cwd: "/app", origin: "subagent" };
  const plan = previewContext(doc, header, { id: "parent", cwd: "/app" });
  assert.match(plan.notice, /위임 필수 규칙 grammar/);
  assert.equal(plan.diagnostics[0].code, "parentRule");
  assert.equal(plan.diagnostics[0].ruleId, "grammar");
  assert.equal(previewContext(doc, header).diagnostics[0].code, "unavailable");
  const limited = previewContext(
    config({ children: "delegate", childBudget: 1 }),
    header,
    { id: "parent", cwd: "/app" },
  );
  assert.equal(limited.diagnostics[0].code, "parentFallback");
  assert.equal(limited.diagnostics[1].code, "budgetRule");
  assert.deepEqual(limited.plan.errors, []);
});
test("Import reviews losses without weakening restore or replay", () => {
  const current = config({
    revision: 9,
    projects: { "/old": { tone: "casual" } },
  });
  const old = foreign({
    schemaVersion: 1,
    revision: 2,
    defaults: { tone: "formal", rules: { retired: "off", grammar: "prefer" } },
    profiles: { team: { rules: { former: "require" } } },
    projects: { "/new": { use: ["team"] } },
    instructions: [{ id: "memo", text: "private contents" }],
    experiment: { model: "old", dataset: "0".repeat(64), variants: {} },
    unmapped: ["obsolete"],
  });
  const snapshot = structuredClone(old);
  const { report, document } = previewImport(old, current);
  assert.equal(report.bundleChanged, true);
  assert.deepEqual(report.excluded, [
    "experiment",
    "defaults.rules.retired",
    "profiles.team.rules.former",
  ]);
  assert.deepEqual(report.removed, ["projects./old"]);
  assert.deepEqual(report.unmapped, ["obsolete"]);
  assert.equal(report.before.settings.tone, "auto");
  assert.equal(report.after.settings.tone, "formal");
  assert.ok(report.affected > 0);
  assert.doesNotMatch(JSON.stringify(report), /private contents/);
  assert.equal(document.revision, 10);
  assert.equal(document.defaults.rules.grammar, "prefer");
  assert.equal(document.instructions[0].text, "private contents");
  assert.deepEqual(old, snapshot);
  assert.equal(checkArchive(old, current).compatible, false);
  assert.throws(() => restoreConfig(old, current), /규칙 묶음/);
  const original = receipt(previewContext(current).plan);
  assert.throws(() => replay(document, {}, original), /일치하지/);
  assert.deepEqual(receipt(replay(current, {}, original)), original);
});
test("Reject corrupt or incompatible imports and retain matching bundle experiments", () => {
  const current = config();
  const saved = archiveConfig(
    config({
      revision: 4,
      experiment: {
        model: "flash",
        dataset: "a".repeat(64),
        variants: { grammar: "nuance" },
      },
    }),
  );
  assert.deepEqual(
    previewImport(saved, current).document,
    restoreConfig(saved, current),
  );
  assert.throws(
    () => previewImport({ ...saved, checksum: "0".repeat(64) }, current),
    /손상/,
  );
  for (const patch of [
    { schemaVersion: 2 },
    { budget: { maxTokens: 1 } },
    { other: true },
    { defaults: { use: ["absent"] } },
    { revision: Number.MAX_SAFE_INTEGER },
  ]) {
    assert.throws(() =>
      previewImport(foreign({ schemaVersion: 1, ...patch }), current),
    );
  }
});
test("CLI preview only reports changes and import writes a separate document", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "nk139-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const backup = join(dir, "archive.json"),
    current = join(dir, "current.json"),
    out = join(dir, "out.json");
  writeFileSync(
    backup,
    JSON.stringify(foreign({ schemaVersion: 1, revision: 10 })),
  );
  writeFileSync(current, JSON.stringify(config()));
  const run = (cmd, ...args) =>
    execFileSync(
      process.execPath,
      ["dist/diagnostics/cli.js", cmd, backup, "--with", current, ...args],
      { encoding: "utf8", stdio: "pipe" },
    );
  const summary = JSON.parse(run("import-preview"));
  assert.equal(summary.revision, 11);
  assert.equal(summary.document, undefined);
  run("import-settings", "--out", out);
  assert.equal(JSON.parse(readFileSync(out)).revision, 11);
  assert.throws(() => run("import-settings", "--out", current), /EEXIST/);
  assert.equal(JSON.parse(readFileSync(current)).revision, 0);
});
