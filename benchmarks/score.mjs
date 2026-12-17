import { readFileSync } from "node:fs";
import { join } from "node:path";
import { full } from "./datasets/full.mjs";
export function summarize(rows) {
  const groups = Object.groupBy(rows, (r) => r.group);
  function stats(data) {
    const clusters = Object.values(
      Object.groupBy(data, (r) => r.id.split("-").slice(0, 2).join("-")),
    );
    const means = clusters.map(
      (c) => c.filter((r) => r.result === "first").length / c.length,
    );
    const n = means.length,
      mean = means.reduce((x, y) => x + y, 0) / n;
    const half =
      1.96 *
      Math.sqrt(means.reduce((s, x) => s + (x - mean) ** 2, 0) / n / (n - 1));
    const count = (key) => data.filter((r) => r.result === key).length;
    return {
      n: data.length,
      questions: n,
      first: count("first"),
      second: count("second"),
      ties: count("tie"),
      firstShare: mean,
      approx95:
        n > 1 ? [Math.max(0, mean - half), Math.min(1, mean + half)] : null,
    };
  }
  return {
    overall: stats(rows),
    groups: Object.fromEntries(
      Object.entries(groups).map(([name, data]) => [name, stats(data)]),
    ),
  };
}
if (import.meta.main) {
  const [dir, ...files] = process.argv.slice(2);
  const read = (file) => JSON.parse(readFileSync(join(dir, file), "utf8"));
  const key = read("key.json");
  const raters = (files.length ? files : ["rows.json"]).map((file) => {
    const rows = read(file),
      votes = new Map(rows.map((r) => [r.id, r.vote]));
    if (votes.size !== rows.length || votes.size !== Object.keys(key).length)
      throw Error("평가 ID 중복 또는 누락");
    return full
      .filter((r) => Object.hasOwn(key, r.id))
      .map((r) => {
        const vote = votes.get(r.id);
        if (
          !["A", "B", "tie"].includes(vote) ||
          !["A", "B"].includes(key[r.id])
        )
          throw Error("평가 누락 " + r.id);
        return {
          ...r,
          result:
            vote === "tie" ? "tie" : key[r.id] === vote ? "first" : "second",
        };
      });
  });
  console.log(
    JSON.stringify(
      {
        scores: raters.map(summarize),
        unanimous:
          raters.length > 1
            ? raters[0].filter((r, i) =>
                raters.every((a) => a[i].result === r.result),
              ).length / raters[0].length
            : null,
      },
      null,
      2,
    ),
  );
}
