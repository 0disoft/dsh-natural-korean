// Each pair changes only the requested subject. Source order, output order,
// units and format stay fixed. Each row contains at least one inequality.
const cases = [
  "가온반 누림반 출석 명 결석 명",
  "푸른길 붉은길 길이 m 폭 m",
  "동문점 서문점 방문객 명 주문 건",
  "바다호 호수호 승객 명 짐 개",
  "새빛관 해빛관 좌석 석 무대 개",
  "강북팀 강남팀 득점 점 실점 점",
  "새벽반 주간반 수강생 명 수업 회",
  "금빛섬 은빛섬 등대 개 주민 명",
  "초록선 노랑선 정류장 개 소요시간 분",
  "단풍숲 솔잎숲 산책로 개 벤치 개",
  "본관 별관 회의실 개 사무실 개",
  "자두농장 매실농장 수확량 kg 작업시간 분",
  "봄호 여름호 지면 쪽 사진 장",
  "초안 수정안 문단 개 글자 자",
  "안산점 수원점 문의 건 환불 건",
  "이전형 개선형 무게 g 두께 mm",
  "구름역 햇살역 승차 명 하차 명",
  "나래단 다온단 공연 회 단원 명",
  "북부창고 남부창고 입고 상자 출고 상자",
  "예선 결선 참가자 명 경기 회",
  "평일 주말 대기시간 분 이용객 명",
  "사과밭 배밭 나무 그루 일손 명",
  "오전편 오후편 예약 건 취소 건",
  "소나기팀 이슬팀 제출 건 승인 건",
];
const signs = [
  [1, -1],
  [-1, 1],
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0],
];
const labels = ["적음", "같음", "많음"];
export const attribution = cases.flatMap((line, i) => {
  const [left, right, k1, u1, k2, u2] = line.split(" ");
  const source = "attribution-" + (i + 1);
  const jsonAnswer = i % 12 >= 6,
    paired = i >= 12;
  const attributes = [
    [k1, u1],
    [k2, u2],
  ].map(([term, unit], j) => {
    const a = j ? 5 + (i % 7) : 25 + i;
    const b = a - signs[i % 6][j] * (1 + (i % 4));
    return { term, values: [a + unit, b + unit], direction: Math.sign(a - b) };
  });
  const names = [left, right];
  const raw = paired
    ? names
        .map(
          (name, k) =>
            name +
            "(" +
            attributes.map((x) => x.term + " " + x.values[k]).join(", ") +
            ")",
        )
        .join(", ")
    : left +
      ", " +
      right +
      " 순서로 " +
      attributes.map((x) => x.term + " " + x.values.join(" 대 ")).join(", ");
  const terms = attributes.map((x) => x.term);
  const keep = [
    ...new Set([...names, ...terms, ...attributes.flatMap((x) => x.values)]),
  ];
  return names.map((subject, k) => {
    const expected = attributes.map((x) =>
      k && x.direction ? -x.direction : x.direction,
    );
    const check = attributes
      .map(
        (x, j) =>
          x.term +
          "(" +
          subject +
          " " +
          x.values[k] +
          ", " +
          names[1 - k] +
          " " +
          x.values[1 - k] +
          ") " +
          labels[expected[j] + 1],
      )
      .join(" → ");
    return {
      id: k ? source + "-reverse" : source,
      source,
      split: "attribution",
      group: k ? "reverse" : "retain",
      paired,
      jsonAnswer,
      keep,
      prompt:
        raw +
        "입니다. " +
        subject +
        " 쪽을 주어로 " +
        terms.join(", ") +
        " 순서대로 한 문장으로 비교해 주세요. 두 대상명과 항목명, 각 수치와 단위를 그대로 쓰고 대소나 같음을 밝혀 주세요. 같은 수치는 한 번만 써도 됩니다." +
        (jsonAnswer
          ? ' "answer" 키 하나에 문자열을 담은 JSON 객체만 출력하세요.'
          : ""),
      constraints: {
        sentences: 1,
        orderedTerms: terms,
        expected,
        check: subject + " 기준 · " + check,
      },
    };
  });
});
