import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { workplaceReport } from "./workplace.mjs";
import { preparePair } from "./rule-pair.mjs";
import { notices } from "./datasets/notices.mjs";
import { digest } from "./session.mjs";

export async function prepareNotices(budget) {
  assert.ok([280, 400].includes(budget), "Choose 280 or 400");
  const rule = "business",
    style = "business";
  const dir = await preparePair({
    rule,
    candidate:
      "요청과 결정을 구분해 정중하게 쓰세요. 조사·복구·재안내는 원문대로만 쓰세요.",
    split: "notices",
    limit: notices.length,
    document: {
      schemaVersion: 1,
      defaults: { style },
      budget: { maxTokens: budget },
    },
  });
  writeFileSync(
    join(dir, "study.json"),
    JSON.stringify({
      rule,
      style,
      split: "notices",
      budget,
      dataset: digest(notices),
    }),
    { flag: "wx", mode: 0o600 },
  );
  return dir;
}

if (import.meta.main) {
  const [mode, trial, dir] = process.argv.slice(2);
  if (mode === "score") {
    const report = workplaceReport(trial, dir);
    assert.ok(report.notices);
    console.log(JSON.stringify(report, null, 2));
  } else console.log(await prepareNotices(Number(mode)));
}
