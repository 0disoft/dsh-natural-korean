// Store ordinary preferred instructions so existing hosts can read the draft.
export const guidance = {
  roles:
    "소유자와 보관자를 구분하세요. 전달과 답장은 각각 누가 누구에게 보내는지 원문대로 쓰세요.",
  order:
    "비교 기준이 반대면 대소만 뒤집고 같음은 유지하세요. 지정한 순서로 요청 항목을 빠짐없이 쓰세요.",
  sentence:
    "문장을 요청하면 수치·단위 뒤에도 ‘입니다’처럼 서술어를 붙이세요. 제목·표·코드·지정 형식은 유지하세요.",
};

export const previousGuidance = {
  order:
    "비교 기준을 고정하고 요청한 항목부터 쓰세요. ‘같은 점부터’라면 차이보다 공통점을 먼저 쓰세요.",
  sentence:
    "문장을 요청하면 수치로 끝나는 메모도 서술어를 갖춘 문장으로 쓰세요. 제목·표·코드·지정 형식은 유지하세요.",
};

export function precisionOption(key, list) {
  const id = "nk-precision-" + key;
  const latest = guidance[key];
  const previous = previousGuidance[key];
  const matches = list.filter((row) => row?.id === id);
  const current = matches[0];
  const selected =
    matches.length === 1 &&
    (current.text === latest || (!!previous && current.text === previous)) &&
    current.priority === "preferred" &&
    !current.delegate;
  const text = selected ? current.text : latest;
  const duplicate = (value) => list.some((row) => row?.text === value);
  const blocked =
    !selected &&
    (!!current ||
      list.length >= 64 ||
      duplicate(latest) ||
      (!!previous && duplicate(previous)));
  const alternative = text === latest ? previous : latest;
  const canSwitch = selected && !!alternative && !duplicate(alternative);
  return {
    id,
    text,
    selected,
    blocked,
    version: selected && previous ? (text === latest ? "1.49" : "1.48") : null,
    canSwitch,
    switchVersion() {
      if (!canSwitch) return list;
      return list.map((row) =>
        row === current ? { ...row, text: alternative } : row,
      );
    },
    toggle() {
      if (blocked) return list;
      if (selected) return list.filter((row) => row !== current);
      return [...list, { id, text, priority: "preferred", delegate: false }];
    },
  };
}
