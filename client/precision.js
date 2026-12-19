// Store ordinary preferred instructions so existing hosts can read the draft.
export const guidance = {
  roles:
    "소유자와 보관자를 구분하세요. 전달과 답장은 각각 누가 누구에게 보내는지 원문대로 쓰세요.",
  order:
    "비교 기준을 고정하고 요청한 항목부터 쓰세요. ‘같은 점부터’라면 차이보다 공통점을 먼저 쓰세요.",
  sentence:
    "문장을 요청하면 수치로 끝나는 메모도 서술어를 갖춘 문장으로 쓰세요. 제목·표·코드·지정 형식은 유지하세요.",
};

export function precisionOption(key, list) {
  const id = "nk-precision-" + key;
  const text = guidance[key];
  const current = list.find((row) => row?.id === id);
  const selected =
    !!current &&
    current.text === text &&
    current.priority === "preferred" &&
    !current.delegate;
  const blocked =
    !selected &&
    (current || list.length >= 64 || list.some((row) => row?.text === text));
  return {
    id,
    selected,
    blocked: !!blocked,
    toggle() {
      if (blocked) return list;
      if (selected) return list.filter((row) => row !== current);
      return [...list, { id, text, priority: "preferred", delegate: false }];
    },
  };
}
