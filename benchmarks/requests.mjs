import assert from "node:assert/strict";
import { prepareBusinessTrial, workplaceReport } from "./workplace.mjs";
import { rules } from "../dist/rules/registry.js";

export function prepareRequests(budget) {
  const candidate = rules.business.replace(
    "요청과 결정을 구분해 정중하게 쓰세요.",
    "높임은 주체에 맞춰, 부탁은 단 한 번만.",
  );
  return prepareBusinessTrial("requests", candidate, budget);
}

if (import.meta.main) {
  const [mode, trial, dir] = process.argv.slice(2);
  if (mode === "score") {
    const report = workplaceReport(trial, dir);
    assert.ok(report.requests);
    console.log(JSON.stringify(report, null, 2));
  } else console.log(await prepareRequests(Number(mode)));
}
