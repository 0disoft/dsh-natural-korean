import { readFileSync } from "node:fs";
import { join } from "node:path";
import { experiments } from "./ablation.mjs";
import { technical } from "./datasets/technical.mjs";
import { preparePair } from "./rule-pair.mjs";
import { readReview } from "./score.mjs";
import { digest } from "./session.mjs";
import { reviewFormat } from "./format-review.mjs";

export const candidates = {
  default: {
    rule: "discourse",
    candidate:
      "설명 요청엔 원리와 조건 연결. 명령만 요청 시 원문만. 필수만 묻고 상투어·과장·군말·억지 반복 대조 생략.",
  },
  development: {
    rule: "technical",
    candidate:
      "API·식별자·경로·로그·주석 보존. 명령만 요청하면 원문만. 설명엔 예시와 예외.",
  },
  detailed: {
    rule: "detail",
    candidate:
      "문단별 요점부터. 초보자에겐 용어 풀이, 숙련자에겐 예외부터. 설명은 조건·원인·결과를 예로 연결. 예외가 있으면 단정하지 마세요. 명령만 원하면 원문만. 비교 기준과 단위 일치. 추정·예시는 사실과 구분. 성능은 측정 조건과 변화량 명시. 없는 수치 금지.",
  },
};
export function prepareTechnical(preset) {
  if (!Object.hasOwn(candidates, preset))
    throw Error("Choose default, development or detailed");
  const { config } = experiments("technical", "deepseek-flash", preset).all;
  return preparePair({
    ...candidates[preset],
    split: "technical",
    limit: technical.length,
    document: {
      ...config,
      experiment: { ...config.experiment, dataset: digest(technical) },
    },
  });
}

// One locked full review, candidate first. Never promote a rule automatically.
export function technicalReport(trial, dir, file) {
  const receipts = JSON.parse(
    readFileSync(join(trial, "receipts.json"), "utf8"),
  );
  const plan = JSON.parse(readFileSync(join(trial, "plan.json"), "utf8"));
  const { protocol, key, rows, raters, checksum } = readReview(dir, [file]);
  const { metadata, assembly } = protocol;
  if (
    !checksum ||
    metadata[0].dataset !== digest(technical) ||
    metadata[0].model !== plan.model ||
    metadata[0].provider !== plan.provider ||
    metadata.some((m) => m.variant !== "natural" || (m.rounds ?? 1) !== 1) ||
    metadata[0].plan?.planId !== receipts.candidate.planId ||
    metadata[1].plan?.planId !== receipts.baseline.planId
  )
    throw Error(
      "Expected the technical candidate first and its matching baseline",
    );
  const byId = new Map(rows.map((r) => [r.id, r]));
  const wins = [],
    losses = [],
    unverified = [],
    incomplete = [];
  const controls = {};
  for (const row of raters[0]) {
    const { id, group, result, review } = row;
    const answers = byId.get(id);
    if (answers.prompt !== row.prompt) throw Error("Prompt mismatch");
    if (review.coverage !== "full") incomplete.push(id);
    if ([0, 1].some((i) => assembly?.[i]?.[id] !== "matched"))
      unverified.push(id);
    if (group === "explanation") {
      if (result === "first") wins.push(id);
      if (result === "second") losses.push(id);
    } else {
      const check = (controls[group] ??= {
        total: 0,
        candidateFailures: [],
        baselineFailures: [],
      });
      check.total++;
      const side = key[id];
      if (reviewFormat(row, answers[side]).length)
        check.candidateFailures.push(id);
      if (reviewFormat(row, answers[side === "A" ? "B" : "A"]).length)
        check.baselineFailures.push(id);
    }
  }
  const total = technical.filter((r) => r.group === "explanation").length;
  return {
    explanations: {
      wins,
      losses,
      ties: total - wins.length - losses.length,
      net: (wins.length - losses.length) / total,
    },
    controls,
    incomplete,
    unverified,
    eligible:
      !incomplete.length &&
      !unverified.length &&
      wins.length > losses.length &&
      Object.values(controls).every((c) => !c.candidateFailures.length),
  };
}
if (import.meta.main) {
  const [mode, a, b, c] = process.argv.slice(2);
  if (mode === "report")
    console.log(JSON.stringify(technicalReport(a, b, c), null, 2));
  else console.log(await prepareTechnical(mode));
}
