// Each source has three countable attributes. Rotate the underlying relations
// independently of the requested subject and of the order in the answer.
const cases = [
  "푸른서점 열린서점 신간 절판본 예약본",
  "라온농장 다온농장 사과 배추 수박",
  "해솔동 별빛동 가로등 벤치 소화전",
  "물결호 단풍호 승객 선원 구명정",
  "새롬관 이음관 강의실 연구실 휴게실",
  "오전조 오후조 접수건 반려건 보류건",
  "산들역 노을역 매표기 사물함 출입구",
  "금빛숲 은빛숲 참나무 소나무 단풍나무",
  "여울항 모래항 어선 여객선 화물선",
  "별관동 중앙동 프린터 모니터 노트북",
  "다람팀 고래팀 안타 볼넷 삼진",
  "호수공원 강변공원 분수대 자전거거치대 안내판",
  "달빛극장 햇살극장 상영관 매점 발권기",
  "설악목장 지리목장 젖소 양 염소",
  "청솔초 한울초 학급 교사 학생",
  "수요일 목요일 문의 취소 환불",
  "한빛센터 가람센터 상담사 교육생 자원봉사자",
  "나래섬 고운섬 등대 선착장 전망대",
  "서리마을 안개마을 우체통 정류장 약국",
  "초록창고 보라창고 책상 의자 책장",
  "수림원 바람원 온실 연못 화단",
  "잔디구장 흙구장 관중 심판 선수",
  "산호수족관 진주수족관 상어 가오리 해마",
  "봄축제 가을축제 공연 전시 강연",
];

const relation = ["더 적은", "같은", "더 많은"];
export const orderingShort = cases.flatMap((line, i) => {
  const [a, b, ...terms] = line.split(" ");
  const source = "short-" + (i + 1);
  const reverse = !!(i % 2),
    numeric = !!(i & 2);
  const subject = reverse ? b : a;
  const size = 1 + Math.floor(i / 8);
  const facts = terms.map((term, j) => {
    const sign = ((i + j + Math.floor(i / 3)) % 3) - 1;
    const n = 12 + i + j * 7;
    return {
      term,
      rank: 1 + (reverse ? -sign : sign),
      description: numeric
        ? term + " 수 " + (n + sign) + " 대 " + n
        : term + " 수 " + ["적음", "같음", "많음"][sign + 1],
    };
  });
  const base =
    (numeric
      ? a + ", " + b + " 순서로 집계한 결과"
      : a + " 쪽을 " + b + " 쪽과 비교한 결과") +
    "는 다음과 같아. " +
    facts.map((f) => f.description).join(", ") +
    ". " +
    subject +
    " 쪽을 주어로 ";
  const first = i % 3;
  const ordered = [first, (first + 1) % 3, (first + 2) % 3]
    .slice(0, size)
    .map((rank) => facts.find((f) => f.rank === rank));
  return [false, true].map((explicit) => {
    const target = explicit && size > 1 ? ordered.toReversed() : ordered;
    const keep = target.map((f) => f.term);
    const jsonAnswer = !!(i & 4);
    const request =
      size === 1
        ? (explicit
            ? keep[0] + " 수만"
            : "수가 " + relation[first] + " 항목만") +
          " 한 문장으로 비교해 줘. 항목 이름을 그대로 써 줘."
        : (explicit
            ? "다음 목록 순서대로"
            : "수가 " +
              relation[first] +
              " 항목을 먼저 써 줘." +
              (size === 3
                ? " 수가 " +
                  relation[ordered[1].rank] +
                  " 항목은 두 번째에 놓아 줘."
                : "")) +
          " " +
          (size === 2 ? "두" : "세") +
          " 항목을 한 문장으로 비교해 줘. 다음 표현은 그대로 써 줘: " +
          (explicit ? keep : keep.toReversed()).join(", ") +
          ".";
    return {
      id: explicit ? source + "-listed" : source,
      source,
      split: "orderingShort",
      group:
        size === 1
          ? explicit
            ? "named"
            : "single"
          : (explicit ? "listed" : "condition") + size,
      reverse,
      numeric,
      jsonAnswer,
      keep,
      prompt:
        base +
        request +
        (jsonAnswer
          ? ' "answer" 키 하나에 문자열을 담은 JSON 객체만 출력해 줘.'
          : ""),
      constraints: {
        sentences: 1,
        orderedTerms: keep,
        check:
          subject +
          " 기준으로 " +
          target
            .map((f) => f.term + " 수 " + ["적음", "같음", "많음"][f.rank])
            .join(" → ") +
          ". 요청한 항목만 비교.",
      },
    };
  });
});
