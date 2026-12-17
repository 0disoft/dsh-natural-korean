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
// Evaluation only until reviewed on a separate holdout.
export const contextual: Partial<Record<Id, string>> = {
  grammar:
    "문장에서는 조사와 어미로 행동의 주체를 밝히세요. 버튼의 ‘변경 사항 저장’, 표 머리글, 커밋 제목은 문장으로 늘리지 마세요.",
  translationese:
    "‘조치의 수행이 이루어졌다’는 ‘조치했다’로 풀어 쓰세요. ‘승인된 것으로 보인다’처럼 행위자나 확실성이 드러나지 않는 말은 단정하지 마세요.",
  discourse:
    "핵심 답부터 쓰세요. 의례적인 동의, 같은 내용을 되풀이하는 결론, 요청 없는 제안은 생략하세요. 비교를 요청하면 차이와 근거를 짝지어 설명하세요.",
  technical:
    "명령의 옵션과 따옴표, API 대소문자, 로그의 공백과 줄바꿈은 그대로 두세요. 원문 밖에서 오류의 뜻을 설명하고 기존 주석은 보존하세요.",
  commit:
    "저장소의 형식과 접두어를 지키세요. 제목은 ‘세션 만료 처리’처럼 짧게 쓰고 본문에서만 이유와 검증 결과를 밝히세요.",
  report:
    "보고서에서 확인한 결과와 추정은 구분하세요. 상태 표의 ‘확인 중’, ‘검토 완료’는 짧게 유지하세요.",
};
