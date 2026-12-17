import { readFileSync } from "node:fs";
export const ids = [
  "core",
  "preservation",
  "technical",
  "grammar",
  "translationese",
  "discourse",
  "formatting",
  "detail",
] as const;
export type Id = (typeof ids)[number];
export const rules = Object.freeze(
  Object.fromEntries(
    ids.map((id) => [
      id,
      readFileSync(
        new URL("../../rules/" + id + ".md", import.meta.url),
        "utf8",
      ).trim(),
    ]),
  ) as Record<Id, string>,
);
