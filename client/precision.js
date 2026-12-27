// Stable template keys belong to the editor and evaluation plans. Saved
// instructions still use the original preferred-instruction schema.
const listRule =
  "비교할 때 필수 표현은 그대로 쓰되, 목록 순서까지 따르라는 요청이 없으면 지정한 비교 순서를 따르세요.";
const subjectRule =
  "요청한 주어를 기준으로 항목마다 더 큰지, 작은지, 같은지 판단하세요. 지정한 조건에 맞는 항목부터 나머지 요청 항목까지 모두 쓰세요.";

export const precisionCatalog = {
  roles: {
    initial: "1.48",
    templates: {
      ["1.48"]: {
        introduced: "1.48",
        label: "precision_roles",
        example: "네가 빌린 내 책은 수진이가 보관하고 있어.",
        text: "소유자와 보관자를 구분하세요. 전달과 답장은 각각 누가 누구에게 보내는지 원문대로 쓰세요.",
      },
    },
  },
  order: {
    initial: "1.49",
    templates: {
      ["1.48"]: {
        introduced: "1.48",
        label: "comparisonCommon",
        example:
          "같은 점부터 → 두 반은 정원이 같고, 봄반의 수강료가 더 낮습니다.",
        text: "비교 기준을 고정하고 요청한 항목부터 쓰세요. ‘같은 점부터’라면 차이보다 공통점을 먼저 쓰세요.",
      },
      ["1.49"]: {
        introduced: "1.49",
        label: "comparisonReverse",
        example: "A가 B보다 넓을 때 B를 기준으로 → B는 A보다 좁습니다.",
        text: "비교 기준이 반대면 대소만 뒤집고 같음은 유지하세요. 지정한 순서로 요청 항목을 빠짐없이 쓰세요.",
      },
      list: {
        introduced: "1.50",
        label: "comparison_list",
        example:
          "‘가격, 용량’을 써서 용량부터 → 신제품은 기존 제품보다 용량이 크고 가격이 낮습니다.",
        text: listRule,
      },
      subject: {
        introduced: "1.50",
        label: "comparison_subject",
        example:
          "A가 B보다 길고 가볍다면 B가 더 큰 항목부터 → B는 A보다 무겁고 짧습니다.",
        text: subjectRule,
      },
      combined: {
        introduced: "1.50",
        label: "comparison_combined",
        example:
          "‘면적, 층수’를 써서 신관이 앞서는 항목부터 → 신관은 구관보다 층수가 많고 면적은 좁습니다.",
        text: listRule + " " + subjectRule,
      },
    },
  },
  sentence: {
    initial: "1.49",
    templates: {
      ["1.48"]: {
        introduced: "1.48",
        label: "sentenceRecord",
        example: "점검 종료 14시 → 점검은 14시에 끝났습니다.",
        text: "문장을 요청하면 수치로 끝나는 메모도 서술어를 갖춘 문장으로 쓰세요. 제목·표·코드·지정 형식은 유지하세요.",
      },
      ["1.49"]: {
        introduced: "1.49",
        label: "sentenceValue",
        example: "허용 오차 ±0.15 mm → 허용 오차는 ±0.15 mm입니다.",
        text: "문장을 요청하면 수치·단위 뒤에도 ‘입니다’처럼 서술어를 붙이세요. 제목·표·코드·지정 형식은 유지하세요.",
      },
    },
  },
};

export function versionName(t, key, version) {
  if (version === null) return t("disabled");
  const { label, introduced } = precisionCatalog[key].templates[version];
  return t(label) + " · v" + introduced;
}

export function precisionInstruction(key, version) {
  const { templates } = precisionCatalog[key];
  if (!Object.hasOwn(templates, version))
    throw new Error("Unknown precision template: " + key + "/" + version);
  return {
    id: "nk-precision-" + key,
    text: templates[version].text,
    priority: "preferred",
    delegate: false,
  };
}

// Compatibility views for callers that compare the original text snapshots.
export const guidance = Object.fromEntries(
  Object.entries(precisionCatalog).map(([key, { initial, templates }]) => [
    key,
    templates[initial].text,
  ]),
);
export const previousGuidance = Object.fromEntries(
  ["order", "sentence"].map((key) => [
    key,
    precisionCatalog[key].templates["1.48"].text,
  ]),
);
export const comparisonVariants = Object.fromEntries(
  Object.entries(precisionCatalog.order.templates)
    .filter(([, entry]) => entry.introduced === "1.50")
    .map(([key, entry]) => [key, entry.text]),
);

export function precisionOption(key, list) {
  const { initial, templates } = precisionCatalog[key];
  const initialInstruction = precisionInstruction(key, initial);
  const { id } = initialInstruction;
  const matches = list.filter((row) => row?.id === id);
  const current = matches[0];
  const versions = Object.keys(templates);
  const matched = versions.find((v) => templates[v].text === current?.text);
  const selected =
    matches.length === 1 &&
    !!matched &&
    current.priority === "preferred" &&
    !current.delegate;
  const version = selected && versions.length > 1 ? matched : null;
  const text = selected ? current.text : templates[initial].text;
  const conflicts = versions.filter((v) =>
    list.some((row) => row !== current && row?.text === templates[v].text),
  );
  const blocked =
    !selected && (!!current || list.length >= 64 || conflicts.length > 0);
  const allowed = (v) => versions.includes(v) && !conflicts.includes(v);
  const available = (v) => version && v !== version && allowed(v);
  function selectVersion(target) {
    if (blocked || !allowed(target) || (selected && target === matched))
      return list;
    if (!selected) return [...list, precisionInstruction(key, target)];
    return list.map((row) =>
      row === current ? { ...row, text: templates[target].text } : row,
    );
  }
  return {
    id,
    text,
    selected,
    blocked,
    version,
    versions,
    conflicts,
    canSwitch: versions.some(available),
    selectVersion,
    switchVersion(
      target = version === initial
        ? versions.find((v) => v !== initial)
        : initial,
    ) {
      return version ? selectVersion(target) : list;
    },
    toggle() {
      if (blocked) return list;
      if (selected) return list.filter((row) => row !== current);
      return [...list, initialInstruction];
    },
  };
}

export function comparisonVersions(option, unset) {
  if (option.blocked) return [];
  const choices = option.versions.filter(
    (v) => v === option.version || !option.conflicts.includes(v),
  );
  return [unset, ...choices];
}
