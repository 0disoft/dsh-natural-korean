import {
  useText,
  localized,
  optionLabels,
  LanguagePicker,
} from "./language.js";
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
const titlesFor = (t) => ({
  tone: t("tone"),
  style: t("style"),
  length: t("length"),
  format: t("format"),
  emoji: t("emoji"),
  mode: t("mode"),
});
const field = {
  color: "inherit",
  background: "transparent",
  padding: "7px 10px",
  border: "1px solid #8887",
  borderRadius: 6,
};
const choicesFor = (t) =>
  Object.fromEntries(
    Object.entries(recommendations).map(([id, item]) => [
      id,
      localized(t, item.name),
    ]),
  );
function QuickStyle({ doc, settings, change, select }) {
  const t = useText(),
    titles = titlesFor(t),
    choices = choicesFor(t);
  const defaults = doc.defaults ?? {};
  const current = matchRecommendation(settings);
  const sample = recommendations[current];
  return h(
    React.Fragment,
    null,
    doc.reset && h("p", { role: "status" }, t("resetHelp")),
    select(
      t("preset"),
      current,
      current ? choices : { "": t("custom"), ...choices },
      (id) => {
        if (id) change({ defaults: applyRecommendation(defaults, id) });
      },
    ),
    h("small", null, t("presetHelp")),
    ...["tone", "length"].map((k) =>
      select(titles[k], settings[k], optionLabels(t, labels[k]), (v) =>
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
        h("small", null, t("sample")),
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
  const t = useText(),
    titles = titlesFor(t);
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
      if (prev.bundleId !== bundleFor(prev.document)) throw Error(t("older"));
      edit(JSON.stringify(prev.document, null, 2));
      setNotice(t("restored"));
    } catch (e) {
      setNotice(e.message);
    }
  }
  async function save() {
    if (!valid || pending || !draft) return;
    busy(true);
    try {
      if (face.getSnapshot().revision !== draft.base) throw Error(t("changed"));
      const revision = Math.max(original?.revision ?? 0, valid.revision) + 1;
      if (!Number.isSafeInteger(revision)) throw Error(t("limit"));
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
        throw Error(t("failed"));
      setDraft(null);
      setNotice(t("saved"));
    } catch (e) {
      setNotice(e.message);
    } finally {
      busy(false);
    }
  }
  return h(
    "section",
    { style: { maxWidth: 660, margin: "12px auto", lineHeight: 1.5 } },
    h("h3", null, t("heading")),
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
            t("enable"),
          ),
          h(QuickStyle, { doc, settings, change, select }),
          h(
            "details",
            { style: { marginBlock: 12 } },
            h("summary", null, t("advanced")),
            ...["style", "format", "emoji", "mode"].map((k) =>
              select(titles[k], settings[k], optionLabels(t, labels[k]), (v) =>
                change({ defaults: { ...doc.defaults, [k]: v } }),
              ),
            ),
            h(
              "label",
              { style: { display: "block", marginBottom: 10 } },
              t("total"),
              h("input", {
                type: "number",
                min: 1,
                max: 65536,
                placeholder: t("modeDefault"),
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
              t("adaptive"),
            ),
            h(
              "label",
              { style: { display: "block" } },
              h("input", {
                type: "checkbox",
                checked: !!doc.reset,
                onChange: (e) => change({ reset: e.target.checked }),
              }),
              t("reset"),
            ),
            select(
              t("cost"),
              doc.costModel ?? "",
              {
                "": t("defaultValue"),
                "flash-v4": "DeepSeek V4 Flash",
                utf8: t("bytes"),
              },
              (v) => change({ costModel: v || undefined }),
            ),
            select(
              t("child"),
              doc.children ?? "light",
              {
                local: t("local"),
                light: t("light"),
                delegate: t("delegate"),
                off: t("off"),
              },
              (v) => change({ children: v }),
            ),
            h(
              "details",
              null,
              h("summary", null, t("priority")),
              ...optional.map((k) =>
                select(
                  localized(t, meta[k].label),
                  doc.rules?.[k] ?? "inherit",
                  {
                    inherit: t("inherit"),
                    require: t("required"),
                    prefer: t("preferred"),
                    off: t("off"),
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
                t("globalPlan") +
                  plan.used +
                  " / " +
                  plan.budget +
                  " · " +
                  localized(t, plan.costBasis) +
                  " · " +
                  plan.active.length +
                  t("rulesCount"),
              ),
          ),
        ),
      h(
        "details",
        { open: !!issue },
        h("summary", null, t("json")),
        h("textarea", {
          style: { ...field, width: "100%" },
          rows: 14,
          value: draft?.text ?? JSON.stringify(doc ?? state.value, null, 2),
          onChange: (e) => edit(e.target.value),
        }),
      ),
      pending
        ? t("checking")
        : issue &&
            h(
              "pre",
              { style: { whiteSpace: "pre-wrap" } },
              t("invalid") + " " + localized(t, issue),
            ),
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
        t("apply"),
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
        t("reload"),
      ),
      state.value?.previousDocument &&
        h(
          "button",
          {
            type: "button",
            style: { ...field, marginLeft: 8 },
            onClick: restore,
          },
          t("restore"),
        ),
      h("p", { role: "status" }, notice),
    ),
  );
}
export function apply(ctx) {
  const face = ctx.configForms.get("natural-korean");
  const subscribe = (listener) => face.subscribe(listener),
    read = () => face.getSnapshot();
  function Content() {
    const t = useText();
    const state = React.useSyncExternalStore(subscribe, read);
    return state.status === "ready"
      ? h(Editor, { face, state })
      : h("p", null, t("loading"));
  }
  function Panel() {
    return h(LanguagePicker, null, h(Content));
  }
  ctx.slots.inject("plugins.bundle.config", () =>
    ctx.slots.register(
      { name: "plugins.bundle.config", key: "dsh-natural-korean" },
      Panel,
    ),
  );
}
