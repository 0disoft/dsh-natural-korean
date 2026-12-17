// Loaded in the host's module factory. React and the form service belong to DSH.
const React = require("react");
const h = React.createElement;
function apply(ctx) {
  const face = ctx.configForms.get("natural-korean");
  const subscribe = (listener) => face.subscribe(listener),
    read = () => face.getSnapshot();
  function Panel() {
    const state = React.useSyncExternalStore(subscribe, read);
    const [message, setMessage] = React.useState("");
    const [saving, setSaving] = React.useState(false);
    if (state.status !== "ready")
      return h(
        "p",
        null,
        state.status === "loading"
          ? "설정을 읽고 있습니다."
          : "설정을 읽을 수 없습니다.",
      );
    const values = state.value ?? {};
    async function set(key, value) {
      setSaving(true);
      try {
        if (!(await face.set(key, value))) throw Error();
        setMessage("저장했습니다. 다음 답변부터 반영됩니다.");
      } catch {
        setMessage("저장하지 못했습니다. 설정을 다시 확인하세요.");
      } finally {
        setSaving(false);
      }
    }
    const label = (title, control) =>
      h(
        "label",
        {
          key: title,
          style: {
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            padding: "8px 0",
          },
        },
        title,
        control,
      );
    const toggle = ([key, title]) =>
      label(
        title,
        h("input", {
          type: "checkbox",
          checked: values[key] ?? key !== "reset",
          onChange: (e) => set(key, e.target.checked),
        }),
      );
    const titles = {
      mode: "지침 분량",
      tone: "말투",
      style: "문서 유형",
      length: "답변 길이",
      format: "서식",
      emoji: "이모지",
      children: "하위 에이전트",
    };
    const choices = {
      ...catalog.presets,
      mode: ["기본", "경량", "상세"],
      children: ["경량", "동일", "끄기"],
    };
    const select = ([key, list]) =>
      label(
        titles[key],
        h(
          "select",
          {
            value: values[key] ?? list[0],
            style: {
              color: "inherit",
              background: "transparent",
              border: "1px solid #8888",
              borderRadius: 7,
              padding: 6,
            },
            onChange: (e) => set(key, e.target.value),
          },
          ...list.map((item) => h("option", { key: item, value: item }, item)),
        ),
      );
    const entry = (key, title) =>
      label(
        title,
        h("textarea", {
          key: values[key] ?? "",
          defaultValue: values[key] ?? "",
          rows: 3,
          style: {
            width: "65%",
            color: "inherit",
            background: "transparent",
            border: "1px solid #8888",
            borderRadius: 7,
            padding: 6,
          },
          onBlur: (e) => {
            if (e.target.value !== (values[key] ?? ""))
              set(key, e.target.value);
          },
        }),
      );
    return h(
      "section",
      { style: { maxWidth: 640, margin: "12px auto", lineHeight: 1.5 } },
      h("h3", null, "한국어 문체 설정"),
      h(
        "p",
        { role: "status" },
        !state.writable
          ? "읽기 전용"
          : saving
            ? "저장 중…"
            : message || "변경한 설정은 자동으로 저장됩니다.",
      ),
      h(
        "fieldset",
        {
          disabled: !state.writable || saving,
          style: { border: 0, padding: 0, margin: 0 },
        },
        toggle(["enabled", "한국어 지침 사용"]),
        ...Object.entries(choices).map(select),
        entry("extra", "추가 지침"),
        h(
          "details",
          null,
          h("summary", null, "세부 규칙과 적용 범위"),
          ...catalog.rules.map(toggle),
          entry("scopes", "범위 설정 JSON"),
          entry("disabled", "기존 제외 목록"),
          toggle(["reset", "기본값 임시 사용"]),
        ),
      ),
    );
  }
  ctx.slots.inject("plugins.bundle.config", () =>
    ctx.slots.register(
      { name: "plugins.bundle.config", key: "dsh-natural-korean" },
      Panel,
    ),
  );
}
