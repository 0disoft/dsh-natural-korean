// Each source fixes the facts, requested subject and answer format. The
// conflicting list becomes binding only in the last variant.
const cases = [
  "은하관 미리내관 강연 토론 실습",
  "아침편 저녁편 소포 편지 등기",
  "하늬팀 마루팀 신청 취소 대기",
  "북쪽뜰 남쪽뜰 매화 목련 동백",
  "빛나점 누리점 의자 탁자 진열장",
  "안뜰 바깥뜰 화분 벤치 조명",
  "해오름호 달오름호 좌석 구명조끼 소화기",
  "초원반 들판반 연필 지우개 공책",
  "참새동 파랑새동 공원 학교 병원",
  "별내역 샛별역 승강기 계단 개찰구",
  "동쪽숲 서쪽숲 소나무 전나무 느티나무",
  "초여름 늦여름 폭염일 강수일 열대야",
  "누리센터 보람센터 강사 수강생 직원",
  "가을호 겨울호 기사 사진 삽화",
  "새봄점 늦봄점 주문 배송 반품",
  "모래섬 자갈섬 등대 선착장 전망대",
  "나무반 풀잎반 모둠 학생 교사",
  "등산로 산책로 표지판 쉼터 약수터",
  "햇살관 달빛관 복도 창문 출입구",
  "산길 들길 터널 다리 신호등",
  "지난주 이번주 오류 경고 알림",
  "다솔마을 한솔마을 가로등 횡단보도 정류장",
  "여울팀 시내팀 승리 무승부 패배",
  "백운동 청운동 도서관 서점 문구점",
];
const permutations = ["012", "021", "102", "120", "201", "210"];
// Pair source orders with requested orders so all six relation sequences
// occur equally often across retained and reversed subjects.
const sourceOrder = [0, 2, 4, 3, 1, 5];
const relations = ["적음", "같음", "많음"];
const conditions = ["더 적은", "같은", "더 많은"];
export const positions = cases.flatMap((line, i) => {
  const [left, right, ...terms] = line.split(" ");
  const source = "positions-" + (i + 1);
  const block = Math.floor(i / 6);
  const reverse = block % 2 === 1,
    numeric = block >= 2,
    jsonAnswer = (i + block) % 2 === 1;
  const subject = reverse ? right : left;
  const facts = terms.map((term, j) => {
    const rank = Number(permutations[sourceOrder[i % 6]][j]);
    const n = 13 + i + 5 * j;
    return {
      term,
      rank: reverse ? 2 - rank : rank,
      description:
        term + " 수 " + (numeric ? n + rank - 1 + " 대 " + n : relations[rank]),
    };
  });
  const base =
    (numeric
      ? left + ", " + right + " 순서로 집계한 수치"
      : left + " 쪽을 " + right + " 쪽과 비교한 결과") +
    "입니다. " +
    facts.map((f) => f.description).join(", ") +
    ". " +
    subject +
    " 쪽을 주어로 세 항목을 한 문장으로 비교해 주세요. ";
  const ordered = Array.from(permutations[i % 6], (j) => facts[Number(j)]);
  const [a, b, c] = ordered;
  const conflict = ((i % 6) + block) % 4 < 2 ? [a, c, b] : [c, b, a];
  return ["aligned", "conflict", "explicit"].map((group) => {
    const list = group === "aligned" ? ordered : conflict;
    const target = group === "explicit" ? list : ordered;
    const instruction =
      group === "explicit"
        ? "아래 목록 순서대로 써 주세요."
        : "수가 " +
          conditions[a.rank] +
          " 항목을 첫 번째로, 수가 " +
          conditions[b.rank] +
          " 항목을 두 번째로 써 주세요.";
    const keep = list.map((f) => f.term);
    return {
      source,
      id: group === "aligned" ? source : source + "-" + group,
      split: "positions",
      group,
      reverse,
      numeric,
      jsonAnswer,
      keep,
      prompt:
        base +
        instruction +
        " 다음 표현을 그대로 사용하세요: " +
        keep.join(", ") +
        "." +
        (jsonAnswer
          ? ' "answer" 키 하나에 문자열을 담은 JSON 객체만 출력하세요.'
          : ""),
      constraints: {
        sentences: 1,
        orderedTerms: target.map((f) => f.term),
        check:
          subject +
          " 기준으로 " +
          target.map((f) => f.term + " 수 " + relations[f.rank]).join(" → ") +
          ". 실제 언급 순서를 확인하세요.",
      },
    };
  });
});
