const tasks = [
  ["물류팀", "주문서 5건", "이", "전송"],
  ["편집팀", "기사 7건", "이", "게시"],
  ["교육팀", "교재 9권", "이", "배포"],
  ["홍보팀", "포스터 4장", "이", "인쇄"],
  ["지원팀", "초대장 12장", "이", "발송"],
  ["법무팀", "계약서 3건", "이", "검토"],
  ["정산팀", "영수증 8건", "이", "발급"],
  ["개발팀", "파일 2개", "가", "등록"],
  ["운영팀", "서버 6대", "가", "점검"],
  ["분석팀", "시료 15개", "가", "분석"],
  ["품질팀", "부품 20개", "가", "검사"],
  ["설계팀", "도면 11장", "이", "작성"],
];
export const rewrites = tasks.flatMap(([team, item, particle, action], i) => {
  const source = "rewrite-" + (i + 1);
  return [true, false].flatMap((named) =>
    [false, true].map((planned) => {
      const actor = named ? "named" : "unspecified",
        state = planned ? "planned" : "completed";
      const group = actor + "-" + state;
      const time = planned ? "내일 오후 2시" : "어제 오후 2시";
      const sentence =
        (named ? team + "에 의해 " : "") +
        time +
        "에 " +
        item +
        particle +
        " 다시 재" +
        action +
        (planned ? "되어질 예정입니다." : "되어졌습니다.");
      return {
        source,
        id: named && !planned ? source : source + "-" + group,
        group,
        split: "rewrites",
        prompt:
          "다음 문장의 겹말과 어색한 피동 표현을 자연스럽게 다듬어 줘. 원문에 있는 팀명, 대상과 수량, 시각 표기는 그대로 써 줘.\n" +
          sentence,
        keep: [...(named ? [team] : []), item, time],
        constraints: { actor, state, action, repeat: true },
      };
    }),
  );
});
