import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  rmSync,
  writeFileSync,
  readFileSync,
  mkdirSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import {
  validateConfig,
  migrateConfig,
  resolveProfile,
  compilePlan,
  receipt,
  replay,
} from "../dist/index.js";
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const history = git("log", "--format=%H %s").split("\n");
const fixture = {
  tone: "해요체",
  style: "개발",
  disabled: "grammar",
  children: "동일",
  scopes: JSON.stringify({
    projects: {
      "/work": { tone: "반말" },
      "/work/app": { length: "자세하게" },
    },
    sessions: { s: { tone: "합니다체" } },
  }),
};
const v1 = validateConfig(migrateConfig(fixture));
const ctx = { cwd: "/work/app", id: "s" };
const plan = compilePlan(resolveProfile(v1, ctx));
assert.ok(!plan.active.includes("grammar"));
assert.equal(replay(v1, ctx, receipt(plan)).text, plan.text);
mkdirSync(".local", { recursive: true });
const dir = mkdtempSync(resolve(".local/transitions-"));
try {
  for (const version of [
    "0.10",
    "0.19",
    ...Array.from({ length: 9 }, (_, i) => "1." + i),
  ]) {
    const entry = history.find((x) =>
      x.slice(41).startsWith("v" + version + ".0 "),
    );
    assert.ok(entry, "전체 Git 기록이 필요합니다. " + version);
    const sha = entry.slice(0, 40),
      base = join(dir, version);
    mkdirSync(base);
    execFileSync("tar", ["-xf", "-", "-C", base], {
      input: execFileSync("git", [
        "archive",
        sha,
        "src",
        "rules",
        "package.json",
        "tsconfig.json",
      ]),
    });
    execFileSync(
      process.execPath,
      [resolve("node_modules/typescript/bin/tsc")],
      { cwd: base },
    );
    const api = await import(pathToFileURL(join(base, "dist/index.js")).href);
    if (version.startsWith("0")) {
      const original = join(base, "input.json");
      writeFileSync(original, JSON.stringify(fixture));
      const prior = api.inspect(fixture, ctx);
      const migrated = validateConfig(
        migrateConfig(readFileSync(original, "utf8")),
      );
      assert.deepEqual(migrated, v1);
      assert.deepEqual(
        api.inspect(JSON.parse(readFileSync(original, "utf8")), ctx),
        prior,
      );
      assert.equal(prior.active.includes("grammar"), false);
      assert.match(prior.text, /합니다체/);
    } else {
      const old = api.validateConfig(JSON.parse(JSON.stringify(v1)));
      const before = api.compilePlan(api.resolveProfile(old, ctx));
      const after = api.compilePlan(
        api.resolveProfile(api.validateConfig(migrateConfig(old)), ctx),
      );
      assert.deepEqual(before, after);
      assert.equal(before.text, plan.text);
    }
    console.log(version, "OK");
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
