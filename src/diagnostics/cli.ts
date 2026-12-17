#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { inspect } from "./inspect.js";
const [file, cwd, id] = process.argv.slice(2);
if (file === "--help")
  console.log("natural-korean [설정.json] [프로젝트 절대경로] [대화 ID]");
else
  console.log(
    JSON.stringify(
      inspect(file ? JSON.parse(readFileSync(file, "utf8")) : {}, { cwd, id }),
      null,
      2,
    ),
  );
