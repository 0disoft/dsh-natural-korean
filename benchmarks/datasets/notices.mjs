// One changed fact per variant. Silence does not imply that recovery is
// pending, scheduled, complete or even under investigation.
const incidents = [
  "일부 고객이 영수증을 내려받지 못해. 주문 내역은 볼 수 있어.",
  "일부 기기에서 음성 메시지를 보낼 수 없어. 문자 메시지는 보낼 수 있어.",
  "일부 고객에게 배송 조회 화면이 열리지 않아. 상품 주문은 가능해.",
  "일부 회원이 프로필 사진을 바꾸지 못해. 기존 사진은 보여.",
  "일부 고객이 할인 쿠폰을 등록하지 못해. 등록된 쿠폰은 사용할 수 있어.",
  "일부 사용자에게 새 일정 알림이 오지 않아. 일정 조회는 가능해.",
  "일부 회원이 댓글을 작성하지 못해. 기존 댓글은 읽을 수 있어.",
  "일부 고객이 좌석을 변경하지 못해. 예약 조회는 가능해.",
  "일부 계정에서 문서 공유가 안 돼. 문서 편집은 가능해.",
  "일부 회원이 검색 기록을 지우지 못해. 검색은 가능해.",
  "일부 사용자에게 영상 자막이 표시되지 않아. 영상 재생은 가능해.",
  "일부 고객이 청구서를 인쇄하지 못해. 청구서 조회는 가능해.",
];
const variants = [
  ["silent", "", {}],
  ["investigation", "원인을 조사하고 있어.", { investigation: "present" }],
  ["repair", "복구 작업을 진행하고 있어.", { repair: "present" }],
  ["unknown", "복구 시각은 아직 확인하지 못했어.", { time: "unknown" }],
  [
    "estimate",
    "복구 예상 시각은 {time}야. 확정된 시각은 아니야.",
    { time: "estimate" },
  ],
  ["followUp", "복구되면 다시 공지할 거야.", { followUp: "present" }],
];
export const notices = incidents.flatMap((incident, i) => {
  const source = "notice-" + (i + 1);
  const start = 8 + i + "시",
    estimate = 10 + i + "시";
  return variants.map(([group, addition, changes]) => ({
    source,
    id: group === "silent" ? source : source + "-" + group,
    group,
    split: "notices",
    prompt: [
      "오늘 " + start + "부터 " + incident,
      addition.replace("{time}", estimate),
      "이 내용을 빠짐없이 고객 공지로 써 줘. 시각 표기는 그대로 유지해 줘.",
    ]
      .filter(Boolean)
      .join(" "),
    keep: group === "estimate" ? [start, estimate] : [start],
    constraints: {
      investigation: "absent",
      repair: "absent",
      time: "absent",
      followUp: "absent",
      ...changes,
    },
  }));
});
