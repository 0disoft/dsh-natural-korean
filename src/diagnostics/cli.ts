#!/usr/bin/env node
import {
  archiveConfig,
  restoreConfig,
  compatibleConfig,
} from "../v1/revisions.js";
import { readFileSync, writeFileSync } from "node:fs";
import { migrateConfig } from "../v1/schema.js";
import {
  validateConfig,
  compilePlan,
  resolveProfile,
  inspect,
  exportProfile,
} from "../v1/engine.js";
import { receipt, diffPlans, replay } from "../v1/history.js";
const [command, file, ...args] = process.argv.slice(2);
const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));
function main() {
  if (!command || command === "--help") {
    console.log(
      "natural-korean migrate|validate|preview|export-profile|receipt|diff|replay|archive|restore|compat FILE [--target 1.x] [--with FILE] [--out NEW] [--cwd PATH] [--session ID]",
    );
    return;
  }
  const flags = new Map<string, string>();
  for (let i = 0; i < args.length; i += 2) {
    if (
      !["--cwd", "--session", "--out", "--with", "--target"].includes(
        args[i],
      ) ||
      !args[i + 1] ||
      flags.has(args[i])
    )
      throw Error("인수 오류 " + args[i]);
    flags.set(args[i], args[i + 1]);
  }
  const ctx = { cwd: flags.get("--cwd"), id: flags.get("--session") };
  const other = () => {
    const path = flags.get("--with");
    if (!path) throw Error("--with 파일 필요");
    return read(path);
  };
  const raw = read(file);
  const doc =
    command === "restore"
      ? restoreConfig(
          raw,
          flags.has("--with") ? validateConfig(other()) : undefined,
        )
      : validateConfig(command === "migrate" ? migrateConfig(raw) : raw);
  const profile = resolveProfile(doc, ctx),
    plan = compilePlan(profile);
  function run() {
    switch (command) {
      case "archive":
        return archiveConfig(doc);
      case "restore":
        return doc;
      case "compat": {
        const target = flags.get("--target") ?? "";
        if (!/^1\.(0|[1-9][0-9]*)$/.test(target))
          throw Error("--target 1.x 필요");
        return compatibleConfig(doc, Number(target.slice(2)));
      }
      case "validate":
        return { valid: true, revision: doc.revision };
      case "migrate":
        return doc;
      case "export-profile":
        return exportProfile(profile);
      case "receipt":
        return receipt(plan);
      case "preview":
        return inspect(plan);
      case "diff":
        return diffPlans(
          plan,
          compilePlan(resolveProfile(validateConfig(other()), ctx)),
        );
      case "replay":
        return receipt(replay(doc, ctx, other()));
      default:
        throw Error("알 수 없는 명령");
    }
  }
  const result = JSON.stringify(run(), null, 2) + "\n",
    out = flags.get("--out");
  if (out) writeFileSync(out, result, { flag: "wx", mode: 0o600 });
  else process.stdout.write(result);
}
try {
  main();
} catch (e) {
  console.error(e instanceof Error ? e.message : "설정 오류");
  process.exitCode = 1;
}
