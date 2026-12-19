import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

export function hostVersion(cli, timeout = 30_000) {
  return execFileSync(process.execPath, [cli, "--version"], {
    encoding: "utf8",
    timeout,
    killSignal: "SIGKILL",
  }).trim();
}

export function hostSchema(run) {
  let schema;
  try {
    schema = run("--dump-config-schema");
  } catch (e) {
    if (
      e.status !== 1 ||
      !e.stderr.trim() ||
      !e.stderr
        .trim()
        .split(/\r?\n/)
        .every((line) =>
          /^dsh: warning: \[\/\d+\] config\/skillsUrls\/items: transform callback validation and normalization are not executed or projected$/.test(
            line,
          ),
        )
    )
      throw e;
    schema = e.stdout;
    assert.ok(JSON.parse(schema).type);
  }
  return schema;
}
