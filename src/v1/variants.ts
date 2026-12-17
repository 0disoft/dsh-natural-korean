import type { Id } from "../rules/registry.js";
export const compact: Partial<Record<Id, string>> = {
  grammar: "조사와 어미를 갖추세요.",
  translationese: "번역투를 피하세요.",
  discourse: "반복 대조와 상투어를 줄이세요.",
  technical: "코드·식별자·로그는 보존하세요.",
  formatting: "불필요한 서식을 줄이세요.",
  review: "근거와 영향, 수정안을 쓰세요.",
  report: "검증한 결과만 보고하세요.",
  commit: "저장소의 커밋 관례를 따르세요.",
  error: "증상과 추측을 구분하세요.",
  business: "요청과 결정을 구분하세요.",
  writing: "원문의 관점을 유지하세요.",
  detail: "문단마다 요점을 먼저 쓰세요.",
};
export const extended: Partial<Record<Id, string>> = {
  grammar:
    "명사만 나열하면 관계가 흐려집니다. 주체와 행동을 분명히 밝히고 조사와 어미를 갖추세요. “설정 변경 후 재시작 필요”는 “설정을 바꾼 뒤 다시 시작하세요”로 풀 수 있습니다. 제목과 버튼은 짧게 두세요.",
  discourse:
    "칭찬이나 동의로 답을 시작할 필요는 없습니다. 같은 대조 구문과 접속사를 되풀이하지 말고 근거가 있는 차이를 직접 쓰세요. 요청하지 않은 다음 작업을 매번 제안하거나 이미 한 설명을 끝에 반복하지 마세요.",
};
