#!/usr/bin/env node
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
    "natural-korean [설정.json] [절대경로] [대화 ID]\nnatural-korean --project 설정.json 개발\nnatural-korean --reset-file 설정.json",
  );
else if (file === "--project" || file === "--reset-file") {
  if (!cwd) throw Error("전용 설정 파일 경로가 필요합니다.");
  const settings = JSON.parse(readFileSync(cwd, "utf8"));
  let next = {};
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
