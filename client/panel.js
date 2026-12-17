import { Scopes } from "./scopes.js";
import React from "react";
import { labels, states, migrateConfig } from "../dist/v1/schema.js";
import { optional, meta } from "../dist/rules/registry.js";
import {
  validateConfig,
  validator,
  impactDetails,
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
  const original = React.useMemo(() => {
    try {
      return migrateConfig(state.value ?? {});
    } catch {
      return null;
    }
  }, [state]);
  const validate = React.useMemo(() => validator(), []);
  const [checked, setChecked] = React.useState(null);
  const pending = draft !== checked;
  React.useEffect(() => {
    if (!draft) {
      setChecked(null);
      return;
    }
    const timer = setTimeout(() => setChecked(draft), 140);
    return () => clearTimeout(timer);
  }, [draft]);
  const doc = React.useMemo(() => {
    try {
      return draft ? JSON.parse(draft.text) : original;
    } catch {
      return null;
    }
  }, [draft, original]);
  const { issue, plan, changes, valid, impactWarning } = React.useMemo(() => {
    try {
      const valid = validate(checked ? checked.text : original);
      let changes = [],
        impactWarning = "";
      if (checked && original) {
        try {
          changes = impactDetails(original, valid);
        } catch (e) {
          impactWarning = "영향 분석 생략 · " + e.message;
        }
      }
      return {
        issue: "",
        plan: compilePlan(resolveProfile(valid)),
        changes,
        impactWarning,
        valid,
      };
    } catch (e) {
      return { issue: e.message, changes: [] };
    }
  }, [checked, original, validate]);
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
  function restore() {
    try {
      const prev = JSON.parse(state.value.previousDocument);
      if (prev.bundleId !== __BUNDLE_ID__)
        throw Error("이전 버전 패키지를 먼저 복구하세요.");
      edit(JSON.stringify(validateConfig(prev.document), null, 2));
      setNotice("이전 설정을 불러왔습니다. 적용하려면 설정 적용을 누르세요.");
    } catch (e) {
      setNotice(e.message);
    }
  }
  async function save() {
    busy(true);
    try {
      if (face.getSnapshot().revision !== draft.base)
        throw Error("다른 변경이 있습니다. 다시 불러오세요.");
      const next = validateConfig({
        ...doc,
        revision: Math.max(original?.revision ?? 0, doc.revision ?? 0) + 1,
      });
      const previousDocument = JSON.stringify({
        bundleId: __BUNDLE_ID__,
        document: original ?? state.value,
      });
      if (
        !(await face.mutate(
          [
            { op: "set", path: ["previousDocument"], value: previousDocument },
            { op: "set", path: ["document"], value: JSON.stringify(next) },
          ],
          draft.base,
        ))
      )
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
    impactWarning && h("p", { role: "alert" }, impactWarning),
    !pending &&
      changes.length > 0 &&
      h(
        "details",
        null,
        h(
          "summary",
          null,
          "변경되는 범위 (최대 100곳 표시) " + changes.length + "곳",
        ),
        ...changes
          .slice(0, 100)
          .map((c) =>
            h(
              "p",
              { key: c.scope },
              [
                c.scope,
                ...c.origins.map(
                  (origin) =>
                    (origin === "main" ? "기본" : "하위") +
                    " · " +
                    {
                      output: "지침 변경",
                      settings: "설정만 변경",
                      conditional: "부모 위임 시 확인",
                      potential: "현재 미적용",
                    }[c.effects[origin]],
                ),
                ...c.fields,
                ...c.rules,
              ].join(" · "),
            ),
          ),
      ),
    h(
      "fieldset",
      { style: { border: 0, padding: 0 }, disabled: saving || !state.writable },
      doc &&
        typeof doc === "object" &&
        h(
          "label",
          { style: { display: "block", marginBottom: 10 } },
          "전체 지침 예산 ",
          h("input", {
            type: "number",
            min: 1,
            max: 65536,
            placeholder: "모드 기본값",
            style: field,
            value:
              doc.defaults?.budget?.maxTokens ?? doc.budget?.maxTokens ?? "",
            onChange: (e) =>
              change({
                defaults: { ...doc.defaults, budget: undefined },
                budget: e.target.value
                  ? { maxTokens: Number(e.target.value) }
                  : undefined,
              }),
          }),
        ),
      doc?.schemaVersion === 1 &&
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
          h(
            "label",
            { style: { display: "block" } },
            h("input", {
              type: "checkbox",
              checked: !!doc.adaptive,
              onChange: (e) => change({ adaptive: e.target.checked }),
            }),
            " 예산에 맞춰 지침 길이 조절",
          ),
          h(
            "label",
            { style: { display: "block" } },
            h("input", {
              type: "checkbox",
              checked: !!doc.reset,
              onChange: (e) => change({ reset: e.target.checked }),
            }),
            " 기본값 임시 사용",
          ),
          select(
            "비용 기준",
            doc.costModel ?? "",
            {
              "": "기본값",
              "flash-v4": "DeepSeek V4 Flash",
              utf8: "기타 모델 · UTF-8 바이트",
            },
            (v) => change({ costModel: v || undefined }),
          ),
          select(
            "하위 에이전트",
            doc.children ?? "light",
            {
              local: "자체 설정",
              light: "경량",
              delegate: "부모 위임",
              off: "끄기",
            },
            (v) => change({ children: v }),
          ),
          h(
            "label",
            { style: { display: "block", marginBlock: 10 } },
            Array.isArray(doc.instructions) &&
              doc.instructions.find((i) => i?.id === "personal")?.priority ===
                "preferred"
              ? "개인 지침 (선호)"
              : "개인 지침 (필수)",
            h("textarea", {
              rows: 3,
              style: { ...field, width: "100%" },
              value:
                (Array.isArray(doc.instructions) ? doc.instructions : []).find(
                  (i) => i?.id === "personal",
                )?.text ?? "",
              onChange: (e) =>
                change({
                  instructions: [
                    ...(Array.isArray(doc.instructions)
                      ? doc.instructions
                      : []
                    ).filter((i) => i?.id !== "personal"),
                    ...(e.target.value.trim()
                      ? [
                          {
                            id: "personal",
                            priority: "required",
                            ...(Array.isArray(doc.instructions)
                              ? doc.instructions.find(
                                  (i) => i?.id === "personal",
                                )
                              : {}),
                            text: e.target.value,
                          },
                        ]
                      : []),
                  ],
                }),
            }),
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
          h(Scopes, {
            doc,
            change,
            valid: pending ? null : valid,
            select,
            titles,
          }),
          plan &&
            h(
              "p",
              null,
              "전역 계획 · " +
                plan.used +
                " / " +
                plan.budget +
                " · " +
                plan.costBasis +
                " · " +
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
      pending
        ? "검사 중…"
        : issue && h("pre", { style: { whiteSpace: "pre-wrap" } }, issue),
      h(
        "button",
        {
          type: "button",
          style: field,
          disabled: pending || !!issue || !draft,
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
      state.value?.previousDocument &&
        h(
          "button",
          { type: "button", style: field, onClick: restore },
          "이전 설정 불러오기",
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
