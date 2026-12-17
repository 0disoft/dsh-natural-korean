// Loaded only in the test subprocess. Keep real file creation, close and cleanup.
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";

const target = process.env.NK_TEST_PARTIAL_WRITE;
if (!target) throw Error("부분 쓰기 대상 누락");
const { openSync, writeFileSync } = fs;
let descriptor;
fs.openSync = (path, ...args) => {
  const fd = openSync(path, ...args);
  if (path === target) descriptor = fd;
  return fd;
};
fs.writeFileSync = (file, data, ...args) => {
  if (file !== descriptor && file !== target)
    return writeFileSync(file, data, ...args);
  writeFileSync(file, data.slice(0, 8), ...args);
  throw Object.assign(Error("ENOSPC after partial write"), { code: "ENOSPC" });
};
syncBuiltinESMExports();
