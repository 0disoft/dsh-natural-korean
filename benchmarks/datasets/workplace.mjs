import { readFileSync } from "node:fs";
import { z } from "zod";

const text = z.string().trim().min(1);
const item = z.strictObject({
  group: z.enum(["request", "decline", "outage", "inspection"]),
  prompt: text,
  keep: z.array(text).min(1),
});
export function workplaceRows(file, publicRows) {
  const items = z
    .array(item)
    .min(4)
    .parse(JSON.parse(readFileSync(file, "utf8")));
  if (new Set(items.map((r) => r.group)).size !== 4)
    throw Error("Cover all four workplace scenarios");
  const seen = new Set(publicRows.map((row) => row.prompt.trim()));
  return items.map((row, i) => {
    if (
      seen.has(row.prompt) ||
      row.keep.some((value) => !row.prompt.includes(value))
    )
      throw Error(
        "Repeated prompt or missing protected term at row " + (i + 1),
      );
    seen.add(row.prompt);
    const id = "workplace-" + (i + 1);
    return { ...row, id, source: id, split: "workplace" };
  });
}
