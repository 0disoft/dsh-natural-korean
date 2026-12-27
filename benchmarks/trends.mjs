// Keep the candidate first in every blind pair. A positive margin favors it.
import { readFileSync } from "node:fs";
import { readReview, summarize } from "./score.mjs";
import { interval } from "./protocol.mjs";
import { digest } from "./session.mjs";
import { reviewFormat } from "./format-review.mjs";
import { evaluate, regressed } from "./evaluate.mjs";

const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;
const outcome = (value) => (value > 0 ? "win" : value < 0 ? "loss" : "tie");
const value = { first: 1, second: -1, tie: 0 };

// Give each round equal weight, even when the reviewer counts differ.
// Sum exact vote fractions before converting the final mean to a number.
function roundMean(results) {
  let sum = 0n;
  let denominator = 1n;
  for (const { votes, reviewers } of results) {
    sum = sum * BigInt(reviewers) + BigInt(votes) * denominator;
    denominator *= BigInt(reviewers);
  }
  return Number(sum) / Number(denominator * BigInt(results.length));
}

function load(entries) {
  if (!entries.length) throw Error("Missing reviews");
  let signature;
  const rounds = entries.map(({ dir, files }, i) => {
    const { raters, protocol, checksum, key, rows } = readReview(dir, files);
    const meta = protocol.metadata;
    if (
      !checksum ||
      meta.some(
        (m) => (m.round ?? 1) !== i + 1 || (m.rounds ?? 1) !== entries.length,
      )
    )
      throw Error("Missing or out-of-order round");
    const stamp = digest(
      meta.map(
        ({
          provider,
          model,
          host,
          dataset,
          variant,
          prompt,
          plan,
          experiment,
          questions,
        }) => [
          provider,
          model,
          host,
          dataset,
          variant,
          prompt,
          plan?.planId,
          experiment,
          questions,
        ],
      ),
    );
    if (i && stamp !== signature)
      throw Error("Inconsistent repeated conditions");
    signature = stamp;
    const responses = new Map(rows.map((row) => [row.id, row]));
    const data = raters[0].map((row, j) => {
      const { id, source, group } = row;
      const answer = responses.get(id);
      if (row.prompt !== answer.prompt) throw Error("Prompt mismatch");
      const candidate = answer[key[id]],
        other = answer[key[id] === "A" ? "B" : "A"];
      const votes = raters.reduce((sum, rater) => sum + value[rater[j].result], 0);
      const margin = votes / raters.length;
      return {
        id,
        source,
        group,
        votes,
        reviewers: raters.length,
        margin,
        result: margin > 0 ? "first" : margin < 0 ? "second" : "tie",
        regression: regressed(evaluate(row, other), evaluate(row, candidate)),
        formatFlags: reviewFormat(row, candidate),
        unverified: meta.some(
          (m, k) =>
            m.variant === "natural" &&
            protocol.assembly?.[k]?.[id] !== "matched",
        ),
      };
    });
    return { data, meta };
  });
  const ids = digest(rounds[0].data.map((r) => r.id));
  if (rounds.some((r) => digest(r.data.map((x) => x.id)) !== ids))
    throw Error("Questions changed");
  const [first, second] = rounds[0].meta;
  const reference = digest([
    ids,
    first.provider,
    first.model,
    first.host,
    first.variant,
    second.variant,
    second.prompt,
    second.plan?.planId,
  ]);
  const items = rounds[0].data.map(({ id, source, group }, i) => {
    const results = rounds.map((r) => r.data[i]);
    const margins = results.map((r) => r.margin);
    return {
      id,
      source,
      group,
      margins,
      outcomes: margins.map(outcome),
      meanMargin: roundMean(results),
      regressions: results.flatMap((r, j) => (r.regression ? [j + 1] : [])),
      formatFlags: results.map((r) => r.formatFlags),
      unverified: results.flatMap((r, j) => (r.unverified ? [j + 1] : [])),
    };
  });
  return {
    reference,
    items,
    rounds: rounds.map(({ data }, i) => ({
      round: i + 1,
      ...summarize(data),
      ...cluster(data, (r) => r.margin),
    })),
    ...cluster(items, (r) => r.meanMargin),
  };
}
export function cluster(data, metric) {
  const groups = Object.entries(Object.groupBy(data, (r) => r.source));
  // With equal group sizes, aggregate the vote totals before dividing so
  // exact ties stay zero in both the report and the bootstrap samples.
  const width = groups[0]?.[1].length ?? 1;
  const balanced = groups.every(([, rows]) => rows.length === width);
  const values = [];
  const sources = groups.map(([source, rows]) => {
    const total = rows.reduce((sum, row) => sum + metric(row), 0);
    const margin = total / rows.length;
    values.push(balanced ? total : margin);
    return { source, margin };
  });
  const scale = balanced ? width : 1;
  return {
    sources,
    margin: mean(values) / scale,
    margin95: interval(values)?.map((bound) => bound / scale) ?? null,
  };
}
export function trends({ current, previous }) {
  const after = load(current),
    before = previous ? load(previous) : null;
  if (before && before.reference !== after.reference)
    throw Error("Questions, model, host or opponent changed");
  const items = after.items.map((row, i) => {
    const prior = before?.items[i];
    const baseline = prior ? outcome(prior.meanMargin) : row.outcomes[0];
    const final = prior ? outcome(row.meanMargin) : row.outcomes.at(-1);
    const changes =
      prior && prior.margins.length === row.margins.length
        ? row.margins.map((v, j) => v - prior.margins[j])
        : prior
          ? []
          : row.margins;
    return {
      ...row,
      transition: baseline + "->" + final,
      ...(prior
        ? { previous: prior.outcomes, delta: row.meanMargin - prior.meanMargin }
        : {}),
      repeated:
        changes.length < 2
          ? null
          : changes.every((v) => v > 0)
            ? "improvement"
            : changes.every((v) => v < 0)
              ? "decline"
              : changes.every((v) => v === 0)
                ? "tie"
                : "mixed",
    };
  });
  const ids = (fn) => items.filter(fn).map((r) => r.id);
  return {
    ...after,
    items,
    ...(before
      ? {
          previousRounds: before.rounds,
          change: cluster(items, (r) => r.delta),
        }
      : {}),
    newLosses: ids((r) => ["win->loss", "tie->loss"].includes(r.transition)),
    winsToLosses: ids((r) => r.transition === "win->loss"),
    repeatedImprovements: ids((r) => r.repeated === "improvement"),
    repeatedDeclines: ids((r) => r.repeated === "decline"),
    transitions: Object.fromEntries(
      Object.entries(Object.groupBy(items, (r) => r.transition)).map(
        ([k, v]) => [k, v.length],
      ),
    ),
  };
}
if (import.meta.main)
  console.log(
    JSON.stringify(
      trends(JSON.parse(readFileSync(process.argv[2], "utf8"))),
      null,
      2,
    ),
  );
