import { receipt } from "../v1/history.js";
import type { inspect, Plan } from "../v1/planner.js";

const modes = ["summary", "detail", "cost", "sources"] as const;
type Mode = (typeof modes)[number];
export const diagnosticHint = modes.join(" | ");

export function diagnosticMode(input: string) {
  const value = input.trim() || "summary";
  return modes.find((mode) => mode === value);
}

const reasons: Record<string, string> = {
  selected: "적용",
  budget: "예산 부족",
  off: "해제",
  style: "유형",
  mode: "분량",
  dependency: "선행 규칙",
  conflict: "충돌",
};

function sourceLines(plan: Plan) {
  return Object.entries(plan.trace).map(([key, steps]) => {
    const path = steps
      .map((step) =>
        step.startsWith("clear:") ? "상속 해제 (" + step.slice(6) + ")" : step,
      )
      .join(" → ");
    const cleared = plan.sources[key] === undefined ? " · 현재 해제됨" : "";
    return key + " · " + path + cleared;
  });
}

export function formatDiagnostic(
  mode: Mode,
  plan: Plan,
  status: ReturnType<typeof inspect>["status"],
  error: string,
  mismatchReason?: ReturnType<typeof inspect>["mismatchReason"],
) {
  const lines = [
    error,
    {
      assembled: "조립 확인",
      disabled: "꺼짐",
      invalid: "오류",
      mismatch: "누락 또는 변경",
      preview: "미리보기",
    }[status],
    status === "mismatch" &&
      mismatchReason &&
      {
        missing:
          "한국어 지침이 없습니다. 현재 프리셋에서 전체 시스템 프롬프트를 교체하는지 확인하세요.",
        duplicate:
          "한국어 지침이 여러 번 들어갔습니다. 플러그인 중복 등록을 확인하세요.",
        changed:
          "한국어 지침 내용이 달라졌습니다. 시스템 지침을 편집하는 설정을 확인하세요.",
      }[mismatchReason],
    "실제 전달 확인 불가",
    !plan.errors.length && "계획 " + receipt(plan).planId.slice(0, 16),
    "rev " + plan.revision + " · " + plan.used + "/" + plan.budget,
    plan.costBasis,
    "활성 규칙 " + plan.active.length + "개",
  ];
  if (plan.glossaryUsage) {
    const { included, total } = plan.glossaryUsage;
    lines.push(
      "용어집 " +
        included +
        "/" +
        total +
        "개 적용 · 예산 부족으로 " +
        (total - included) +
        "개 생략",
    );
  }
  if (mode === "detail" || mode === "sources")
    for (const line of sourceLines(plan)) lines.push(line);
  if (mode === "detail" || mode === "cost")
    for (const d of plan.decisions)
      lines.push(d.id + " · " + reasons[d.reason] + " · " + d.cost);
  if (mode === "summary") lines.push("상세 detail · 비용 cost · 출처 sources");
  return lines.filter(Boolean).join("\n");
}
