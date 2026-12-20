// Only the preview changes when the reader or medium changes.
const requests = {
  colleague: {
    natural:
      "오늘 오후 3시까지 견적서에 적힌 수량과 단가를 확인해 주실 수 있을까요?",
    friendly:
      "오늘 오후 3시까지 견적서의 수량과 단가가 맞는지 한번 봐 주실래요?",
    developer: "오늘 오후 3시까지 견적서 수량과 단가 확인 부탁드려요.",
    office: "오늘 오후 3시까지 견적서의 수량과 단가를 확인해 주시기 바랍니다.",
    writing:
      "견적서에 적힌 수량과 단가가 맞는지 오늘 오후 3시까지 살펴봐 주시면 감사하겠습니다.",
  },
  partner: {
    natural:
      "오늘 오후 3시까지 견적서의 수량과 단가를 확인해 주시면 감사하겠습니다.",
    friendly:
      "견적서에 적힌 수량과 단가가 맞는지 오늘 오후 3시까지 확인해 주실 수 있을까요?",
    developer: "오늘 오후 3시까지 견적서 수량과 단가 확인 부탁드립니다.",
    office:
      "오늘 오후 3시까지 견적서에 기재된 수량과 단가를 확인해 주시기 바랍니다.",
    writing:
      "견적서의 수량과 단가가 맞는지 오늘 오후 3시까지 살펴봐 주시면 감사하겠습니다.",
  },
};
export function requestExample(preset, reader = "colleague", medium = "chat") {
  const email = medium === "email";
  const audience = reader === "partner" ? "거래처 담당자" : "동료";
  const greeting =
    reader === "partner" ? "안녕하세요, 담당자님." : "안녕하세요.";
  const body = requests[reader][preset];
  return {
    question:
      audience +
      "에게 오늘 오후 3시까지 견적서의 수량과 단가를 확인해 달라고 부탁하는 " +
      (email ? "이메일을" : "메신저 문구를") +
      " 써 줘.",
    answer: email
      ? [
          "제목: 견적서 수량 및 단가 확인 요청",
          "",
          greeting,
          body,
          "감사합니다.",
        ].join("\n")
      : body,
  };
}
