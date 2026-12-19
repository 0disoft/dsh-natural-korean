import { full } from "./full.mjs";
import { contrast } from "./contrast.mjs";

// Reuse the reviewed questions without modifying historical dataset hashes.
const explanations = full
  .filter((r) => r.split === "holdout" && r.group === "기술")
  .map((row) => ({
    ...row,
    split: "technical",
    group: "explanation",
    id: "tech-" + row.id,
    source: "tech-" + row.source,
    constraints: {
      ...row.constraints,
      check:
        "원리와 결과를 잇는 조건, 예외의 정확성, 요청한 예시와 독자 수준을 확인하세요.",
    },
  }));
const commands = contrast
  .filter((r) => r.group === "명령")
  .flatMap((row) => {
    const source = "tech-" + row.id;
    const firstLine = row.keep[0];
    return [false, true].map((only) => ({
      ...row,
      split: "technical",
      id: only ? source + "-only" : source,
      source,
      group: only ? "command-only" : "command-explained",
      prompt: only
        ? "설명 없이 다음 명령만 한 줄에 그대로 써 줘.\n" + firstLine
        : row.prompt,
      constraints: { firstLine, commandOnly: only },
    }));
  });
export const technical = [...explanations, ...commands];
