export const presets = {
  tone: {
    자동: "",
    해요체: "해요체로 통일하세요.",
    합니다체: "합니다체로 통일하세요.",
    반말: "편안한 반말로 통일하세요.",
  },
  length: {
    자동: "",
    간결하게: "핵심과 필요한 조건만 짧게 답하세요.",
    자세하게: "이유와 구체적인 예를 덧붙이세요.",
  },
  style: {
    일반: "",
    리뷰: "코드 리뷰에서는 영향이 큰 문제부터 짚으세요.",
    커밋: "요청한 커밋 메시지나 PR 본문만 쓰세요.",
    오류: "오류 원문과 해설을 구분하세요.",
    보고: "확인 중과 완료를 구분하세요.",
    개발: "초보자에겐 원리와 예 하나, 숙련자에겐 조건과 예외.",
    업무: "업무 목적부터. 요청자와 수신자, 검토와 완료를 구분하고 일정과 담당자는 원문대로.",
    글쓰기: "글의 독자와 장르에 맞게 어휘와 문장 길이를 조절하세요.",
  },
  format: {
    기본: "",
    최소: "별도 요청이 없으면 서식 없이 문장으로 쓰세요.",
    적극적: "지정 형식 우선. 필요시 소제목·목록 사용.",
  },
  emoji: {
    자동: "",
    금지: "이모지는 쓰지 마세요.",
    허용: "분위기에 맞으면 이모지를 써도 됩니다.",
  },
};
export type Key = keyof typeof presets;
export const keys = Object.keys(presets) as Key[];
export function preference(key: Key, value: unknown) {
  const choices: Record<string, string> = presets[key];
  return typeof value === "string" && Object.hasOwn(choices, value)
    ? choices[value]
    : "";
}
