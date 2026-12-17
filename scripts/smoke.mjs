import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";
const cwd = mkdtempSync(join(tmpdir(), "nk-"));
const cli = process.argv[2];
const archive = resolve(process.argv[3]);
const run = (...args) =>
  execFileSync(process.execPath, [cli, ...args], {
    cwd,
    env: {
      ...process.env,
      HOME: cwd,
      USERPROFILE: cwd,
      DSH_HOME: join(cwd, "dsh"),
    },
    timeout: 120000,
    encoding: "utf8",
    maxBuffer: 32e6,
  });
try {
  console.log(run("--version"));
  run("plugin", "--profile", "probe", "add", archive);
  assert.match(
    run("--profile", "probe", "--dump-config"),
    /dsh-natural-korean/,
  );
  assert.match(
    run("--profile", "probe", "--dump-config-schema"),
    /한국어 문체 지침 사용/,
  );
  console.log("설치 및 설정 확인");
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
