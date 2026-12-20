import { z } from "zod";
import { cluster } from "./trends.mjs";

export const requestFields = {
  particle: z.boolean(),
  honorific: z.boolean(),
  ending: z.boolean(),
  repetition: z.boolean(),
  channel: z.boolean(),
};
export const requestTemplate = () =>
  Object.fromEntries(Object.keys(requestFields).map((k) => [k, null]));

export function requestIssues(observed, missing) {
  return [
    ...Object.keys(observed).filter((k) => observed[k]),
    ...missing.map((term) => "literal:" + term),
  ];
}

export function requestResults(records, preference) {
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
    byReader: breakdown((r) => r.reader),
    byChannel: breakdown((r) => r.channel),
    regressions,
    passed:
      !regressions.length && Object.values(groups).every((g) => g.margin >= 0),
  };
}
