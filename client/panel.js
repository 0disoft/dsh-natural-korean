import { previewContext } from "../dist/v1/execution.js";
import { usesNuance } from "../dist/v1/variants.js";
const bundleFor = (doc) => (usesNuance(doc) ? __NUANCE_ID__ : __BUNDLE_ID__);
import { Instructions } from "./instructions.js";
import {
  recommendations,
  question,
  matchRecommendation,
  applyRecommendation,
} from "./preferences.js";
import { ImpactList } from "./impact.js";
import { schedule } from "./analysis.js";
import { Scopes } from "./scopes.js";
import React from "react";
import { labels, migrateConfig } from "../dist/v1/schema.js";
import { optional, meta } from "../dist/rules/registry.js";
import { validationSteps } from "../dist/v1/engine.js";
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
  padding: "7px 10px",
  border: "1px solid #8887",
  borderRadius: 6,
};
const choices = Object.fromEntries(
  Object.entries(recommendations).map(([id, item]) => [id, item.name]),
);
function QuickStyle({ doc, settings, change, select }) {
  const defaults = doc.defaults ?? {};
  const current = matchRecommendation(settings);
  const sample = recommendations[current];
  return h(
    React.Fragment,
    null,
    doc.reset &&
      h(
        "p",
        { role: "status" },
        "기본값 임시 사용 중입니다. 고급 설정에서 해제하면 선택한 문체가 적용됩니다.",
      ),
    select(
      "추천 문체",
      current,
      current ? choices : { "": "사용자 지정", ...choices },
      (id) => {
        if (id) change({ defaults: applyRecommendation(defaults, id) });
      },
    ),
    h(
      "small",
      null,
      "추천 문체를 고르면 기본 말투, 길이, 문서 유형이 바뀝니다.",
    ),
    ...["tone", "length"].map((k) =>
      select(titles[k], settings[k], labels[k], (v) =>
        change({ defaults: { ...defaults, [k]: v } }),
      ),
    ),
    sample &&
      h(
        "div",
        {
          style: {
            padding: "10px 12px",
            borderLeft: "3px solid #7585e5",
            background: "#7585e510",
            borderRadius: 5,
            marginBlock: 12,
          },
        },
        h("small", null, "문체 예시 · 미리 작성한 문장입니다."),
        h(
          "p",
          { style: { marginBlock: 8, opacity: 0.78 } },
          "“" + question + "”",
        ),
        h("p", { style: { margin: 0 } }, sample.example),
      ),
    h(Instructions, {
      basic: true,
      items: doc.instructions,
      write: (instructions) => change({ instructions }),
    }),
  );
}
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
  const validate = React.useMemo(() => validationSteps(), []);
  const [checked, setChecked] = React.useState(null);
  const pending = checked?.draft !== draft || checked?.original !== original;
  React.useEffect(
    () =>
      schedule(
        validate(draft ? draft.text : original),
        (valid) =>
          setChecked({
            draft,
            original,
            valid,
            ...previewContext(valid),
          }),
        (e) => setChecked({ draft, original, issue: e.message }),
        { delay: draft ? 4 : 0 },
      ),
    [validate, draft, original],
  );
  const { issue, plan, valid } = pending ? {} : checked;
  const doc = React.useMemo(() => {
    try {
      return draft ? JSON.parse(draft.text) : original;
    } catch {
      return null;
    }
  }, [draft, original]);
  const settings =
    valid && !valid.reset
      ? checked.profile.settings
      : {
          ...Object.fromEntries(
            Object.entries(labels).map(([key, options]) => [
              key,
              Object.keys(options)[0],
            ]),
          ),
          ...doc?.defaults,
        };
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
        {
          style: { ...field, minWidth: 148, maxWidth: "100%" },
          value,
          onChange: (e) => set(e.target.value),
        },
        ...Object.entries(options).map(([k, v]) =>
          h("option", { key: k, value: k }, v),
        ),
      ),
    );
  function restore() {
    try {
      const prev = JSON.parse(state.value.previousDocument);
      if (prev.bundleId !== bundleFor(prev.document))
        throw Error("이전 버전 패키지를 먼저 복구하세요.");
      edit(JSON.stringify(prev.document, null, 2));
      setNotice("이전 설정을 불러왔습니다. 적용하려면 설정 적용을 누르세요.");
    } catch (e) {
      setNotice(e.message);
    }
  }
  async function save() {
    if (!valid || pending || !draft) return;
    busy(true);
    try {
      if (face.getSnapshot().revision !== draft.base)
        throw Error("다른 변경이 있습니다. 다시 불러오세요.");
      const revision = Math.max(original?.revision ?? 0, valid.revision) + 1;
      if (!Number.isSafeInteger(revision)) throw Error("설정 리비전 한도 초과");
      const next = { ...valid, revision };
      const previousDocument = JSON.stringify({
        bundleId: bundleFor(original ?? state.value),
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
    draft &&
      original &&
      valid &&
      h(ImpactList, { before: original, after: valid }),
    h(
      "fieldset",
      { style: { border: 0, padding: 0 }, disabled: saving || !state.writable },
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
          h(QuickStyle, { doc, settings, change, select }),
          h(
            "details",
            { style: { marginBlock: 12 } },
            h("summary", null, "고급 설정"),
            ...["style", "format", "emoji", "mode"].map((k) =>
              select(titles[k], settings[k], labels[k], (v) =>
                change({ defaults: { ...doc.defaults, [k]: v } }),
              ),
            ),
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
                  doc.defaults?.budget?.maxTokens ??
                  doc.budget?.maxTokens ??
                  "",
                onChange: (e) =>
                  change({
                    defaults: { ...doc.defaults, budget: undefined },
                    budget: e.target.value
                      ? { maxTokens: Number(e.target.value) }
                      : undefined,
                  }),
              }),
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
        ),
      h(
        "details",
        { open: !!issue },
        h("summary", null, "설정 문서 (JSON)"),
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
          style: {
            ...field,
            marginTop: 16,
            marginRight: 8,
            background: "#4052bd",
            borderColor: "transparent",
            color: "#fff",
            opacity: pending || !valid || !draft ? 0.5 : 1,
          },
          disabled: pending || !valid || !draft,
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
          {
            type: "button",
            style: { ...field, marginLeft: 8 },
            onClick: restore,
          },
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
