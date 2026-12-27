import { SectionNav, goToSection } from "./section-nav.js";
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
import { editorPreview } from "./editor-preview.js";
import { PreviewContext } from "./preview-context.js";
import { createBundleSelector } from "../dist/v1/variants.js";
const bundleFor = createBundleSelector(__BUNDLE_ID__, __NUANCE_ID__);
import { Instructions } from "./instructions.js";
import {
  recommendations,
  matchRecommendation,
  applyRecommendation,
  budgetField,
} from "./preferences.js";
import { defaultSettings, settingsStatus } from "./settings-status.js";
import { Review } from "./review.js";
import { ImportSettings } from "./import.js";
import { diagnosticsOf } from "../dist/v1/diagnostics.js";
import { describe, ruleName } from "./diagnostics.js";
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
  background: "var(--nk-fill)",
  padding: "7px 10px",
  border: 0,
  borderRadius: 4,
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
        null,
        h("legend", null, t("noticeFacts")),
        ...Object.keys(noticeFacts).map((id) =>
          h(
            "label",
            { key: id, className: "nk-check", style: { marginBlock: 6 } },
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
    h("p", { lang: "ko", className: "nk-sample-q" }, "“" + question + "”"),
    h(
      "p",
      {
        lang: "ko",
        "aria-live": "polite",
        className: "nk-sample-a",
        style: { whiteSpace: "pre-wrap" },
      },
      answer,
    ),
  );
}
function StyleReader({ current, choices, apply, select }) {
  const t = useText();
  const [scene, setScene] = React.useState("maintenance");
  const [trial, setTrial] = React.useState(null);
  const ids = Object.keys(choices);
  if (trial && trial.from !== current) setTrial(null);
  if (!current) return null;
  const shown = trial?.from === current ? trial.id : current;
  function move(delta) {
    const index = ids.indexOf(shown);
    setTrial({
      from: current,
      id: ids[(index + delta + ids.length) % ids.length],
    });
  }
  return h(
    "div",
    { className: "nk-sample" },
    h(
      "div",
      { className: "nk-sample-head" },
      h("small", null, t("sample")),
      select(
        t("sampleScene"),
        scene,
        Object.fromEntries(
          Object.keys(examples).map((id) => [id, t("scene_" + id)]),
        ),
        setScene,
      ),
    ),
    h(StyleSample, { key: scene, scene, current: shown, select }),
    h(
      "div",
      { className: "nk-inline-row nk-reader" },
      h("button", { type: "button", onClick: () => move(-1) }, t("prevStyle")),
      h("strong", { "aria-live": "polite" }, choices[shown]),
      h("button", { type: "button", onClick: () => move(1) }, t("nextStyle")),
    ),
    shown !== current &&
      h(
        "div",
        { className: "nk-btn-row" },
        h(
          "button",
          {
            type: "button",
            className: "nk-btn-primary",
            onClick: () => {
              apply(shown);
              setTrial(null);
            },
          },
          t("useDraft") + " · " + choices[shown],
        ),
        h(
          "button",
          { type: "button", onClick: () => setTrial(null) },
          t("comparisonCurrent") + " · " + choices[current],
        ),
      ),
  );
}

function QuickStyle({ doc, settings, change, select }) {
  const t = useText(),
    titles = titlesFor(t),
    choices = choicesFor(t);
  const defaults = doc.defaults ?? {};
  const current = matchRecommendation(settings);
  const apply = (id) => {
    if (id) change({ defaults: applyRecommendation(defaults, id) });
  };
  return h(
    React.Fragment,
    null,
    h(StyleReader, { current, choices, apply, select }),
    h(
      "div",
      { className: "nk-defaults" },
      select(
        t("preset"),
        current,
        current ? choices : { "": t("custom"), ...choices },
        apply,
      ),
      ...["tone", "length"].map((k) =>
        select(titles[k], settings[k], optionLabels(t, labels[k]), (v) =>
          change({ defaults: { ...defaults, [k]: v } }),
        ),
      ),
    ),
    h("small", { className: "nk-preset-help" }, t("presetHelp")),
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
            ...editorPreview(valid, draft ? original : null),
          }),
        (e) => setChecked({ draft, original, issue: diagnosticsOf(e) }),
        { delay: draft ? 4 : 0 },
      ),
    [validate, draft, original],
  );
  const { plan, valid } = pending ? {} : checked;
  const issue = (!draft && loadIssue) || (!pending && checked.issue);
  const jsonDetails = React.useRef(null);
  React.useLayoutEffect(() => {
    // A new validation pass clears the issue while the user is still typing.
    if (issue) jsonDetails.current.open = true;
  }, [issue]);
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
      : { ...defaultSettings, ...doc?.defaults };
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
        className: "nk-choice",
      },
      title,
      h(
        "select",
        {
          value: typeof value === "string" ? value : "",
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
  const skipped = plan?.decisions.filter((d) => d.reason === "budget") ?? [];
  const editor = h(
    "section",
    { className: "nk-editor" },
    h(
      "p",
      { className: "nk-state", role: "status" },
      t(settingsStatus({ pending, issue, draft, valid, plan })),
    ),
    h("small", { className: "nk-session" }, t("sessionCheck")),

    issue &&
      h(
        "pre",
        {
          role: "alert",
          className: "nk-alert",
          "data-nk-issue": "",
          tabIndex: -1,
        },
        t("invalid") + "\n" + describe(t, issue),
      ),
    doc?.schemaVersion === 1 && h(SectionNav),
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
            "div",
            { className: "nk-start" },
            h(
              "h4",
              { "data-nk-target": "stepBasic", tabIndex: -1 },
              t("stepBasic"),
            ),
            h(
              "label",
              { className: "nk-check" },
              h("input", {
                type: "checkbox",
                checked: doc.enabled !== false,
                onChange: (e) => change({ enabled: e.target.checked }),
              }),
              t("enable"),
            ),
          ),
          doc.reset && h("p", { role: "status" }, t("resetHelp")),
          h(QuickStyle, { doc, settings, change, select }),
          h(PrecisionPanel, {
            doc,
            change,
            budget,
            checked: pending ? null : checked,
          }),
          h(
            "section",
            null,
            h("h5", null, t("advanced")),
            ...["style", "format", "emoji", "mode"].map((k) =>
              select(titles[k], settings[k], optionLabels(t, labels[k]), (v) =>
                change({ defaults: { ...doc.defaults, [k]: v } }),
              ),
            ),
            h(
              "label",
              { className: "nk-check" },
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
              "section",
              null,
              h("h5", null, t("priority")),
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
            h(
              "h4",
              { "data-nk-target": "stepScope", tabIndex: -1 },
              t("stepScope"),
            ),
            h("p", null, t("scopeGuide")),
            h(Scopes, {
              original: draft ? original : null,
              doc,
              change,
              valid: pending ? null : valid,
              select,
              titles,
            }),
          ),
        ),
      h(
        "h4",
        { "data-nk-target": "stepReview", tabIndex: -1 },
        t("stepReview"),
      ),
      doc?.schemaVersion === 1 &&
        h(CostSettings, {
          doc,
          change,
          select,
          budget,
          plan,
          estimate: checked?.budget,
        }),
      skipped.length > 0 &&
        h(
          "p",
          { role: "status" },
          t("budget") +
            " · " +
            skipped.map((d) => ruleName(t, d.id)).join(", "),
        ),
      draft &&
        valid &&
        h(Review, { before: original, after: valid, showTitle: false }),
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
        { ref: jsonDetails },
        h("summary", null, t("json")),
        h("textarea", {
          style: { ...field, width: "100%" },
          rows: 14,
          value: draft?.text ?? JSON.stringify(doc ?? state.value, null, 2),
          onChange: (e) => edit(e.target.value),
        }),
      ),
      h(
        "div",
        { className: "nk-actions" },
        pending && h("small", { role: "status" }, t("checking")),
        issue &&
          h(
            "button",
            {
              type: "button",
              className: "nk-error-link",
              onClick: (e) => {
                const alert = e.currentTarget
                  .closest(".nk-editor")
                  .querySelector("[data-nk-issue]");
                alert?.focus({ preventScroll: true });
                alert?.scrollIntoView({ block: "center" });
              },
            },
            t(draft ? "invalidDraft" : "invalidSaved"),
          ),
        plan &&
          h(
            "div",
            { className: "nk-usage", role: "status" },
            h(
              "strong",
              null,
              plan.enabled
                ? t(plan.costModel === "utf8" ? "byteUsage" : "tokenUsage") +
                    " · " +
                    plan.used +
                    "\u00a0/\u00a0" +
                    plan.budget
                : t("disabled"),
            ),
            skipped.length > 0 &&
              h(
                "button",
                {
                  type: "button",
                  onClick: (e) => goToSection(e.currentTarget, "stepReview"),
                },
                t("budget"),
              ),
          ),
        h(
          "div",
          { className: "nk-buttons" },
          h(
            "button",
            {
              type: "button",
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
                onClick: restore,
              },
              t("restore"),
            ),
          h(
            "button",
            {
              type: "button",
              className: "nk-btn-primary",
              disabled: pending || !valid || !draft,
              onClick: save,
            },
            t("apply"),
          ),
          notice && h("span", { role: "status" }, t(notice)),
        ),
      ),
    ),
  );
  return h(
    PreviewContext.Provider,
    { value: valid ? checked.resolve : previewContext },
    editor,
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
}
