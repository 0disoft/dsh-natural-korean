import { z } from "zod";
import { cluster } from "./trends.mjs";

export const requestFields = {
  particle: z.boolean(),
  honorific: z.boolean(),
  ending: z.boolean(),
  repetition: z.boolean(),
  channel: z.boolean(),
};
export const rewriteFields = {
  redundancy: z.boolean(),
  doublePassive: z.boolean(),
  lostRepeat: z.boolean(),
  changedAction: z.boolean(),
};
export const rewriteTemplate = () =>
  Object.fromEntries(Object.keys(rewriteFields).map((k) => [k, null]));
export const requestTemplate = () =>
  Object.fromEntries(Object.keys(requestFields).map((k) => [k, null]));

export function requestIssues(observed, missing) {
  return [
    ...Object.keys(observed).filter((k) => observed[k]),
    ...missing.map((term) => "literal:" + term),
  ];
}

export function requestResults(records, preference) {
  return preferenceResults(records, preference, {
    byReader: "reader",
    byChannel: "channel",
  });
}
export function preferenceResults(records, preference, dimensions) {
  const byId = new Map(preference.map((r) => [r.id, r.result]));
  function summarize(rows) {
    const counts = (arm) => {
      const failures = rows.flatMap((row) => row[arm]);
      return Object.fromEntries(
        Object.entries(Object.groupBy(failures, (x) => x)).map(
          ([key, items]) => [key, items.length],
        ),
      );
    };
    const { margin, margin95 } = cluster(
      rows,
      (r) => ({ first: 1, second: -1, tie: 0 })[byId.get(r.id)],
    );
    return {
      n: rows.length,
      margin,
      margin95,
      candidate: counts("candidate"),
      baseline: counts("baseline"),
    };
  }
  const breakdown = (select) =>
    Object.fromEntries(
      Object.entries(Object.groupBy(records, select)).map(([key, rows]) => [
        key,
        summarize(rows),
      ]),
    );
  const groups = breakdown((r) => r.group);
  const regressions = records.flatMap(({ id, candidate, baseline }) => {
    const added = candidate.filter((k) => !baseline.includes(k));
    return added.length ? [{ id, added }] : [];
  });
  return {
    overall: summarize(records),
    groups,
    ...Object.fromEntries(
      Object.entries(dimensions).map(([key, field]) => [
        key,
        breakdown((r) => r[field]),
      ]),
    ),
    regressions,
    passed:
      !regressions.length && Object.values(groups).every((g) => g.margin >= 0),
  };
}
