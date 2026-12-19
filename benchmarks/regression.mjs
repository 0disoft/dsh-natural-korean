import { situations } from "./datasets/situations.mjs";
import { contrast } from "./datasets/contrast.mjs";
import { verifyPair } from "./protocol.mjs";
import { audit } from "./datasets/audit.mjs";
import { full } from "./datasets/full.mjs";
import { readFileSync } from "node:fs";
import { evaluate, regressed } from "./evaluate.mjs";
const [before, after] = process.argv
  .slice(2)
  .map((file) => JSON.parse(readFileSync(file, "utf8")));
const rows = [...full, ...contrast, ...audit, ...situations].filter((r) =>
  Object.hasOwn(before, r.id),
);
if (
  !rows.length ||
  rows.length !== Object.keys(before).length ||
  rows.length !== Object.keys(after).length
)
  throw Error("서로 같은 문항만 비교하세요.");
verifyPair(
  process.argv
    .slice(2)
    .map((f) => JSON.parse(readFileSync(f + ".meta.json", "utf8"))),
  rows.map((r) => r.id),
);
const failures = [];
for (const row of rows) {
  const a = evaluate(row, before[row.id]),
    b = evaluate(row, after[row.id]);
  if (regressed(a, b)) failures.push({ id: row.id, group: row.group });
}
console.log({ n: rows.length, failures });
if (failures.length) process.exitCode = 1;
