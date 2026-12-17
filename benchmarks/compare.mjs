import { full } from "./datasets/full.mjs";
import { readFileSync } from "node:fs";
import { base } from "./datasets/base.mjs";
import { evaluate } from "./evaluate.mjs";
export function compare(dataset, answers) {
  const results = dataset.map((r) => evaluate(r, answers[r.id]));
  return {
    n: results.length,
    missing: results.filter((r) => r.missing.length).length,
    invalid: results.filter((r) => !r.valid || r.contradictions.length).length,
    signals: results.reduce((n, r) => n + r.signals, 0),
  };
}
if (import.meta.main)
  for (const file of process.argv.slice(2).filter((f) => f !== "--full"))
    console.log(
      file,
      compare(
        process.argv.includes("--full") ? full : base,
        JSON.parse(readFileSync(file, "utf8")),
      ),
    );
