import { rewriteExamples } from "./rewrite-examples.js";
import { reportExamples } from "./report-examples.js";
import { requestExample } from "./request-examples.js";
import { examples, noticeFacts, outageExample } from "./style-examples.js";
import { PrecisionPanel } from "./precision-panel.js";
import { CostSettings } from "./cost.js";
import {
  useText,
  localized,
  optionLabels,
  LanguagePicker,
} from "./language.js";
import { previewContext } from "../dist/v1/execution.js";
import { createBundleSelector } from "../dist/v1/variants.js";
const bundleFor = createBundleSelector(__BUNDLE_ID__, __NUANCE_ID__);
import { Instructions } from "./instructions.js";
import {
  recommendations,
  matchRecommendation,
  applyRecommendation,
  budgetField,
} from "./preferences.js";
import { Review } from "./review.js";
import { ImportSettings } from "./import.js";
import { diagnosticsOf } from "../dist/v1/diagnostics.js";
import { describe } from "./diagnostics.js";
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
function StyleSample({ scene, current, select }) {
  const t = useText();
  const [selected, setSelected] = React.useState({});
  const [reader, setReader] = React.useState("colleague");
  const [medium, setMedium] = React.useState("chat");
  const [stage, setStage] = React.useState("counts");
  const [action, setAction] = React.useState("completed");
  const sample =
    scene === "rewrite"
      ? rewriteExamples[action]
      : scene === "inspection" && stage !== "counts"
        ? reportExamples[stage]
        : examples[scene];
  const { question, answer } =
    scene === "colleague"
      ? requestExample(current, reader, medium)
      : scene === "outage"
        ? outageExample(current, selected)
        : {
            question: sample.question,
            answer: sample.answers[current],
          };
  return h(
    React.Fragment,
    null,
    scene === "rewrite" &&
      select(
        t("rewriteStatus"),
        action,
        { completed: t("rewriteCompleted"), planned: t("rewritePlanned") },
        setAction,
      ),
    scene === "inspection" &&
      select(
        t("sampleReport"),
        stage,
        {
          counts: t("reportCounts"),
          pending: t("reportPending"),
          approved: t("reportApproved"),
        },
        setStage,
      ),
    scene === "colleague" &&
      h(
        React.Fragment,
        null,
        select(
          t("sampleReader"),
          reader,
          { colleague: t("readerColleague"), partner: t("readerPartner") },
          setReader,
        ),
        select(
          t("sampleChannel"),
          medium,
          { chat: t("channelChat"), email: t("channelEmail") },
          setMedium,
        ),
      ),
    scene === "outage" &&
      h(
        "fieldset",
        { style: { border: "1px solid #8886", borderRadius: 6, margin: 0 } },
        h("legend", null, t("noticeFacts")),
        ...Object.keys(noticeFacts).map((id) =>
          h(
            "label",
            { key: id, style: { display: "block" } },
            h("input", {
              type: "checkbox",
              checked: !!selected[id],
              onChange: (e) =>
                setSelected({ ...selected, [id]: e.target.checked }),
            }),
            t("notice_" + id),
          ),
        ),
      ),
    h(
      "p",
      { lang: "ko", style: { marginBlock: 8, opacity: 0.78 } },
      "“" + question + "”",
    ),
    h(
      "p",
      {
        lang: "ko",
        "aria-live": "polite",
        style: { margin: 0, whiteSpace: "pre-wrap" },
      },
      answer,
    ),
  );
}
function QuickStyle({ doc, settings, change, select }) {
  const t = useText(),
    titles = titlesFor(t),
    choices = choicesFor(t);
  const defaults = doc.defaults ?? {};
  const current = matchRecommendation(settings);
  const [scene, setScene] = React.useState("maintenance");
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
    current &&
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
        select(
          t("sampleScene"),
          scene,
          Object.fromEntries(
            Object.keys(examples).map((id) => [id, t("scene_" + id)]),
          ),
          setScene,
        ),
        h(StyleSample, { key: scene, scene, current, select }),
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
  const { original, loadIssue } = React.useMemo(() => {
    try {
      return { original: migrateConfig(state.value ?? {}) };
    } catch (error) {
      return { original: null, loadIssue: diagnosticsOf(error) };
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
        (e) => setChecked({ draft, original, issue: diagnosticsOf(e) }),
        { delay: draft ? 4 : 0 },
      ),
    [validate, draft, original],
  );
  const { plan, valid } = pending ? {} : checked;
  const issue = (!draft && loadIssue) || (!pending && checked.issue);
  const doc = React.useMemo(() => {
    try {
      return draft ? JSON.parse(draft.text) : original;
    } catch {
      return null;
    }
  }, [draft, original]);
  const budget = budgetField(doc ?? {}, plan?.budget);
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
          alignItems: "center",
          flexWrap: "wrap",
          gap: 6,
          marginBlock: 7,
        },
      },
      title,
      h(
        "select",
        {
          style: { minWidth: 148 },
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
      if (prev.bundleId !== bundleFor(prev.document)) return setNotice("older");
      edit(JSON.stringify(prev.document, null, 2));
      setNotice("restored");
    } catch {
      setNotice("badArchive");
    }
  }
  async function save() {
    if (!valid || pending || !draft) return;
    busy(true);
    try {
      if (face.getSnapshot().revision !== draft.base)
        return setNotice("changed");
      const revision = Math.max(original?.revision ?? 0, valid.revision) + 1;
      if (!Number.isSafeInteger(revision)) return setNotice("limit");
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
        return setNotice("failed");
      setDraft(null);
      setNotice("saved");
    } catch {
      setNotice("failed");
    } finally {
      busy(false);
    }
  }
  return h(
    "section",
    { style: { maxWidth: 660, margin: "12px auto", lineHeight: 1.5 } },
    h("h4", null, t("stepBasic")),
    h(
      "fieldset",
      {
        style: { border: 0, padding: 0, minWidth: 0, margin: 0 },
        disabled: saving || !state.writable,
      },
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
          h(PrecisionPanel, {
            doc,
            change,
            budget,
            checked: pending ? null : checked,
          }),
          h(
            "details",
            { style: { marginBlock: 12 } },
            h("summary", null, t("advanced")),
            h("h4", null, t("stepScope")),
            h("p", null, t("scopeGuide")),
            ...["style", "format", "emoji", "mode"].map((k) =>
              select(titles[k], settings[k], optionLabels(t, labels[k]), (v) =>
                change({ defaults: { ...doc.defaults, [k]: v } }),
              ),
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
              original,
              doc,
              change,
              valid: pending ? null : valid,
              select,
              titles,
            }),
            h(CostSettings, { doc, change, select, budget, field, plan }),
          ),
        ),
      draft && valid && h(Review, { before: original, after: valid }),
      original &&
        h(ImportSettings, {
          original,
          previous: state.value?.previousDocument,
          bundleFor,
          load: (document) => {
            edit(JSON.stringify(document, null, 2));
            setNotice("importLoaded");
          },
        }),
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
              t("invalid") + " " + describe(t, issue),
            ),
      h(
        "div",
        { className: "nk-actions" },
        h(
          "button",
          {
            type: "button",
            style: {
              ...field,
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
              style: field,
              onClick: restore,
            },
            t("restore"),
          ),
        h("span", { role: "status" }, notice && t(notice)),
      ),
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
  ctx.slots.inject("settings.section", () =>
    ctx.slots.register(
      {
        name: "settings.section",
        id: "dsh-natural-korean",
        order: 90,
        label: () => "Natural Korean",
      },
      Panel,
    ),
  );
  ctx.slots.inject("plugins.bundle.config", () =>
    ctx.slots.register(
      { name: "plugins.bundle.config", key: "dsh-natural-korean" },
      Panel,
    ),
  );
}
