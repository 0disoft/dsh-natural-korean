import { checkHosts } from "./check-hosts.mjs";
import { packageLinks } from "./check-public.mjs";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import pkg from "../package.json" with { type: "json" };
const npm = (...args) =>
  execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
    encoding: "utf8",
  });
checkHosts();
packageLinks();
console.log(npm("test").trim().split("\n").slice(-8).join("\n"));
const [archive] = Object.values(
  JSON.parse(npm("pack", "--ignore-scripts", "--json")),
);
assert.equal(pkg.icon, "./icon.svg");
const paths = archive.files.map((f) => f.path);
const { ids } = await import("../dist/rules/registry.js");
for (const path of [
  "LICENSE",
  "icon.svg",
  ...["en", "ko", "zh", "hi", "es", "fr"].map(
    (lang) => "locale/" + lang + ".json",
  ),
  "README.md",
  ...["ko", "zh-Hans", "hi", "es", "fr"].map(
    (lang) => "README." + lang + ".md",
  ),
  "cordis.patch.yml",
  "dist/index.js",
  "dist/index.d.ts",
  ...["en", "ko", "zh", "hi", "es", "fr"].map(
    (lang) => "docs/images/settings-" + lang + ".png",
  ),
  "dist/client.js",
  "dist/schema.json",
  pkg.bin["natural-korean"],
  ...ids.map((id) => "rules/" + id + ".md"),
])
  assert.ok(paths.includes(path), path);
assert.ok(
  paths.every(
    (p) =>
      !p.includes("dist/legacy/") &&
      !p.includes(".local") &&
      !p.includes("node_modules"),
  ),
);
console.log(
  archive.filename,
  archive.size,
  createHash("sha256").update(readFileSync(archive.filename)).digest("hex"),
);
console.log(npm("run", "check-types").trim());
execFileSync(
  process.execPath,
  ["scripts/matrix.mjs", ...process.argv.slice(2)],
  { stdio: "inherit" },
);
