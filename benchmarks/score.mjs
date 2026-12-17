import { readFileSync } from "node:fs";
import { join } from "node:path";
import { full } from "./datasets/full.mjs";
const read = (name) =>
  JSON.parse(readFileSync(join(process.argv[2], name + ".json"), "utf8"));
const key = read("key"),
  votes = new Map(read("rows").map((r) => [r.id, r.vote]));
let first = 0,
  second = 0,
  ties = 0;
for (const { id } of full) {
  const vote = votes.get(id);
  if (!["A", "B", "tie"].includes(vote) || !["A", "B"].includes(key[id]))
    throw Error("평가 또는 정답 누락 " + id);
  if (vote === "tie") ties++;
  else if (key[id] === vote) first++;
  else second++;
}
console.log({
  first,
  second,
  ties,
  n: full.length,
  firstShare: first / full.length,
});
