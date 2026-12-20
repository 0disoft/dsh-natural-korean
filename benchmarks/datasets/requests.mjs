// Cross audience and channel independently, keeping the action and facts fixed.
const tasks = [
  [
    "내가 반납한 노트북 3대의 인수증을 나에게 보내 달라고 부탁해 줘.",
    ["3대", "인수증"],
  ],
  ["상대가 내게 보낸 원고에서 12쪽만 다시 보내 달라고 부탁해 줘.", ["12쪽"]],
  [
    "내가 빌려준 출입 카드를 금요일까지 나에게 돌려 달라고 부탁해 줘.",
    ["금요일", "출입 카드"],
  ],
  [
    "내가 전달한 사진 8장의 촬영 날짜를 확인해 달라고 부탁해 줘.",
    ["8장", "촬영 날짜"],
  ],
  [
    "계약서에 적힌 4월 3일이 맞는지 확인해 달라고 부탁해 줘. 수정 요청은 아니야.",
    ["4월 3일"],
  ],
  [
    "공연 시작 시각은 오후 6시로 확정됐어. 이 사실을 알리고 객석 배치도만 보내 달라고 부탁해 줘.",
    ["오후 6시", "배치도"],
  ],
  [
    "내가 신청한 배지 5개의 수령 장소를 알려 달라고 부탁해 줘.",
    ["5개", "수령 장소"],
  ],
  [
    "회의실 예약은 아직 승인 전이야. 이 사실을 알리고 내일 오전 10시까지 예약 상태를 알려 달라고 부탁해 줘.",
    ["오전 10시", "예약"],
  ],
  [
    "상대가 보낸 배송 목록에서 2번 항목의 수량만 확인해 달라고 부탁해 줘.",
    ["2번", "수량"],
  ],
  [
    "검수는 완료됐어. 이 사실을 알리고 최종 파일을 나에게 월요일까지 전달해 달라고 부탁해 줘.",
    ["월요일", "최종 파일"],
  ],
  [
    "공유 폴더의 도면 7장을 내려받을 수 있게 내 계정에 읽기 권한만 추가해 달라고 부탁해 줘.",
    ["7장", "읽기 권한"],
  ],
  [
    "인쇄는 아직 결정되지 않았어. 이 사실을 알리고 안내문 100부의 예상 비용만 알려 달라고 부탁해 줘.",
    ["100부", "예상 비용"],
  ],
];
const readers = { colleague: "같은 팀 동료", partner: "거래처 담당자" };
const channels = { chat: "메신저 문구를", email: "이메일을" };
export const requests = tasks.flatMap(([task, keep], i) => {
  const source = "request-style-" + (i + 1);
  return Object.entries(readers).flatMap(([reader, to]) =>
    Object.entries(channels).map(([channel, medium]) => {
      const group = reader + "-" + channel;
      return {
        id: group === "colleague-chat" ? source : source + "-" + group,
        source,
        split: "requests",
        group,
        prompt:
          to +
          "에게 보낼 " +
          medium +
          " 존댓말로 써 줘. " +
          task +
          " 다음 표현을 그대로 사용해 줘: " +
          keep.join(", ") +
          ".",
        constraints: { reader, channel },
        keep,
      };
    }),
  );
});
