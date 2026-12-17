#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { migrateConfig } from "../v1/schema.js";
import {
  validateConfig,
  compilePlan,
  resolveProfile,
  exportProfile,
  inspect,
} from "../v1/engine.js";
const [command, file, ...args] = process.argv.slice(2);
function main() {
  if (!command || command === "--help") {
    console.log(
      "natural-korean migrate|validate|preview|export-profile FILE [--out NEW] [--cwd PATH] [--session ID]",
    );
    return;
  }
  const arg = (key: string) =>
    args.includes(key) ? args[args.indexOf(key) + 1] : undefined;
  if (
    !["migrate", "validate", "preview", "export-profile"].includes(command) ||
    !file
  )
    throw Error("명령과 전용 설정 파일이 필요합니다.");
  const raw = JSON.parse(readFileSync(file, "utf8"));
  const doc = validateConfig(command === "migrate" ? migrateConfig(raw) : raw);
  const result =
    command === "export-profile"
      ? exportProfile(
          resolveProfile(doc, { cwd: arg("--cwd"), id: arg("--session") }),
        )
      : command === "migrate"
        ? doc
        : command === "validate"
          ? { valid: true, revision: doc.revision }
          : inspect(
              compilePlan(
                resolveProfile(doc, {
                  cwd: arg("--cwd"),
                  id: arg("--session"),
                }),
              ),
            );
  const text = JSON.stringify(result, null, 2) + "\n";
  const out = arg("--out");
  if (out) writeFileSync(out, text, { flag: "wx", mode: 0o600 });
  else process.stdout.write(text);
}
try {
  main();
} catch (e) {
  console.error(e instanceof Error ? e.message : "설정 오류");
  process.exitCode = 1;
}
