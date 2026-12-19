#!/usr/bin/env node
import {
  archiveConfig,
  checkArchive,
  previewImport,
  restoreConfig,
  compatibleConfig,
} from "../v1/revisions.js";
import {
  closeSync,
  openSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { previewContext } from "../v1/execution.js";
import { z } from "zod";
import { migrateConfig } from "../v1/schema.js";
import {
  validateConfig,
  inspect,
  budgetPreview,
  exportProfile,
  sharePreview,
  impactDetails,
} from "../v1/engine.js";
import { receipt, diffPlans, replay } from "../v1/history.js";
const [command, file, ...args] = process.argv.slice(2);
const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));
function main() {
  if (!command || command === "--help") {
    console.log(
      "natural-korean migrate|validate|bind-task|unbind-task|preview|share-preview|check-archive|import-preview|import-settings|export-profile|receipt|diff|impact|replay|archive|restore|compat FILE [--target 1.x] [--with FILE] [--out NEW] [--cwd PATH] [--session ID] [--task NAME] [--profile ID] [--origin main|subagent] [--parent FILE] [--include-glossary yes]",
    );
    return;
  }
  const flags = new Map<string, string>();
  for (let i = 0; i < args.length; i += 2) {
    if (
      ![
        "--origin",
        "--parent",
        "--include-glossary",
        "--task",
        "--profile",
        "--cwd",
        "--session",
        "--out",
        "--with",
        "--target",
      ].includes(args[i]) ||
      !args[i + 1] ||
      flags.has(args[i])
    )
      throw Error("인수 오류 " + args[i]);
    flags.set(args[i], args[i + 1]);
  }
  const origin = flags.get("--origin");
  if (origin && !["main", "subagent"].includes(origin))
    throw Error("에이전트 유형 오류");
  const include = flags.get("--include-glossary");
  if (
    include &&
    (include !== "yes" ||
      !["export-profile", "share-preview"].includes(command))
  )
    throw Error("용어집 공유 옵션 오류");
  const parentPath = flags.get("--parent");
  if (parentPath && origin !== "subagent")
    throw Error("--parent에는 --origin subagent 필요");
  const parent = parentPath
    ? z
        .strictObject({
          id: z.string().min(1),
          cwd: z.string().min(1),
          agentPreset: z.string().min(1).optional(),
          origin: z.literal("main").optional(),
        })
        .parse(read(parentPath))
    : undefined;
  const ctx = {
    origin,
    agentPreset: flags.get("--task"),
    cwd: flags.get("--cwd"),
    id: flags.get("--session"),
  };
  const other = () => {
    const path = flags.get("--with");
    if (!path) throw Error("--with 파일 필요");
    return read(path);
  };
  function output(value: unknown) {
    const result = JSON.stringify(value, null, 2) + "\n";
    const out = flags.get("--out");
    if (!out) {
      process.stdout.write(result);
      return;
    }
    const fd = openSync(out, "wx", 0o600);
    try {
      try {
        writeFileSync(fd, result);
      } finally {
        closeSync(fd);
      }
    } catch (error) {
      unlinkSync(out);
      throw error;
    }
  }
  const raw = read(file);
  if (command === "import-preview" || command === "import-settings") {
    const result = previewImport(raw, other());
    return output(
      command === "import-preview" ? result.report : result.document,
    );
  }
  if (command === "check-archive") {
    return output(
      checkArchive(
        raw,
        flags.has("--with") ? validateConfig(other()) : undefined,
      ),
    );
  }
  const doc =
    command === "restore"
      ? restoreConfig(
          raw,
          flags.has("--with") ? validateConfig(other()) : undefined,
        )
      : validateConfig(command === "migrate" ? migrateConfig(raw) : raw);
  const { profile, plan, notice } = previewContext(doc, ctx, parent);
  if (notice) console.error(notice);
  function run() {
    switch (command) {
      case "bind-task":
      case "unbind-task": {
        const key = flags.get("--task"),
          profile = flags.get("--profile");
        if (!key || (command === "bind-task" && !profile))
          throw Error("작업과 연결할 프로필 이름을 확인하세요.");
        const tasks = { ...doc.tasks };
        if (command === "bind-task")
          return validateConfig({
            ...doc,
            revision: doc.revision + 1,
            tasks: { ...tasks, [key]: profile },
          });
        if (!Object.hasOwn(tasks, key)) throw Error("연결된 작업이 없습니다.");
        delete tasks[key];
        return validateConfig({ ...doc, revision: doc.revision + 1, tasks });
      }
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
      case "share-preview":
        return sharePreview(profile, !!include);
      case "export-profile":
        return exportProfile(profile, false, !!include);
      case "receipt":
        return receipt(plan);
      case "preview":
        return {
          ...inspect(plan),
          budgetPreview: budgetPreview(profile, plan),
          ...(notice ? { notice } : {}),
        };
      case "impact":
        return impactDetails(doc, validateConfig(other()));
      case "diff":
        return diffPlans(
          plan,
          previewContext(validateConfig(other()), ctx, parent).plan,
        );
      case "replay":
        return receipt(replay(doc, ctx, other(), parent));
      default:
        throw Error("알 수 없는 명령");
    }
  }
  output(run());
}
try {
  main();
} catch (e) {
  console.error(e instanceof Error ? e.message : "설정 오류");
  process.exitCode = 1;
}
