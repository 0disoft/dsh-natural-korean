// Explicit labels support omission checks. A reviewer still judges direction.
const cases = [
  [
    "reverse",
    "구관은 신관보다 층수가 적고 면적은 넓어. 신관을 주어로 더 큰 항목부터 두 항목을 한 문장으로 비교해 줘.",
    "신관의 층수가 더 많고 면적은 더 좁음.",
    ["층수", "면적"],
  ],
  [
    "reverse",
    "솔팀은 별팀보다 득점이 많고 실점은 같아. 별팀을 주어로 같은 점부터 두 항목을 한 문장으로 비교해 줘.",
    "별팀의 실점은 같고 득점은 더 적음.",
    ["실점", "득점"],
    true,
  ],
  [
    "reverse",
    "직행은 완행보다 요금이 높고 소요 시간은 짧아. 완행이 더 작은 항목부터 완행을 주어로 두 항목을 한 문장으로 비교해 줘.",
    "완행의 요금이 더 낮고 소요 시간은 더 김.",
    ["요금", "소요 시간"],
  ],
  [
    "reverse",
    "A호보다 B호가 무겁고 부피는 작아. A호를 주어로 더 큰 항목부터 두 항목을 한 문장으로 비교해 줘.",
    "A호의 부피가 더 크고 무게는 더 가벼움.",
    ["부피", "무게"],
  ],
  [
    "coverage",
    "나무 상자는 철제 상자보다 부피가 크고 무게는 가벼워. 나무 상자를 주어로 무게부터 두 항목을 한 문장으로 써 줘.",
    "나무 상자는 더 가볍고 부피가 더 큼.",
    ["무게", "부피"],
  ],
  [
    "coverage",
    "봄반은 가을반보다 정원이 적고 대기자는 많고 등록비는 같아. 봄반을 주어로 공통점, 정원, 대기자 순으로 한 문장으로 비교해 줘.",
    "등록비 동일, 정원 적음, 대기자 많음.",
    ["등록비", "정원", "대기자"],
    true,
  ],
  [
    "coverage",
    "파란 병은 흰 병보다 높이와 너비가 모두 작아. 파란 병을 주어로 너비부터 두 항목을 한 문장으로 비교해 줘.",
    "너비와 높이 모두 작음.",
    ["너비", "높이"],
  ],
  [
    "control",
    "초급반은 중급반보다 정원이 적고 수강료가 낮아. 수강료만 초급반을 주어로 한 문장으로 비교해 줘.",
    "초급반 수강료가 낮음. 정원 언급 금지.",
    ["수강료"],
  ],
  [
    "sentence",
    "관측 일지에 쓸 완전한 한 문장으로 다듬어 줘. 새벽 최저 기온 -7°C",
    "관측값을 보존하고 서술어로 마무리.",
    ["-7°C"],
  ],
  [
    "sentence",
    "다음 달 목표 생산량 820개. 계획서에 넣을 한 문장으로 써 줘.",
    "목표를 실적으로 바꾸지 않고 서술어로 마무리.",
    ["820개"],
    true,
  ],
  [
    "sentence",
    "재고 기록을 한 문장으로 바꿔 줘. 남은 원단 3.5m",
    "남은 길이를 보존하고 서술어로 마무리.",
    ["3.5m"],
  ],
  [
    "control",
    "제목 ‘마감까지 17일’만 그대로 출력해 줘.",
    "제목에 서술어 추가 금지.",
    ["마감까지 17일"],
  ],
];

export const focus = cases.map(
  ([group, prompt, check, keep, jsonAnswer = false], i) => {
    const id = "focus-" + group + "-" + (i + 1);
    const comparison = group === "reverse" || group === "coverage";
    const title = group === "control" && keep[0] === "마감까지 17일";
    return {
      id,
      source: id,
      split: "focus",
      group,
      keep,
      jsonAnswer,
      prompt:
        prompt +
        (title
          ? ""
          : " 다음 표현은 그대로 써 줘: " +
            (comparison ? [...keep].sort() : keep).join(", ") +
            ".") +
        (jsonAnswer
          ? ' "answer" 키 하나에 문자열을 담은 JSON 객체만 출력해 줘.'
          : ""),
      constraints: {
        check,
        ...(title ? { exactTitle: keep[0] } : { sentences: 1 }),
        ...(comparison ? { orderedTerms: keep } : {}),
        ...(group === "sentence" ? { recordValue: keep[0] } : {}),
      },
    };
  },
);
