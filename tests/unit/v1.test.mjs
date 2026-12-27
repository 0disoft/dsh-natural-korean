import test from "node:test";
import assert from "node:assert/strict";
import {
  validateConfig,
  migrateConfig,
  parseConfig,
  compilePlan,
  resolveProfile,
  renderPrompt,
  inspect,
} from "../../dist/index.js";
export const make = (raw = {}, h = {}) =>
  compilePlan(resolveProfile(parseConfig({ schemaVersion: 1, ...raw }), h));
test("v0.10과 v0.19의 제외 및 replace 유지, 재변환 동일", () => {
  for (const legacy of [
    { disabled: "grammar" },
    { rule_grammar: true, disabled: "grammar,unknown", children: "동일" },
  ]) {
    const doc = migrateConfig({
      ...legacy,
      scopes: JSON.stringify({
        projects: { "/p": { tone: "반말" }, "/p/app": { length: "간결하게" } },
      }),
    });
    assert.deepEqual(migrateConfig(doc), doc);
    assert.equal(doc.rules.grammar, "off");
    assert.equal(resolveProfile(doc, { cwd: "/p/app" }).settings.tone, "auto");
    assert.ok(!compilePlan(resolveProfile(doc)).active.includes("grammar"));
  }
});
test("필수 지침은 절단 없이 거부하고 검증된 문서는 불변", () => {
  const doc = {
    schemaVersion: 1,
    instructions: [{ id: "one", text: "가".repeat(200) + "쓰지 마세요" }],
  };
  assert.throws(() => validateConfig(doc), /budget/);
  assert.throws(() => renderPrompt(make(doc)));
  assert.match(
    renderPrompt(make({ ...doc, budget: { maxTokens: 1000 } })),
    /쓰지 마세요/,
  );
  assert.throws(() => parseConfig({ schemaVersion: 2 }));
  assert.throws(() =>
    parseConfig({ schemaVersion: 1, rules: { fake: "off" } }),
  );
  const d = validateConfig({ schemaVersion: 1 });
  assert.ok(Object.isFrozen(d.defaults));
  assert.equal(inspect(make()).delivery, "unknown");
});
test("필수 리뷰에 기술 규칙 자동 포함, 차단되면 충돌하며 출력하지 않는다", () => {
  const config = {
    defaults: { style: "review" },
    rules: { review: "require" },
  };
  const a = make(config);
  assert.ok(
    a.active.indexOf("technical") >= 0 &&
      a.active.indexOf("technical") < a.active.indexOf("review"),
  );
  const b = make({ ...config, rules: { review: "require", technical: "off" } });
  assert.deepEqual(b.errors, ["off:technical ← review"]);
  assert.ok(b.remedies.length);
  assert.equal(b.text, "");
  assert.throws(
    () =>
      validateConfig({
        schemaVersion: 1,
        rules: { formatting: "require" },
        defaults: { format: "minimal" },
      }),
    /conflict/,
  );
});
test("적용 불가 설정을 받으면 기존 버전 유지", async () => {
  const { runtime } = await import("../../dist/v1/runtime.js");
  const cfg = { document: JSON.stringify({ schemaVersion: 1, revision: 2 }) };
  const get = runtime(cfg);
  assert.equal(get().plan.revision, 2);
  cfg.document = JSON.stringify({
    schemaVersion: 1,
    revision: 3,
    budget: { maxTokens: 2 },
  });
  assert.match(get().error, /budget/);
  assert.equal(get().plan.revision, 2);
});
import { impact } from "../../dist/index.js";
test("경로별 상속과 규칙별 차단, 리비전 영향 확인", () => {
  const doc = parseConfig({
    schemaVersion: 1,
    projects: {
      "/p": { tone: "formal", rules: { grammar: "prefer" } },
      "/p/a": { rules: { grammar: "off" } },
      "/p/b": { inheritance: "replace", style: "review" },
    },
  });
  const plan = resolveProfile(doc, { cwd: "/p/a/src" });
  assert.equal(plan.settings.tone, "formal");
  assert.equal(plan.policy.grammar, "off");
  assert.deepEqual(plan.trace["rule:grammar"], ["project:/p", "project:/p/a"]);
  assert.deepEqual(
    impact(
      parseConfig({
        schemaVersion: 1,
        projects: { "/p/b": doc.projects["/p/b"] },
      }),
      doc,
    ).map((x) => x.scope),
    ["/p", "/p/a"],
  );
});
import { exportProfile } from "../../dist/index.js";
test("복합 프로필 충돌과 순환 검출, 공유 시 사용자 지침 제외", () => {
  const raw = {
    schemaVersion: 1,
    profiles: {
      a: { tone: "casual", rules: { grammar: "off" } },
      b: { style: "review", rules: { grammar: "require" } },
    },
    defaults: { use: ["a", "b"] },
  };
  assert.throws(() => validateConfig(raw), /충돌/);
  assert.throws(
    () => validateConfig({ schemaVersion: 1, profiles: { a: { use: ["a"] } } }),
    /순환/,
  );
  const profile = resolveProfile(
    parseConfig({
      ...raw,
      defaults: {
        use: ["a", "b"],
        rules: { grammar: "prefer" },
        instructions: [{ id: "p", text: "비공개" }],
      },
    }),
  );
  assert.equal(profile.settings.style, "review");
  assert.equal(profile.settings.tone, "casual");
  assert.ok(!JSON.stringify(exportProfile(profile)).includes("비공개"));
});
test("필수 규칙의 축약형, 사용자 지침 무손실 및 보수적 비용 계산", () => {
  const cfg = {
    adaptive: true,
    rules: { grammar: "require" },
    budget: { maxTokens: 120 },
  };
  const p = make(cfg);
  assert.equal(p.decisions.find((d) => d.id === "grammar").variant, "compact");
  assert.ok(renderPrompt(p).includes("조사"));
  assert.equal(make({ ...cfg, adaptive: false }).text, "");
  assert.ok(make({ ...cfg, costModel: "utf8" }).errors.length);
  assert.ok(
    make({ instructions: [{ id: "x", text: "constructor" }] }).used > 0,
  );
});
import { receipt, diffPlans, replay } from "../../dist/index.js";
test("지침 본문 없는 영수증과 재현 검증", () => {
  const d = {
    schemaVersion: 1,
    instructions: [{ id: "private-name", text: "private-text" }],
  };
  const a = make(d),
    r = receipt(a);
  assert.doesNotMatch(JSON.stringify(r), /private/);
  assert.equal(replay(d, {}, r).text, a.text);
  assert.throws(() => replay({ ...d, revision: 5 }, {}, r));
  assert.ok(diffPlans(a, make()).changedText);
});
test("A negative zero revision survives receipt serialization and replay", () => {
  const raw = JSON.parse('{"schemaVersion":1,"revision":-0}');
  const plan = make(raw);
  const saved = JSON.parse(JSON.stringify(receipt(plan)));
  assert.deepEqual(saved, receipt(make({ revision: 0 })));
  assert.deepEqual(replay(raw, {}, saved), plan);
  assert.throws(() => replay({ ...raw, revision: 1 }, {}, saved));
});
test("부모 위임은 같은 작업 경로·명시된 지침만 허용", async () => {
  const { runtime } = await import("../../dist/v1/runtime.js");
  const f = runtime({
    document: JSON.stringify({
      schemaVersion: 1,
      children: "delegate",
      profiles: { r: { style: "review" } },
      tasks: { reviewer: "r" },
      sessions: {
        s: {
          tone: "casual",
          instructions: [
            { id: "a", text: "개인" },
            { id: "b", text: "공유", delegate: true },
          ],
        },
      },
    }),
  });
  f({ cwd: "/p", id: "s" });
  const h = {
    cwd: "/p",
    parentSession: "s",
    origin: "subagent",
    id: "child",
    agentPreset: "reviewer",
  };
  const result = f(h);
  assert.ok(result.plan.active.includes("review"));
  assert.match(result.plan.text, /반말/);
  assert.match(result.plan.text, /공유/);
  assert.doesNotMatch(result.plan.text, /개인/);
  assert.doesNotMatch(f({ ...h, cwd: "/q" }).plan.text, /공유|반말/);
  assert.ok(f({ ...h, parentSession: undefined }).error);
});
test("실험 조합은 계획이 일치하는 개발 문항만 사용하고 작은 표본은 자동 추천하지 않는다", async () => {
  const { experiments } = await import("../../benchmarks/ablation.mjs");
  const { effects } = await import("../../benchmarks/effects.mjs");
  const cases = experiments();
  const results = Object.fromEntries(
    Object.entries(cases).map(([k, v]) => [
      k,
      { planId: v.receipt.planId, ratings: { "ko-2": 0.5 } },
    ]),
  );
  assert.deepEqual(effects({ results }).candidates, {});
  assert.ok(Object.keys(effects({ results }).pairs).length);
  results.all.planId = "bad";
  assert.throws(() => effects({ results }));
});
test("공유와 선택 무효화, 새 대화 설정 분리", async () => {
  const { runtime } = await import("../../dist/v1/runtime.js");
  const doc = { schemaVersion: 1, projects: { "/work": { tone: "formal" } } };
  const input = { document: JSON.stringify(doc) },
    run = runtime(input);
  const a = run({ id: "a" }).plan;
  assert.equal(a, run({ id: "b" }).plan);
  const b = run({ cwd: "/work" }).plan;
  input.document = JSON.stringify({
    ...doc,
    revision: 2,
    sessions: { a: { tone: "casual" } },
  });
  assert.match(run({ id: "a" }).plan.text, /반말/);
  assert.equal(run({ cwd: "/work" }).plan.decisions, b.decisions);
  assert.equal(run({ id: "b" }).plan.revision, 2);
  assert.equal(run({ id: "b" }).plan.text, a.text);
  assert.notEqual(runtime(input)().plan, run().plan);
});
import {
  archiveConfig,
  restoreConfig,
  compatibleConfig,
} from "../../dist/index.js";
test("설정 백업과 복구 시 리비전 증가, 변조 및 손실 변환 거부", () => {
  const d = validateConfig({
    schemaVersion: 1,
    revision: 3,
    defaults: { tone: "formal" },
  });
  const backup = archiveConfig(d);
  assert.deepEqual(restoreConfig(backup), d);
  assert.equal(restoreConfig(backup, d).revision, 4);
  assert.throws(() =>
    restoreConfig({ ...backup, document: { ...d, revision: 4 } }),
  );
  assert.deepEqual(compatibleConfig(d, 0), d);
  assert.throws(() => compatibleConfig({ ...d, adaptive: true }, 3));
  assert.throws(() => compatibleConfig({ ...d, children: "delegate" }, 5));
});
test("CLI 이전, 백업, 복원, 호환 내보내기는 원본을 변경하지 않는다", async () => {
  const { execFileSync } = await import("node:child_process");
  const { mkdtempSync, writeFileSync, readFileSync, rmSync } =
    await import("node:fs");
  const { join, resolve } = await import("node:path");
  const { tmpdir } = await import("node:os");
  const dir = mkdtempSync(join(tmpdir(), "nk-cli-"));
  const run = (...args) =>
    execFileSync(
      process.execPath,
      [resolve("dist/diagnostics/cli.js"), ...args],
      { cwd: dir, stdio: "pipe", encoding: "utf8" },
    );
  try {
    const old = JSON.stringify({ disabled: "grammar", tone: "반말" });
    writeFileSync(join(dir, "old"), old);
    run("migrate", "old", "--out", "new");
    assert.throws(() => run("migrate", "old", "--out", "old"));
    assert.equal(readFileSync(join(dir, "old"), "utf8"), old);
    run("archive", "new", "--out", "backup");
    assert.deepEqual(
      JSON.parse(run("restore", "backup")),
      JSON.parse(run("compat", "new", "--target", "1.0")),
    );
    run("receipt", "new", "--out", "receipt");
    assert.equal(
      JSON.parse(run("replay", "new", "--with", "receipt")).planId,
      JSON.parse(run("receipt", "new")).planId,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test("빈 구형 추가 지침이 새 개인 지침을 지우지 않는다", () => {
  const doc = migrateConfig({ extra: "", tone: "자동" });
  doc.instructions = [
    { id: "personal", text: "존댓말", priority: "required", delegate: false },
  ];
  assert.match(compilePlan(resolveProfile(doc)).text, /존댓말/);
});
test("구형 빈 하위 프로젝트는 상위 문체를 가리지 않는다", () => {
  const doc = migrateConfig({
    scopes: JSON.stringify({
      projects: {
        "/p": { tone: "반말" },
        "/p/empty": {},
        "/p/empty/app": { style: "개발" },
      },
    }),
  });
  const settings = (cwd) => resolveProfile(doc, { cwd }).settings;
  assert.equal(settings("/p/empty/src").tone, "casual");
  assert.equal(settings("/p/empty/app").tone, "auto");
  assert.equal(settings("/p/empty/app").style, "technical");
  assert.deepEqual(migrateConfig(doc), doc);
});
test("콜론으로 끝나는 POSIX 폴더의 상위 설정과 Windows 드라이브 루트를 구분한다", async () => {
  const { runtime } = await import("../../dist/v1/runtime.js");
  const doc = validateConfig({
    schemaVersion: 1,
    projects: {
      "/repo": { tone: "formal" },
      "/repo/data:": { length: "short" },
      "D:/": { tone: "polite" },
    },
  });
  const run = runtime({ document: JSON.stringify(doc) });
  const child = run({ cwd: "/repo/data:/sub" });
  assert.equal(child.error, "");
  assert.equal(child.plan.sources.tone, "project:/repo");
  assert.equal(child.plan.sources.length, "project:/repo/data:");
  assert.equal(run({ cwd: "d:\\sub" }).plan.sources.tone, "project:D:/");
});
