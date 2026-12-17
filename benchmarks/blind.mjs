import { randomInt } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { full } from "./datasets/full.mjs";
import { compare } from "./compare.mjs";
const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const [first, second, dir] = process.argv.slice(2);
const sources = [first, second].map(read);
for (const answers of sources) compare(full, answers);
const key = {};
const rows = full.map(({ id, prompt }) => {
  const a = randomInt(2);
  key[id] = a ? "B" : "A";
  return { id, prompt, A: sources[a][id], B: sources[1 - a][id], vote: "" };
});
mkdirSync(dir, { mode: 0o700 });
for (const [name, data] of Object.entries({ key, rows }))
  writeFileSync(join(dir, name + ".json"), JSON.stringify(data, null, 2), {
    flag: "wx",
    mode: 0o600,
  });
