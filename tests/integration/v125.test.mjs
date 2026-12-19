import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import * as api from "../../dist/index.js";
import { runtime } from "../../dist/v1/runtime.js";
const header = {
  id: "child",
  cwd: "/app",
  agentPreset: "worker",
  origin: "subagent",
  parentSession: "main",
};
const parent = { id: "main", cwd: "/app/.", agentPreset: "lead" };
const glossary = [
  { term: "Repository", translation: "저장소" },
  { term: "Codex" },
];
const config = (patch = {}) =>
  api.validateConfig({
    schemaVersion: 1,
    children: "delegate",
    childBudget: 450,
    profiles: { work: { style: "technical" }, lead: { tone: "formal" } },
    tasks: { worker: "work", lead: "lead" },
    projects: { "/app": { glossary, budget: { maxTokens: 500 } } },
    sessions: {
      main: {
        instructions: [
          { id: "public", text: "부모 문구", delegate: true },
          { id: "private", text: "비밀" },
        ],
      },
      child: { length: "short" },
    },
    ...patch,
  });
test("부모·프로젝트·작업·세션과 예산을 런타임과 미리보기에서 같은 순서로 해석", () => {
  const doc = config(),
    run = runtime({ document: JSON.stringify(doc) });
  run(parent);
  const { profile, plan, notice } = api.previewContext(doc, header, parent);
  assert.equal(notice, "");
  assert.deepEqual(plan, run(header).plan);
  assert.equal(profile.settings.tone, "formal");
  assert.equal(profile.settings.style, "technical");
  assert.equal(profile.settings.length, "short");
  assert.equal(plan.budget, 450);
  assert.match(plan.text, /부모 문구/);
  assert.doesNotMatch(plan.text, /비밀/);
  assert.deepEqual(api.replay(doc, header, api.receipt(plan), parent), plan);
  assert.throws(() => api.replay(doc, header, api.receipt(plan)));
  for (const p of [
    undefined,
    { ...parent, cwd: "/else" },
    { ...parent, id: "wrong" },
  ]) {
    const result = api.previewContext(doc, header, p);
    assert.match(result.notice, /부모/);
    assert.doesNotMatch(result.plan.text, /부모 문구/);
  }
  const tight = config({ childBudget: 1 });
  const fallback = api.previewContext(tight, header, parent);
  assert.match(fallback.notice, /예산/);
  assert.equal(fallback.profile.settings.tone, "auto");
  assert.equal(fallback.plan.budget, 500);
});
test("용어집의 영역·상속 해제·비용·공유와 개인정보 보호", () => {
  const doc = config(),
    { profile, plan } = api.previewContext(doc, header, parent);
  const entry = plan.decisions.find((d) => d.id === "glossary");
  assert.equal(entry.reason, "selected");
  assert.ok(entry.cost > 0 && plan.used <= plan.budget);
  assert.match(plan.text, /코드·명령·인용/);
  assert.match(plan.text, /\[\["Repository","저장소"\],"Codex"\]/);
  assert.doesNotMatch(
    JSON.stringify([
      api.receipt(plan),
      api.sharePreview(profile),
      api.exportProfile(profile),
    ]),
    /Repository|저장소|Codex/,
  );
  const shared = api.sharePreview(profile, true).profile;
  assert.deepEqual(shared.glossary, glossary);
  assert.equal(shared.instructions, undefined);
  assert.equal(
    api.previewContext(doc, { cwd: "/other" }).profile.glossary,
    undefined,
  );
  assert.equal(
    api.previewContext(
      config({ sessions: { child: { glossary: [] } } }),
      header,
    ).profile.glossary,
    undefined,
  );
  const limited = config({
    projects: { "/app": { glossary, budget: { maxTokens: 160 } } },
  });
  const skipped = api.previewContext(limited, { cwd: "/app" }).plan;
  assert.equal(
    skipped.decisions.find((d) => d.id === "glossary").reason,
    "budget",
  );
  assert.doesNotMatch(skipped.text, /Repository/);
  assert.throws(() => api.compatibleConfig(doc, 24), /glossary/);
  assert.deepEqual(api.restoreConfig(api.archiveConfig(doc)), doc);
  for (const rows of [
    [{ term: " " }],
    [{ term: "a\nb" }],
    [{ term: "x" }, { term: " x " }],
    [{ term: "x", translation: "" }],
  ])
    assert.throws(() => config({ defaults: { glossary: rows } }));
  const next = config({
    projects: {
      "/app": {
        glossary: [
          { term: "Repository", translation: "보관소" },
          { term: "Codex" },
        ],
        budget: { maxTokens: 500 },
      },
    },
  });
  const diff = api.diffPlans(
    plan,
    api.previewContext(next, header, parent).plan,
  );
  assert.ok(
    diff.changes.some(
      (c) => c.id === "glossary" && c.kinds.includes("content"),
    ),
  );
  assert.doesNotMatch(JSON.stringify(diff), /Repository|저장소|보관소/);
  assert.ok(
    api.impactDetails(doc, next).some((r) => r.fields.includes("glossary")),
  );
});
test("진단 요청별 계획 재사용, 동시 진단 격리 및 부모 등록 방지", async () => {
  let reads = 0,
    section,
    handler;
  const ctx = {
    effect: (fn) => fn(),
    inject: (_, fn) => fn(ctx),
    get: () => ({
      register: (def) => {
        handler = def.handler;
      },
    }),
    systemPrompt: {
      section: (s) => {
        section = s;
      },
      getSectionOrder: () => 0,
      async assemble({ agent }) {
        const text = section.text({ agent });
        await Promise.resolve();
        assert.equal(section.text({ agent }), text);
        return { sections: [{ name: section.name, text }] };
      },
    },
  };
  const doc = config(),
    raw = JSON.stringify(doc);
  api.apply(ctx, {
    document: {
      get() {
        reads++;
        return raw;
      },
    },
  });
  const agent = (h) => ({ session: { header: h } });
  const [a, b] = await Promise.all([
    handler({ agent: agent(parent) }),
    handler({ agent: agent(header) }),
  ]);
  assert.equal(reads, 2);
  assert.match(a.text, /조립 확인/);
  assert.match(b.text, /부모 설정을 확인할 수 없어/);
  assert.doesNotMatch(section.text({ agent: agent(header) }), /부모 문구/);
  section.text({ agent: agent(parent) });
  assert.match(section.text({ agent: agent(header) }), /부모 문구/);
  const report = await handler({ agent: agent(header), rawInput: "cost" });
  assert.doesNotMatch(report.text, /Repository|저장소|부모 문구/);
  assert.match(report.text, /glossary/);
});
test("CLI 부모 파일, 재현, 공유 동의와 미제공 경고", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "nk125-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const write = (name, data) => {
    const path = join(dir, name);
    writeFileSync(path, JSON.stringify(data));
    return path;
  };
  const doc = config(),
    file = write("config", doc),
    p = write("parent", parent);
  const cli = (cmd, ...args) =>
    JSON.parse(
      execFileSync(
        process.execPath,
        [
          "dist/diagnostics/cli.js",
          cmd,
          file,
          "--session",
          "child",
          "--origin",
          "subagent",
          "--task",
          "worker",
          "--cwd",
          "/app",
          ...args,
        ],
        { encoding: "utf8", stdio: "pipe" },
      ),
    );
  assert.match(cli("preview").notice, /부모/);
  const flags = ["--parent", p];
  const r = cli("receipt", ...flags);
  assert.equal(
    r.planId,
    api.receipt(api.previewContext(doc, header, parent).plan).planId,
  );
  assert.deepEqual(cli("replay", ...flags, "--with", write("receipt", r)), r);
  assert.equal(cli("export-profile", ...flags).glossary, undefined);
  assert.deepEqual(
    cli("share-preview", ...flags, "--include-glossary", "yes").profile
      .glossary,
    glossary,
  );
});

test("하위 세션이 지운 전역 지침은 부모 위임으로 되살리지 않는다", () => {
  const doc = config({
    instructions: [{ id: "shared", text: "지워진 문구", delegate: true }],
    sessions: {
      child: { instructions: [] },
      own: { instructions: [{ id: "shared", text: "직접 지정" }] },
    },
  });
  const run = runtime({ document: JSON.stringify(doc) });
  run(parent);
  const { plan } = run(header);
  assert.deepEqual(plan, api.previewContext(doc, header, parent).plan);
  assert.doesNotMatch(plan.text, /지워진 문구/);
  assert.equal(plan.sources["instruction:shared"], undefined);
  assert.deepEqual(plan.trace["instruction:shared"], [
    "global",
    "clear:session:child",
  ]);
  assert.match(run({ ...header, id: "own" }).plan.text, /직접 지정/);
  assert.match(run({ ...header, id: "other" }).plan.text, /지워진 문구/);
});
test("위임 후 모드의 기본 예산과 명시한 자식 한도를 구분한다", () => {
  const text = "x".repeat(220);
  const detailed = {
    mode: "detailed",
    instructions: [{ id: "x", text, delegate: true }],
  };
  const doc = api.validateConfig({
    schemaVersion: 1,
    children: "delegate",
    sessions: { main: detailed, brief: { mode: "light" } },
  });
  const run = runtime({ document: JSON.stringify(doc) });
  run(parent);
  const { plan, error } = run(header);
  assert.equal(error, "");
  assert.equal(plan.budget, 500);
  assert.ok(plan.text.includes(text));
  assert.deepEqual(plan, api.previewContext(doc, header, parent).plan);
  run({ ...parent, id: "brief" });
  assert.equal(run({ ...header, parentSession: "brief" }).plan.budget, 120);

  const capped = api.previewContext(
    { ...doc, childBudget: 350 },
    header,
    parent,
  );
  assert.equal(capped.plan.budget, 350);
  assert.equal(capped.plan.sources.budget, "childBudget");
  const explicit = api.validateConfig({
    ...doc,
    sessions: { main: detailed, child: { budget: { maxTokens: 330 } } },
  });
  assert.equal(api.previewContext(explicit, header, parent).plan.budget, 330);
});
test("진단 실패는 호스트 조립과 계획 조회를 구분하고 원문을 제외한다", async () => {
  let handler;
  const ctx = {
    effect: (fn) => fn(),
    inject: (_, fn) => fn(ctx),
    get: () => ({
      register: (def) => {
        handler = def.handler;
      },
    }),
    systemPrompt: {
      section: () => {},
      getSectionOrder: () => 0,
      async assemble() {
        throw Object.assign(new Error("호스트 원문"), { code: "ETIMEDOUT" });
      },
    },
  };
  api.apply(ctx, {
    document: {
      get() {
        throw new TypeError("설정 원문");
      },
    },
  });
  const invoke = () => handler({ agent: { session: { header } } });
  const assembly = await invoke();
  assert.equal(assembly.kind, "error");
  assert.match(assembly.text, /조립 · ETIMEDOUT/);
  assert.doesNotMatch(assembly.text, /원문/);
  ctx.systemPrompt.assemble = async () => ({ sections: [] });
  const lookup = await invoke();
  assert.equal(lookup.kind, "error");
  assert.match(lookup.text, /계획 조회 · TypeError/);
  assert.doesNotMatch(lookup.text, /원문/);
});
test("초안 진단과 거부는 부모 위임을 보존하고 새 설정 승인만 위임을 초기화한다", () => {
  const live = config({ revision: 1 });
  const input = { document: JSON.stringify(live) };
  const run = runtime(input);
  run(parent);
  const original = run(header);
  assert.equal(original.error, "");
  assert.match(original.plan.text, /부모 문구/);

  const next = config({
    revision: 2,
    sessions: {
      ...live.sessions,
      main: {
        instructions: [{ id: "public", text: "교체된 지침", delegate: true }],
      },
    },
  });
  input.document = JSON.stringify(next);
  const draft = run(header, false);
  assert.equal(draft.plan.revision, 2);
  assert.match(draft.error, /부모 설정/);
  assert.doesNotMatch(draft.plan.text, /부모 문구|교체된 지침/);

  input.document = JSON.stringify({ ...next, budget: { maxTokens: 1 } });
  for (const remember of [false, true, true]) {
    const rejected = run(header, remember);
    assert.match(rejected.error, /이전 설정 유지.*budget/);
    assert.deepEqual(rejected.plan, original.plan);
  }

  input.document = JSON.stringify(next);
  const accepted = run(header);
  assert.deepEqual(accepted, draft);
  assert.doesNotMatch(accepted.error, /설정 거부/);
  run(parent);
  const renewed = run(header);
  assert.equal(renewed.error, "");
  assert.equal(renewed.plan.revision, 2);
  assert.match(renewed.plan.text, /교체된 지침/);
  assert.doesNotMatch(renewed.plan.text, /부모 문구/);
});

test("An explicit child clear blocks parent-only instructions without blocking style", () => {
  const main = {
    tone: "formal",
    instructions: [{ id: "extra", text: "Parent only", delegate: true }],
  };
  const before = config({ sessions: { main, child: {} } });
  const doc = config({
    sessions: { main, child: { instructions: [] }, other: {} },
  });
  const run = runtime({ document: JSON.stringify(doc) });
  run(parent);
  const { plan } = run(header);
  assert.deepEqual(plan, api.previewContext(doc, header, parent).plan);
  assert.doesNotMatch(plan.text, /Parent only/);
  assert.equal(plan.sources.tone, "parent");
  assert.match(run({ ...header, id: "other" }).plan.text, /Parent only/);
  const row = api
    .impactDetails(before, doc)
    .find((r) => r.scope === "global · session:child");
  assert.equal(row.effects.subagent, "conditional");
  assert.ok(row.fields.includes("instructions"));
});

test("Opt-in profile export preserves an explicit glossary clear across reimport", () => {
  const doc = config({ sessions: { child: { glossary: [] } } });
  const { profile, plan } = api.previewContext(doc, header, parent);
  const layer = api.exportProfile(profile, false, true);
  assert.deepEqual(layer.glossary, []);
  assert.deepEqual(api.sharePreview(profile, true).profile, layer);
  assert.equal(Object.hasOwn(api.exportProfile(profile), "glossary"), false);
  const unset = api.resolveProfile(doc, { cwd: "/other" });
  assert.equal(
    Object.hasOwn(api.exportProfile(unset, false, true), "glossary"),
    false,
  );
  const restored = config({ sessions: { child: layer } });
  const next = api.previewContext(restored, header, parent).plan;
  assert.equal(next.glossaryUsage, undefined);
  assert.equal(next.text, plan.text);
  assert.equal(next.used, plan.used);
});

test("Nested delegation remembers the applied local fallback instead of a stale or rejected parent", () => {
  const shared = (id, text) => ({ id, text, delegate: true });
  const large = "oversized-parent-".repeat(6);
  const doc = api.validateConfig({
    schemaVersion: 1,
    children: "delegate",
    childBudget: 140,
    sessions: {
      first: { instructions: [shared("old", "old-parent")] },
      main: { instructions: [shared("large", large)] },
      child: {
        instructions: [
          shared("own", "child-shared"),
          { id: "private", text: "child-only" },
        ],
      },
    },
  });
  const run = runtime({ document: JSON.stringify(doc) });
  const leaf = { ...header, id: "leaf", parentSession: "child" };

  run({ ...parent, id: "first" });
  const initial = run({ ...header, parentSession: "first" });
  assert.equal(initial.error, "");
  assert.match(initial.plan.text, /old-parent/);
  const inherited = run(leaf);
  assert.equal(inherited.error, "");
  assert.match(inherited.plan.text, /old-parent/);
  assert.match(inherited.plan.text, /child-shared/);
  assert.doesNotMatch(inherited.plan.text, /child-only/);

  assert.ok(run(parent).plan.text.includes(large));
  const fallback = run(header);
  assert.match(fallback.error, /예산.*budget:/);
  assert.deepEqual(
    fallback.plan,
    api.compilePlan(api.resolveProfile(doc, header)),
  );
  assert.match(fallback.plan.text, /child-only/);

  const next = run(leaf);
  assert.equal(next.error, "");
  assert.equal(next.plan.budget, doc.childBudget);
  assert.equal(next.plan.sources["instruction:own"], "parent");
  assert.match(next.plan.text, /child-shared/);
  assert.doesNotMatch(next.plan.text, /old-parent|oversized-parent|child-only/);
});
