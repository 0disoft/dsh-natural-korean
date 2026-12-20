import assert from "node:assert/strict";
import { prepareBusinessTrial, workplaceReport } from "./workplace.mjs";

export async function prepareNotices(budget) {
  return prepareBusinessTrial(
    "notices",
    "요청과 결정을 구분해 정중하게 쓰세요. 조사·복구·재안내는 원문대로만 쓰세요.",
    budget,
  );
}

if (import.meta.main) {
  const [mode, trial, dir] = process.argv.slice(2);
  if (mode === "score") {
    const report = workplaceReport(trial, dir);
    assert.ok(report.notices);
    console.log(JSON.stringify(report, null, 2));
  } else console.log(await prepareNotices(Number(mode)));
}
