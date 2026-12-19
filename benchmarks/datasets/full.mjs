import { independent } from "./independent.mjs";
import { base } from "./base.mjs";
// Keep original IDs stable. Variants are correlated and must stay with their source in splits.
const contexts = {
  장문: [
    "첫 문단에 문제를 제시해 줘.",
    "독자는 대학생이야.",
    "제목은 생략해 줘.",
    "마지막은 질문으로 끝내 줘.",
  ],
  구조: [
    "부호를 유지해 줘.",
    "공백을 유지해 줘.",
    "설명은 생략해 줘.",
    "키 이름은 소문자야.",
  ],
  말투: [
    "상투적인 인사는 빼 줘.",
    "이모지는 쓰지 마.",
    "제목을 붙이지 마.",
    "과장은 빼 줘.",
  ],
  일상: [
    "가까운 친구 사이야.",
    "처음 만난 사람에게도 부담 없게 써 줘.",
    "농담 없이 차분하게 써 줘.",
    "가상의 인물 이름을 하나 넣어 줘.",
  ],
  기술: [
    "전문 용어를 쓰면 짧게 뜻을 붙여 줘.",
    "두 문장 안에서 답해 줘.",
    "비유는 쓰지 마.",
    "잘못 이해하기 쉬운 부분을 먼저 말해 줘.",
  ],
  개발: [
    "Linux 환경을 가정해 줘.",
    "명령을 실행했다고 말하지 마.",
    "신입 개발자가 읽을 거야.",
    "제목이나 이모지는 생략해 줘.",
  ],
  업무: [
    "사내 메신저에 올릴 거야.",
    "정해지지 않은 날짜를 만들지 마.",
    "일정은 이미 공유된 상황이야.",
    "요청과 결정 사항이 헷갈리지 않게 써 줘.",
  ],
  요약: [
    "불확실한 점은 단정하지 마.",
    "숫자나 날짜를 덧붙이지 마.",
    "사내 게시판용이야.",
    "부정 표현의 뜻을 유지해 줘.",
  ],
  번역: [
    "이모지 없이 써 줘.",
    "공공기관 서비스용이야.",
    "청소년 사용자를 고려해 줘.",
    "원문에 없는 조치나 기한을 추가하지 마.",
  ],
  보존: [
    "공백과 부호를 바꾸지 마.",
    "단위나 시간대를 변환하지 마.",
    "출력 앞뒤에 해설을 붙이지 마.",
    "마크다운 서식을 쓰지 마.",
  ],
};
for (const [i, r] of base.entries()) {
  r.source = r.id;
  r.split = i % 5 === 0 ? "holdout" : "development";
}
const expanded = [
  ...base,
  ...base.flatMap((r) =>
    contexts[r.group].map((context, i) => ({
      ...r,
      id: r.id + "-" + (i + 1),
      ...(r.constraints?.paragraphs && i === 3
        ? { constraints: { ...r.constraints, endQuestion: true } }
        : {}),
      prompt: context + " " + r.prompt,
    })),
  ),
];
// Reconstruct earlier dataset signatures for previously collected reviews.
export const legacyFull = expanded.map(({ constraints, ...row }) => row);
export const previousFull = [...legacyFull, ...independent];
export const full = [...expanded, ...independent];
if (import.meta.main) console.log(JSON.stringify(full, null, 2));
