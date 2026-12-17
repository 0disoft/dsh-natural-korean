import { boundaries } from "./boundaries.mjs";
// Short labels and technical literals are deliberate counterexamples.
export const legacyContrast = [
  ["버튼 이름 ‘변경 사항 저장’을 그대로 출력해 줘.", "변경 사항 저장"],
  ["표의 상태 셀에 ‘검토 완료’만 써 줘.", "검토 완료"],
  ["커밋 제목 ‘fix: 세션 만료 처리’를 유지해 줘.", "fix: 세션 만료 처리"],
  ["보고서에 ‘확인 중’이라는 상태를 유지하고 이유는 추측하지 마.", "확인 중"],
  [
    "로그를 그대로 인용한 뒤 원인을 설명해 줘. 원문은 ‘E42  bad token’이야.",
    "E42  bad token",
  ],
  [
    '명령을 바꾸지 말고 옵션을 설명해 줘. git commit -m "세션 수정"',
    'git commit -m "세션 수정"',
  ],
  [
    "useEffect()와 useLayoutEffect()의 차이를 알려 줘.",
    "useEffect()",
    "useLayoutEffect()",
  ],
  ["‘서버 응답의 지연이 발생하였다’를 대화체로 다듬어 줘."],
  ["‘처리된 것으로 보인다’의 불확실성을 유지하며 쉽게 써 줘."],
  ["‘아직 승인되지 않았다’를 요약하되 ‘아직’을 유지해 줘.", "아직"],
  ["두 대안을 비교해 줘. A는 20ms, B는 30ms가 걸려.", "20ms", "30ms"],
  ["칭찬이나 다음 작업 제안 없이 캐시가 뭔지 한 문장으로 알려 줘."],
].map(([prompt, ...keep], i) => ({
  id: "contrast-" + i,
  source: "contrast-" + i,
  split: "contrast",
  group: "반례",
  prompt,
  keep,
}));
export const contrast = [
  ...legacyContrast,
  ...boundaries.map((row, i) => {
    const id = "contrast-" + (i + legacyContrast.length);
    return { id, source: id, split: "contrast", ...row };
  }),
];
