import React from "react";
import { labels, states, migrateConfig } from "../dist/v1/schema.js";
import { optional, meta } from "../dist/rules/registry.js";
import {
  validateConfig,
  impact,
  resolveProfile,
  compilePlan,
} from "../dist/v1/engine.js";
const h = React.createElement;
export const inject = ["slots", "configForms"];
const titles = {
  tone: "말투",
  style: "문서 유형",
  length: "답변 길이",
  format: "서식",
  emoji: "이모지",
  mode: "지침 분량",
};
const field = {
  color: "inherit",
  background: "transparent",
  padding: 6,
  border: "1px solid #8887",
  borderRadius: 6,
};
function Editor({ face, state }) {
  const [draft, setDraft] = React.useState(null),
    [notice, setNotice] = React.useState(""),
    [saving, busy] = React.useState(false);
  let doc,
    issue = "",
    plan,
    changes = [];
  try {
    doc = draft ? JSON.parse(draft.text) : migrateConfig(state.value ?? {});
    const valid = validateConfig(doc);
    plan = compilePlan(resolveProfile(valid));
    if (draft) changes = impact(migrateConfig(state.value ?? {}), valid);
  } catch (e) {
    issue = e.message;
  }
  const edit = (text) => {
    setDraft({ text, base: draft?.base ?? state.revision });
    setNotice("");
  };
  const change = (patch) => edit(JSON.stringify({ ...doc, ...patch }, null, 2));
  const select = (title, value, options, set) =>
    h(
      "label",
      {
        key: title,
        style: {
          display: "flex",
          justifyContent: "space-between",
          marginBlock: 7,
        },
      },
      title,
      h(
        "select",
        { style: field, value, onChange: (e) => set(e.target.value) },
        ...Object.entries(options).map(([k, v]) =>
          h("option", { key: k, value: k }, v),
        ),
      ),
    );
  async function save() {
    busy(true);
    try {
      if (face.getSnapshot().revision !== draft.base)
        throw Error("다른 변경이 있습니다. 다시 불러오세요.");
      const next = validateConfig({
        ...doc,
        revision: (migrateConfig(state.value ?? {}).revision ?? 0) + 1,
      });
      if (!(await face.set("document", JSON.stringify(next))))
        throw Error("저장 실패");
      setDraft(null);
      setNotice("저장했습니다.");
    } catch (e) {
      setNotice(e.message);
    } finally {
      busy(false);
    }
  }
  return h(
    "section",
    { style: { maxWidth: 660, margin: "12px auto", lineHeight: 1.5 } },
    h("h3", null, "한국어 문체 설정"),
    changes.length > 0 &&
      h(
        "details",
        null,
        h(
          "summary",
          null,
          "변경되는 전역·프로젝트 설정 " + changes.length + "곳",
        ),
        ...changes.map((c) =>
          h(
            "p",
            { key: c.scope },
            [c.scope, ...c.fields, ...c.rules].join(" · "),
          ),
        ),
      ),
    h(
      "fieldset",
      { style: { border: 0, padding: 0 }, disabled: saving || !state.writable },
      plan &&
        h(
          React.Fragment,
          null,
          h(
            "label",
            null,
            h("input", {
              type: "checkbox",
              checked: doc.enabled !== false,
              onChange: (e) => change({ enabled: e.target.checked }),
            }),
            " 한국어 지침 사용",
          ),
          ...Object.entries(labels).map(([k, opts]) =>
            select(
              titles[k],
              doc.defaults?.[k] ?? Object.keys(opts)[0],
              opts,
              (v) => change({ defaults: { ...doc.defaults, [k]: v } }),
            ),
          ),
          h(
            "details",
            null,
            h("summary", null, "규칙 우선순위"),
            ...optional.map((k) =>
              select(
                meta[k].label,
                doc.rules?.[k] ?? "inherit",
                {
                  inherit: "상속",
                  require: "필수",
                  prefer: "선호",
                  off: "끄기",
                },
                (v) => change({ rules: { ...doc.rules, [k]: v } }),
              ),
            ),
          ),
          h(
            "p",
            null,
            "전역 계획 · " +
              plan.used +
              " / " +
              plan.budget +
              " 비용 단위 · " +
              plan.active.length +
              "개 규칙",
          ),
        ),
      h(
        "details",
        { open: !!issue },
        h("summary", null, "고급 설정 문서"),
        h("textarea", {
          style: { ...field, width: "100%" },
          rows: 14,
          value: draft?.text ?? JSON.stringify(doc ?? state.value, null, 2),
          onChange: (e) => edit(e.target.value),
        }),
      ),
      issue && h("pre", { style: { whiteSpace: "pre-wrap" } }, issue),
      h(
        "button",
        {
          type: "button",
          style: field,
          disabled: !!issue || !draft,
          onClick: save,
        },
        "설정 적용",
      ),
      h(
        "button",
        {
          type: "button",
          style: field,
          onClick: () => {
            setDraft(null);
            setNotice("");
          },
        },
        "다시 불러오기",
      ),
      h("p", { role: "status" }, notice),
    ),
  );
}
export function apply(ctx) {
  const face = ctx.configForms.get("natural-korean");
  const subscribe = (listener) => face.subscribe(listener),
    read = () => face.getSnapshot();
  function Panel() {
    const state = React.useSyncExternalStore(subscribe, read);
    return state.status === "ready"
      ? h(Editor, { face, state })
      : h("p", null, "설정을 읽고 있습니다.");
  }
  ctx.slots.inject("plugins.bundle.config", () =>
    ctx.slots.register(
      { name: "plugins.bundle.config", key: "dsh-natural-korean" },
      Panel,
    ),
  );
}
