import assert from "node:assert/strict";
import { prepareStageTrial, workplaceReport } from "./workplace.mjs";
import { rules } from "../dist/rules/registry.js";

export function prepareRewrites(style) {
  const candidate = rules.translationese.replace(
    "직역·겹말 대신 익숙한 용어로.",
    "주체·상태 살려 겹말만 줄여요.",
  );
  return prepareStageTrial("rewrites", candidate, 400, style);
}
if (import.meta.main) {
  const [mode, trial, dir] = process.argv.slice(2);
  if (mode === "score") {
    const summary = workplaceReport(trial, dir);
    assert.ok(summary.rewrites);
    console.log(JSON.stringify(summary, null, 2));
  } else console.log(await prepareRewrites(mode));
}
