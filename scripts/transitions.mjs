import { checkHosts } from "./check-hosts.mjs";
import { priorVersions } from "../dist/v1/support.js";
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
import versions from "./versions.json" with { type: "json" };
import { presets } from "../dist/profiles/presets.js";
import { rules } from "../dist/rules/registry.js";
checkHosts();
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
  for (const version of priorVersions) {
    const sha = versions[version];
    assert.match(
      sha ?? "",
      /^[a-f0-9]{40}$/,
      version + " 기준 커밋을 등록하세요.",
    );
    const base = join(dir, version);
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
    assert.equal(
      JSON.parse(readFileSync(join(base, "package.json"), "utf8")).version,
      version + ".0",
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
      // Only allow changes to instructions present in this development fixture.
      const minor = Number(version.split(".")[1]);
      const changed = minor < 35 ? ["core", "preservation"] : [];
      if (minor < 38) changed.push("technical", "translationese");
      if (minor < 33) changed.push("discourse");
      let expected = changed.reduce((text, id) => {
        const prior = readFileSync(
          join(base, "rules", id + ".md"),
          "utf8",
        ).trim();
        assert.ok(before.text.includes(prior));
        return text.replace(prior, rules[id]);
      }, before.text);
      if (minor < 38) {
        const previous =
          "개발자가 바로 확인할 수 있게 원인과 조치, 검증 결과를 구분하세요.";
        assert.ok(expected.includes(previous));
        expected = expected.replace(previous, presets.style.개발);
      }
      assert.equal(expected, plan.text);
    }
    console.log(version, "OK");
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
