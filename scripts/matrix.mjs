import hosts from "./test-hosts.json" with { type: "json" };
import { execFileSync } from "node:child_process";
import pkg from "../package.json" with { type: "json" };
import assert from "node:assert/strict";
const versions = new Set(hosts);
for (const cli of process.argv.slice(2)) {
  const v = execFileSync(process.execPath, [cli, "--version"], {
    encoding: "utf8",
  }).trim();
  assert.ok(versions.delete(v), v);
  execFileSync(
    process.execPath,
    ["scripts/smoke.mjs", cli, pkg.name + "-" + pkg.version + ".tgz"],
    { stdio: "inherit" },
  );
}
assert.equal(
  versions.size,
  0,
  "검증하지 않은 버전 " + [...versions].join(", "),
);
