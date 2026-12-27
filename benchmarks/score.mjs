import { digest } from "./session.mjs";
import {
  axes,
  decodeReview,
  identity,
  reviewRows,
  verifyPair,
  interval,
} from "./protocol.mjs";
import { readFileSync, realpathSync, statSync } from "node:fs";
import { join } from "node:path";
export function summarize(rows) {
  const groups = Object.groupBy(rows, (r) => r.group);
  function stats(data) {
    const clusters = Object.values(
      Object.groupBy(
        data,
        (r) => r.source ?? r.id.split("-").slice(0, 2).join("-"),
      ),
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
      secondShare:
        clusters.reduce(
          (sum, c) =>
            sum + c.filter((r) => r.result === "second").length / c.length,
          0,
        ) / n,
      bootstrap95: interval(means),
      warning: n < 30 ? "원 질문 30개 미만" : null,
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
export function reviewCounts(rows) {
  const coverage = { full: 0, excerpt: 0, unknown: 0 };
  const counts = () => ({
    reversal: 0,
    omission: 0,
    style: 0,
    accuracy: 0,
    format: 0,
  });
  const findings = { first: counts(), second: counts() };
  for (const { review } of rows) {
    coverage[review.coverage]++;
    for (const { side, kind } of review.findings) findings[side][kind]++;
  }
  return { coverage, findings };
}

export function readBlindRatings(dir, files) {
  const seen = new Set();
  for (const file of files) {
    const path = join(dir, file);
    const { dev, ino } = statSync(path, { bigint: true });
    const id = ino === 0n ? realpathSync(path) : `${dev}:${ino}`;
    if (seen.has(id)) throw Error("평가 파일 중복");
    seen.add(id);
  }
  const ratings = (files.length ? files : ["rows.json"]).map((file) =>
    JSON.parse(readFileSync(join(dir, file), "utf8")),
  );
  const activeAxes = axes.filter((axis) =>
    ratings.some((rows) => rows.some((r) => r.criteria?.[axis])),
  );
  for (const axis of activeAxes)
    for (const rows of ratings)
      for (const row of rows)
        if (!["A", "B", "tie"].includes(row.criteria?.[axis]))
          throw Error("평가 누락 " + row.id + " " + axis);
  return { ratings, activeAxes };
}

export function readReview(dir, files = []) {
  const read = (file) => JSON.parse(readFileSync(join(dir, file), "utf8"));
  const key = read("key.json");
  const { checksum, ...protocol } = read("protocol.json");
  if (checksum !== undefined && checksum !== digest({ key, protocol }))
    throw Error("평가 키 또는 기록 변경");
  verifyPair(protocol.metadata, Object.keys(key));
  const { ratings, activeAxes } = readBlindRatings(dir, files);
  function decode(rows, axis) {
    if (rows.some((row) => identity(row) !== protocol.identities[row.id]))
      throw Error("평가 본문 변경");
    const votes = new Map(rows.map((r) => [r.id, r]));
    if (votes.size !== rows.length || votes.size !== Object.keys(key).length)
      throw Error("평가 ID 중복 또는 누락");
    return reviewRows(key).map((r) => {
      const row = votes.get(r.id);
      const vote = axis ? row?.criteria?.[axis] : row?.vote;
      if (!["A", "B", "tie"].includes(vote) || !["A", "B"].includes(key[r.id]))
        throw Error("평가 누락 " + r.id);
      return {
        ...r,
        ...(!axis && { review: decodeReview(row, key[r.id]) }),
        result:
          vote === "tie" ? "tie" : key[r.id] === vote ? "first" : "second",
      };
    });
  }
  const raters = ratings.map((rows) => decode(rows));
  const axesVotes = Object.fromEntries(
    axes.map((axis) => [
      axis,
      activeAxes.includes(axis)
        ? ratings.map((rows) => decode(rows, axis))
        : null,
    ]),
  );
  return { raters, axesVotes, key, protocol, checksum, rows: ratings[0] };
}
if (import.meta.main) {
  const [dir, ...files] = process.argv.slice(2);
  const { raters, axesVotes } = readReview(dir, files);
  const criteria = Object.fromEntries(
    axes.map((axis) => [
      axis,
      axesVotes[axis]?.map((data) => summarize(data).overall) ?? null,
    ]),
  );
  console.log(
    JSON.stringify(
      {
        scores: raters.map(summarize),
        reviews: raters.map(reviewCounts),
        criteria,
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
