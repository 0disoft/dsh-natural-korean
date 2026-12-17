#!/usr/bin/env node
import { migrate } from "../profiles/migrate.js";
import {
  readFileSync,
  writeFileSync,
  copyFileSync,
  constants,
  renameSync,
} from "node:fs";
import { resolve } from "node:path";
import { inspect } from "./inspect.js";
import { parseScopes } from "../profiles/scope.js";
const [file, cwd, id] = process.argv.slice(2);
if (file === "--help")
  console.log(
    "natural-korean [설정.json] [절대경로] [대화 ID]\nnatural-korean --project 설정.json 개발\nnatural-korean --reset-file 설정.json\nnatural-korean --migrate 설정.json",
  );
else if (
  file === "--project" ||
  file === "--reset-file" ||
  file === "--migrate"
) {
  if (!cwd) throw Error("전용 설정 파일 경로가 필요합니다.");
  const settings = JSON.parse(readFileSync(cwd, "utf8"));
  if (
    !settings ||
    Array.isArray(settings) ||
    typeof settings !== "object" ||
    Object.keys(settings).some(
      (key) =>
        ![
          "enabled",
          "tone",
          "length",
          "style",
          "format",
          "emoji",
          "extra",
          "reset",
          "mode",
          "children",
          "scopes",
          "disabled",
        ].includes(key) && !key.startsWith("rule_"),
    )
  )
    throw Error("Natural Korean 전용 설정 파일만 지원합니다.");
  let next = file === "--migrate" ? migrate(settings) : {};
  if (file === "--project") {
    if (!id) throw Error("문서 유형이 필요합니다.");
    const scopes = JSON.parse(settings.scopes || "{}");
    scopes.projects ??= {};
    const path = resolve(".");
    scopes.projects[path] = { ...scopes.projects[path], style: id };
    settings.scopes = JSON.stringify(scopes);
    parseScopes(settings.scopes);
    next = settings;
  }
  const backup = cwd + "." + Date.now() + ".bak";
  copyFileSync(cwd, backup, constants.COPYFILE_EXCL);
  const tmp = backup + ".tmp";
  writeFileSync(tmp, JSON.stringify(next, null, 2) + "\n", {
    mode: 0o600,
    flag: "wx",
  });
  renameSync(tmp, cwd);
  console.log("이전 설정 보관 위치 " + backup);
} else
  console.log(
    JSON.stringify(
      inspect(file ? JSON.parse(readFileSync(file, "utf8")) : {}, { cwd, id }),
      null,
      2,
    ),
  );
