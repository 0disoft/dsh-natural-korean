import assert from "node:assert/strict";
import { prepareStageTrial, workplaceReport } from "./workplace.mjs";
import { rules } from "../dist/rules/registry.js";

export function prepareReports(budget) {
  const candidate = rules.report.replace(
    "독자에 맞게 변경점과 검증 결과, 미결 사항 구분.",
    "각 단계의 주체·상태명·시각을 원문대로 쓰세요.",
  );
  return prepareStageTrial("reports", candidate, budget);
}

if (import.meta.main) {
  const [mode, trial, dir] = process.argv.slice(2);
  if (mode === "score") {
    const report = workplaceReport(trial, dir);
    assert.ok(report.reports);
    console.log(JSON.stringify(report, null, 2));
  } else console.log(await prepareReports(Number(mode)));
}
