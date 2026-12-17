// Editor shortcuts only. Persist the existing three defaults, never the label.
export const question =
  "내일 오전 10시에 서버를 10분간 점검해서 접속이 안 돼. 어떻게 공지할까?";
export const recommendations = {
  natural: {
    name: "자연스러운 기본",
    values: { tone: "auto", length: "auto", style: "general" },
    example:
      "내일 오전 10시부터 10분간 서버를 점검합니다. 점검 중에는 접속할 수 없습니다.",
  },
  friendly: {
    name: "편안한 대화",
    values: { tone: "polite", length: "auto", style: "general" },
    example:
      "내일 오전 10시부터 10분 동안 서버를 점검해요. 그동안은 접속할 수 없어요.",
  },
  developer: {
    name: "간결한 개발",
    values: { tone: "auto", length: "short", style: "technical" },
    example: "내일 10:00~10:10 서버 점검으로 접속 불가",
  },
  office: {
    name: "전문적인 업무",
    values: { tone: "formal", length: "auto", style: "business" },
    example:
      "내일 오전 10시부터 10분간 서버 점검으로 접속이 중단됩니다. 이용 일정을 조정해 주시기 바랍니다.",
  },
  writing: {
    name: "자연스러운 글쓰기",
    values: { tone: "auto", length: "long", style: "writing" },
    example:
      "내일 오전 10시부터 10분 동안 서버를 점검합니다. 이 시간에는 서비스에 접속할 수 없습니다. 중요한 작업을 하고 계신다면 점검이 시작되기 전에 미리 저장해 주세요.",
  },
};
export function matchRecommendation(settings) {
  return (
    Object.keys(recommendations).find((id) =>
      Object.entries(recommendations[id].values).every(
        ([key, value]) => settings[key] === value,
      ),
    ) ?? ""
  );
}
export function applyRecommendation(defaults, id) {
  if (!Object.hasOwn(recommendations, id)) throw Error("알 수 없는 추천 문체");
  return { ...defaults, ...recommendations[id].values };
}
export function updateInstruction(list, index, patch) {
  return list.map((row, i) => (i === index ? { ...row, ...patch } : row));
}
export function editPersonal(list, text) {
  const index = list.findIndex((row) => row?.id === "personal");
  if (!text.trim()) return list.filter((_, i) => i !== index);
  return index < 0
    ? [...list, { id: "personal", text, priority: "required" }]
    : updateInstruction(list, index, { text });
}
export function budgetField(doc, inherited) {
  const useDefaults = doc.defaults?.budget || doc.defaults?.use?.length;
  const current = useDefaults ? doc.defaults.budget : doc.budget;
  return {
    value: current?.maxTokens ?? "",
    placeholder: doc.defaults?.use?.length ? inherited : undefined,
    patch(value) {
      const budget = value ? { maxTokens: Number(value) } : undefined;
      return useDefaults
        ? { defaults: { ...doc.defaults, budget } }
        : { budget };
    },
  };
}
