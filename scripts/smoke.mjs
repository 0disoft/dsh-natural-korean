import { hostSchema } from "../benchmarks/host-schema.mjs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";
const cwd = mkdtempSync(join(tmpdir(), "nk-"));
const cli = resolve(process.argv[2]);
const registry = process.argv[3] === "--registry";
const store = registry ? ["--store-dir=" + join(cwd, "store")] : [];
const archive = registry ? undefined : resolve(process.argv[3]);
const pkg = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);
const run = (...args) =>
  execFileSync(process.execPath, [cli, ...args], {
    cwd,
    env: {
      ...process.env,
      HOME: cwd,
      USERPROFILE: cwd,
      DSH_HOME: join(cwd, "dsh"),
      ...(registry && {
        XDG_CACHE_HOME: join(cwd, "cache"),
        XDG_DATA_HOME: join(cwd, "data"),
        XDG_CONFIG_HOME: join(cwd, "config"),
        PNPM_HOME: join(cwd, "pnpm"),
      }),
    },
    timeout: 120000,
    encoding: "utf8",
    maxBuffer: 32e6,
  });
try {
  console.log(run("--version"));
  if (registry) {
    run(
      "plugin",
      "--profile",
      "probe",
      "add",
      pkg.name + "@" + pkg.version,
      "--save-exact",
      "--registry=https://registry.npmjs.org/",
      ...store,
    );
  } else {
    run("plugin", "--profile", "probe", "add", archive);
  }
  assert.match(
    run("--profile", "probe", "--dump-config"),
    /dsh-natural-korean/,
  );
  const schema = hostSchema((arg) => run("--profile", "probe", arg));
  assert.match(schema, /한국어 문체 지침 사용/);
  console.log("설치 및 설정 확인");
  const req = createRequire(cli);
  const load = (path) => import(pathToFileURL(path).href);
  const { evaluatePluginCompatibility } = await load(
    req.resolve("@deepseek-ai/dsh-app-boot"),
  );
  const manifest = JSON.parse(
    readFileSync(
      join(
        cwd,
        "dsh",
        "profiles",
        "probe",
        "node_modules",
        "dsh-natural-korean",
        "package.json",
      ),
      "utf8",
    ),
  );
  if (registry) {
    assert.equal(manifest.name, pkg.name);
    assert.equal(manifest.version, pkg.version);
    console.log("Installed " + manifest.name + "@" + manifest.version);
  }
  assert.ok(evaluatePluginCompatibility(manifest, {}, "0.2.2-rc.4"));
  for (const version of [
    "0.2.2-rc.5",
    "0.3.0-rc.4",
    "0.4.0",
    "1.0.0",
    "2.0.0-rc.1",
  ]) {
    assert.equal(
      evaluatePluginCompatibility(manifest, {}, version),
      undefined,
      version,
    );
  }
  console.log("최소 버전과 이후 RC·정식 버전의 허용 범위 확인");
  const { Context } = await load(req.resolve("@deepseek-ai/cordis"));
  const { default: SystemPrompt, renderPrompt } = await load(
    req.resolve("@deepseek-ai/dsh-system-prompt"),
  );
  const {
    default: plugin,
    inspect,
    compilePlan,
    resolveProfile,
    migrateConfig,
  } = await load(
    join(
      cwd,
      "dsh",
      "profiles",
      "probe",
      "node_modules",
      "dsh-natural-korean",
      "dist",
      "index.js",
    ),
  );
  const ctx = new Context();
  if (SystemPrompt.inject?.includes("sessionProjections")) {
    for (const pkg of ["dsh-session-data", "dsh-session-projection"]) {
      const service = await load(req.resolve("@deepseek-ai/" + pkg));
      await ctx.plugin(service.default ?? service.SessionDataService, {});
    }
  }
  const { default: Commands } = await load(
    req.resolve("@deepseek-ai/dsh-commands"),
  );
  await ctx.plugin(Commands, {});
  const host = ctx.plugin(SystemPrompt, {});
  await host;
  const baseline = renderPrompt(await ctx.systemPrompt.assemble());
  for (const enabled of [true, false, true]) {
    const config = { enabled, tone: "해요체", style: "개발" };
    const fork = ctx.plugin(plugin, config);
    await fork;
    const agent = { session: { header: { id: "test" } } };
    const entry = ctx.commands.view(agent).get("natural-korean");
    assert.ok(entry);
    const result = await entry.definition.handler({ agent });
    assert.match(result.text, enabled ? /조립 확인/ : /꺼짐/);
    for (const rawInput of [" detail", " sources", " cost"]) {
      const r = await entry.definition.handler({ agent, rawInput });
      assert.equal(r.kind, "success");
      if (enabled)
        assert.match(r.text, rawInput === " sources" ? /tone/ : /core/);
    }
    const assembled = await ctx.systemPrompt.assemble();
    const report = inspect(
      compilePlan(resolveProfile(migrateConfig(config))),
      assembled,
    );
    assert.equal(report.status, enabled ? "assembled" : "disabled");
    if (enabled) assert.match(renderPrompt(assembled), /해요체/);
    else assert.equal(renderPrompt(assembled), baseline);
    await fork.dispose();
    assert.ok(
      !ctx.commands.list(agent).some((item) => item.name === "natural-korean"),
    );
    assert.equal(renderPrompt(await ctx.systemPrompt.assemble()), baseline);
  }
  const delegated = ctx.plugin(plugin, {
    document: JSON.stringify({
      schemaVersion: 1,
      children: "delegate",
      sessions: {
        root: {
          tone: "casual",
          instructions: [
            { id: "ok", text: "공유됨", delegate: true },
            { id: "no", text: "비공개" },
          ],
        },
      },
    }),
  });
  await delegated;
  const assemble = async (header) => {
    const agent = { session: { header } };
    return renderPrompt(
      await ctx.systemPrompt.assemble({ agent, scope: agent }),
    );
  };
  const workDir = "/workspace";
  await assemble({ cwd: workDir, id: "root" });
  for (const [id, parentSession] of [
    ["child", "root"],
    ["grandchild", "child"],
  ]) {
    const text = await assemble({
      id,
      cwd: workDir,
      parentSession,
      origin: "subagent",
    });
    assert.match(text, /공유됨/);
    assert.doesNotMatch(text, /비공개/);
  }
  assert.doesNotMatch(
    await assemble({
      cwd: "/other",
      id: "other",
      origin: "subagent",
      parentSession: "root",
    }),
    /공유됨/,
  );
  await delegated.dispose();
  console.log("다단계 위임 조립 및 경로 격리 확인");
  await host.dispose();
  run("plugin", "--profile", "probe", "remove", "dsh-natural-korean", ...store);
  assert.doesNotMatch(
    run("--profile", "probe", "--dump-config"),
    /dsh-natural-korean/,
  );
  console.log("조립, 해제, 재등록 및 제거 확인");
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
