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

const listRule =
  "비교할 때 필수 표현은 그대로 쓰되, 목록 순서까지 따르라는 요청이 없으면 지정한 비교 순서를 따르세요.";
const subjectRule =
  "요청한 주어를 기준으로 항목마다 더 큰지, 작은지, 같은지 판단하세요. 지정한 조건에 맞는 항목부터 나머지 요청 항목까지 모두 쓰세요.";

export const comparisonVariants = {
  list: listRule,
  subject: subjectRule,
  combined: listRule + " " + subjectRule,
};

export function precisionOption(key, list) {
  const id = "nk-precision-" + key;
  const templates = {
    ...(previousGuidance[key] ? { 1.48: previousGuidance[key] } : {}),
    1.49: guidance[key],
    ...(key === "order" ? comparisonVariants : {}),
  };
  const matches = list.filter((row) => row?.id === id);
  const current = matches[0];
  const versions = Object.keys(templates);
  const matched = versions.find((v) => templates[v] === current?.text);
  const selected =
    matches.length === 1 &&
    !!matched &&
    current.priority === "preferred" &&
    !current.delegate;
  const version = selected && versions.length > 1 ? matched : null;
  const text = selected ? current.text : guidance[key];
  const conflicts = versions.filter((v) =>
    list.some((row) => row !== current && row?.text === templates[v]),
  );
  const blocked =
    !selected && (!!current || list.length >= 64 || conflicts.length > 0);
  const available = (v) =>
    version && versions.includes(v) && v !== version && !conflicts.includes(v);
  return {
    id,
    text,
    selected,
    blocked,
    version,
    versions,
    conflicts,
    canSwitch: versions.some(available),
    switchVersion(target = version === "1.49" ? "1.48" : "1.49") {
      if (!available(target)) return list;
      return list.map((row) =>
        row === current ? { ...row, text: templates[target] } : row,
      );
    },
    toggle() {
      if (blocked) return list;
      if (selected) return list.filter((row) => row !== current);
      return [...list, { id, text, priority: "preferred", delegate: false }];
    },
  };
}
