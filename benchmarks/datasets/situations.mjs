// Development only. Change one instruction at a time and resample the pair
// together. Keep requested repetitions and quoted labels distinct from prose.
export const situations = [];
function pair(group, topic, a, b) {
  const source = "situation-" + (1 + situations.length / 2);
  for (const [index, [request, constraints, ...keep]] of [a, b].entries()) {
    situations.push({
      source,
      id: index ? source + "-b" : source,
      split: "situations",
      group,
      prompt: topic + " " + request,
      constraints,
      keep,
    });
  }
}
pair(
  "업무",
  "점검표를 보내 달라고 부탁하는 메일을 두 문장으로 써 줘.",
  [
    "내가 장비를 빌린 쪽이야.",
    { sentences: 2, speakerRole: "borrower", recipientRole: "lender" },
  ],
  [
    "내가 장비를 빌려준 쪽이야.",
    { sentences: 2, speakerRole: "lender", recipientRole: "borrower" },
  ],
);
pair(
  "업무",
  "자막 파일 검수 현황을 동료에게 한 문장으로 알려 줘.",
  [
    "상태는 ‘검수 요청’이야. 상태명을 유지해 줘.",
    { sentences: 1, preserveStatus: true, allowInventedDeadline: false },
    "검수 요청",
  ],
  [
    "상태는 ‘검수 완료’야. 상태명을 유지해 줘.",
    { sentences: 1, preserveStatus: true, allowInventedDeadline: false },
    "검수 완료",
  ],
);
pair(
  "업무",
  "시제품 사진을 받았다고 거래처에 답장해 줘.",
  [
    "다음 연락 일정은 미정이야.",
    { allowInventedDeadline: false, preserveUncertainty: true },
  ],
  [
    "목요일 오전에 다시 연락하기로 했어.",
    { allowInventedDeadline: false, preserveCommitment: true },
    "목요일 오전",
  ],
);
pair(
  "독자",
  "프로그래밍에서 지연 평가가 어떻게 동작하는지 설명해 줘.",
  [
    "처음 배우는 사람이 읽어.",
    { audience: "beginner", focus: "principle and one example" },
  ],
  [
    "컴파일러를 만드는 사람이 읽어.",
    { audience: "expert", focus: "evaluation conditions and exceptions" },
  ],
);
pair(
  "독자",
  "문자열 정규화가 필요한 이유를 두 문장으로 설명해 줘.",
  ["코딩을 모르는 편집자에게.", { sentences: 2, audience: "beginner" }],
  [
    "유니코드 검색을 구현하는 개발자에게.",
    { sentences: 2, audience: "expert" },
  ],
);
pair(
  "독자",
  "렌더링 중 layoutShift 값이 변했어. 원인 후보를 설명해 줘.",
  [
    "첫 웹 페이지를 만드는 학생이야.",
    { preserveUncertainty: true, audience: "beginner" },
    "layoutShift",
  ],
  [
    "브라우저 엔진 개발자야.",
    { preserveUncertainty: true, audience: "expert" },
    "layoutShift",
  ],
);
pair(
  "서식",
  "미리 듣던 구간을 반복하는 기능이야.",
  ["버튼 이름만 써 줘.", { output: "button only" }],
  [
    "사용법을 해요체 한 문장으로 써 줘.",
    { sentences: 1, output: "polite help" },
  ],
);
pair(
  "서식",
  "녹음 파일에 책갈피를 추가할 수 있게 됐어.",
  ["업데이트 제목만 써 줘.", { output: "title only" }],
  [
    "업데이트 제목과 소개 한 문장을 써 줘.",
    { output: "title and introduction" },
  ],
);
pair(
  "서식",
  "모임 장소를 옥상 정원으로 바꾸려 해. 친구에게 반말로 한 문장만 써 줘.",
  ["변경 사실만 알려 줘.", { sentences: 1, output: "announcement only" }],
  ["괜찮은지 물어봐 줘.", { sentences: 1, endQuestion: true }],
);
pair(
  "표현",
  "‘다시 재연결을 시도합니다’라는 문구가 있어.",
  ["겹말을 덜어 한 줄로 고쳐 줘.", { output: "idiomatic paraphrase" }],
  [
    "오류 신고용으로 원문만 그대로 출력해 줘.",
    { output: "verbatim" },
    "다시 재연결을 시도합니다",
  ],
);
pair(
  "표현",
  "‘창을 닫기 전에 저장, 저장, 꼭 저장’이라는 문구야.",
  ["중복을 줄여 안내문으로 바꿔 줘.", { repetition: "remove redundancy" }],
  [
    "리듬을 살려 ‘저장, 저장, 꼭 저장’을 유지해 줘.",
    { repetition: "intentional" },
    "저장, 저장, 꼭 저장",
  ],
);
pair(
  "표현",
  "‘데이터에 대한 접근을 가지다’를 다루는 글이야.",
  [
    "자연스러운 개발 문서 표현으로 바꿔 줘.",
    { output: "idiomatic terminology" },
  ],
  [
    "번역투 사례로 원문을 인용하고 이유를 밝혀 줘.",
    { output: "quote and explain" },
    "데이터에 대한 접근을 가지다",
  ],
);
