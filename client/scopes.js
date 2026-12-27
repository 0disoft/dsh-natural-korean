import { Choices } from "./choice-ui.js";
import { CandidatePanel } from "./candidate-panel.js";
import { ScopedPrecision, PrecisionSummary } from "./scoped-precision-panel.js";
import { precisionSummary } from "./scoped-precision.js";
import { BudgetSummary, ParentFields, textField } from "./scope-tools.js";
import { budgetRange } from "../dist/v1/budget.js";
import { diagnosticsOf } from "../dist/v1/diagnostics.js";
import { describe } from "./diagnostics.js";
import { useText, localized, optionLabels } from "./language.js";
import { PreviewContext } from "./preview-context.js";
import { Glossary, TermPreview } from "./glossary.js";
import { Instructions } from "./instructions.js";
import React from "react";
import { labels, pathKey } from "../dist/v1/schema.js";
import { meta, optional } from "../dist/rules/registry.js";
import { budgetPreview, sharePreview } from "../dist/v1/engine.js";
const h = React.createElement;
const groupsFor = (t) => ({
  defaults: t("basic"),
  projects: t("projects"),
  sessions: t("sessions"),
  profiles: t("profiles"),
});
const profileReference = (value) =>
  typeof value === "string" ? value : JSON.stringify(value);
const choices = (obj) =>
  Object.fromEntries(Object.keys(obj ?? {}).map((k) => [k, k]));
const btn = (text, onClick, disabled = false) =>
  h("button", { type: "button", onClick, disabled }, text);
const section = (title, ...children) =>
  h("section", null, h("h5", null, title), ...children);

const BudgetNotice = React.memo(function BudgetNotice({
  result,
  original,
  header,
  parent,
}) {
  const resolve = React.useContext(PreviewContext);
  const { profile, plan } = result;
  let previous;
  try {
    if (!result.budget && original)
      previous = resolve(original, header, parent).plan;
  } catch {
    // The saved configuration may no longer be valid for this context.
  }
  return h(BudgetSummary, {
    usage: plan.glossaryUsage,
    budget: result.budget ?? budgetPreview(profile, plan, previous),
  });
});

function ScopeEditor({
  onPreview,
  valid,
  original,
  doc,
  change,
  select,
  titles,
}) {
  const t = useText(),
    groups = groupsFor(t);
  const [group, setGroup] = React.useState("projects"),
    [id, pick] = React.useState(""),
    [name, rename] = React.useState(""),
    [error, warn] = React.useState("");
  const table = doc[group] ?? {};
  const defaults = group === "defaults";
  const layer = defaults ? table : Object.hasOwn(table, id) ? table[id] : null;
  const resolve = React.useContext(PreviewContext);
  const header = React.useMemo(
    () =>
      group === "projects" ? { cwd: id } : group === "sessions" ? { id } : {},
    [group, id],
  );
  const result = React.useMemo(
    () =>
      layer && valid && group !== "profiles" ? resolve(valid, header) : null,
    [valid, layer, group, header, resolve],
  );
  const update = (patch) =>
    change({
      [group]: defaults
        ? { ...table, ...patch }
        : { ...table, [id]: { ...layer, ...patch } },
    });
  const create = (source = {}) => {
    try {
      const key = group === "projects" ? pathKey(name) : name.trim();
      if (
        !key ||
        Object.hasOwn(table, key) ||
        (group === "projects" &&
          Object.keys(table).some((existing) => pathKey(existing) === key)) ||
        ["__proto__", "constructor", "prototype"].includes(key)
      )
        return warn([{ code: "different" }]);
      change({ [group]: { ...table, [key]: source } });
      pick(key);
      rename("");
      warn("");
    } catch (e) {
      warn(diagnosticsOf(e));
    }
  };
  const uses = Array.isArray(layer?.use) ? layer.use : [];
  const instructions = defaults ? doc.instructions : layer?.instructions;
  const write = (items) =>
    (defaults ? change : update)({ instructions: items });
  return section(
    t("scopeEditor"),
    h(Choices, {
      label: t("scope"),
      items: Object.entries(groups).map(([id, title]) => ({ id, title })),
      value: group,
      onChange: (value) => {
        if (value === group) return;
        setGroup(value);
        pick("");
        rename("");
        warn("");
      },
    }),
    !defaults &&
      h(
        React.Fragment,
        null,
        select(t("target"), id, { "": t("choose"), ...choices(table) }, pick),
        h(
          "div",
          { className: "nk-create" },
          textField(
            group === "projects" ? t("newPath") : t("newName"),
            name,
            rename,
          ),
          h(
            "div",
            { className: "nk-btn-row" },
            btn(t("add"), () => create(), !name),
            layer && btn(t("clone"), () => create(layer), !name),
            layer &&
              btn(t("deleteDraft"), () => {
                change({ [group]: { ...table, [id]: undefined } });
                pick("");
              }),
          ),
          error && h("p", { role: "alert" }, describe(t, error)),
        ),
      ),
    layer &&
      h(
        React.Fragment,
        null,
        h(
          "div",
          { className: "nk-inline-row" },
          h("strong", null, defaults ? t("basic") : id),
          result &&
            btn(t("preview"), () =>
              onPreview(group === "projects" ? { cwd: pathKey(id) } : header),
            ),
        ),
        ["projects", "sessions"].includes(group) &&
          select(
            t("inheritance"),
            layer.inheritance ?? "merge",
            { merge: t("merge"), replace: t("replace") },
            (inheritance) => update({ inheritance }),
          ),
        ...Object.entries(labels).map(([key, options]) =>
          select(
            t("scopePrefix") + titles[key],
            layer[key] ?? "",
            { "": t("inherit"), ...optionLabels(t, options) },
            (v) => update({ [key]: v || undefined }),
          ),
        ),
        h("p", { style: { marginTop: 14 } }, t("order")),
        ...uses.map((item, i) =>
          h(
            "div",
            { key: i, className: "nk-inline-row" },
            h("span", null, profileReference(item)),
            btn(t("disconnect"), () =>
              update({ use: uses.filter((_, j) => i !== j) }),
            ),
          ),
        ),
        select(
          t("link"),
          "",
          { "": t("addProfile"), ...choices(doc.profiles) },
          (key) => {
            if (key && !uses.includes(key)) update({ use: [...uses, key] });
          },
        ),
        section(
          t("scopeRules"),
          ...optional.map((key) =>
            select(
              localized(t, meta[key].label),
              layer.rules?.[key] ?? "inherit",
              {
                inherit: t("inherit"),
                prefer: t("preferred"),
                require: t("required"),
                off: t("off"),
              },
              (state) => update({ rules: { ...layer.rules, [key]: state } }),
            ),
          ),
        ),
        section(
          t("glossary"),
          h(Glossary, {
            key: group + ":" + id,
            result,
            template: group === "profiles",
            items: layer.glossary,
            policy: layer.glossaryPolicy,
            setPolicy: (glossaryPolicy) => update({ glossaryPolicy }),
            write: (glossary) => update({ glossary }),
            select,
            btn,
            textField,
          }),
          result && h(BudgetNotice, { result, original, header }),
        ),
        h(
          "p",
          { style: { marginTop: 18 } },
          defaults ? t("globalInstructions") : t("scopeInstructions"),
        ),
        ["projects", "sessions"].includes(group) &&
          section(
            t("precisionScopeTitle"),
            h(ScopedPrecision, { items: instructions, write }),
          ),
        h(Instructions, {
          items: instructions,
          // Only the explicit clear action below should block inherited rows.
          write: (items) =>
            write(!defaults && items.length === 0 ? undefined : items),
          select,
          btn,
          textField,
        }),
        !defaults &&
          h(
            "div",
            { className: "nk-btn-row" },
            btn(t("inheritInstructions"), () => write(undefined)),
            btn(t("clearInstructions"), () => write([])),
          ),
      ),
  );
}

function TaskBindings({ doc, change, select }) {
  const t = useText();
  const [task, setTask] = React.useState("");
  return section(
    t("tasks"),
    textField(t("taskName"), task, setTask),
    select(
      t("linkedProfile"),
      "",
      { "": t("chooseProfile"), ...choices(doc.profiles) },
      (profile) => {
        if (profile && task.trim()) {
          change({ tasks: { ...doc.tasks, [task.trim()]: profile } });
          setTask("");
        }
      },
    ),
    ...Object.entries(doc.tasks ?? {}).map(([name, value]) =>
      h(
        "div",
        { key: name, className: "nk-inline-row" },
        h("span", null, name + " → " + profileReference(value)),
        btn(t("unlinkTask"), () =>
          change({ tasks: { ...doc.tasks, [name]: undefined } }),
        ),
      ),
    ),
    h(
      "label",
      { className: "nk-choice" },
      t("childBudget"),
      h("input", {
        type: "number",
        ...budgetRange,
        placeholder: t("modeDefault"),
        value: typeof doc.childBudget === "number" ? doc.childBudget : "",
        onChange: (e) =>
          change({
            childBudget: e.target.value ? Number(e.target.value) : undefined,
          }),
      }),
    ),
  );
}

function ScopePreview({
  header,
  context,
  heading,
  valid,
  original,
  select,
  doc,
  change,
}) {
  const resolve = React.useContext(PreviewContext);
  const t = useText();
  const [parent, setParent] = React.useState({});
  const [consent, share] = React.useState(null);
  const bind = (title, key, options) =>
    select(title, header[key] ?? "", { "": t("none"), ...options }, (value) =>
      context({ ...header, [key]: value || undefined }),
    );
  const delegate =
    header.origin === "subagent" && valid?.children === "delegate";
  const scope = JSON.stringify([header, parent]);
  const include = consent?.doc === valid && consent?.scope === scope;
  const source = delegate && parent.id && parent.cwd ? parent : undefined;
  const resolved = React.useMemo(() => {
    if (!valid) return {};
    try {
      return { result: resolve(valid, header, source) };
    } catch (error) {
      return { notice: diagnosticsOf(error) };
    }
  }, [valid, header, source, resolve]);
  const { result } = resolved;
  let notice = resolved.notice;
  let preview, shared, comparison, precision;
  try {
    if (result) {
      precision = precisionSummary(result, valid, header, source);
      preview = result.plan;
      comparison = h(
        React.Fragment,
        null,
        h(BudgetNotice, {
          result,
          original,
          header,
          parent: source,
        }),
        h(CandidatePanel, {
          key: "candidates:" + scope,
          doc,
          change,
          valid,
          header,
          parent: source,
          base: result,
        }),
        h(TermPreview, { result, key: JSON.stringify([header, source]) }),
      );
      notice = result.diagnostics;
      shared = sharePreview(result.profile, include);
    }
  } catch (e) {
    notice = diagnosticsOf(e);
  }
  return h(
    "section",
    null,
    h(
      "h5",
      { ref: heading, tabIndex: -1, className: "nk-anchor" },
      t("preview"),
    ),
    h(
      "div",
      { className: "nk-fields" },
      bind(t("previewProject"), "cwd", choices(valid?.projects)),
      textField(t("cwd"), header.cwd ?? "", (cwd) =>
        context({ ...header, cwd: cwd || undefined }),
      ),
      bind(t("previewSession"), "id", choices(valid?.sessions)),
      bind(t("previewTask"), "agentPreset", choices(valid?.tasks)),
      bind(t("agent"), "origin", { subagent: t("child") }),
    ),
    delegate &&
      h(ParentFields, {
        parent,
        setParent,
        tasks: Object.keys(valid.tasks ?? {}),
      }),
    notice && h("p", { role: "status" }, describe(t, notice)),
    preview &&
      h(
        React.Fragment,
        null,
        h(
          "p",
          { className: "nk-preview-head" },
          h("strong", null, preview.used + " / " + preview.budget),
          h("span", null, preview.chain.join(" → ")),
        ),
        comparison,
        h(PrecisionSummary, { rows: precision }),
        h(
          "pre",
          { className: "nk-code-preview" },
          preview.text || t("disabled"),
        ),
        h(
          "table",
          { className: "nk-decisions" },
          h(
            "tbody",
            null,
            ...preview.decisions.map((d, i) =>
              h(
                "tr",
                { key: i, "data-nk-state": d.reason },
                h(
                  "td",
                  null,
                  d.id === "glossary"
                    ? t("glossary")
                    : meta[d.id]?.label
                      ? localized(t, meta[d.id].label)
                      : d.id,
                ),
                h(
                  "td",
                  null,
                  {
                    selected: t("selected"),
                    off: t("skipped"),
                    budget: t("budget"),
                    style: t("style"),
                    mode: t("size"),
                    dependency: t("dependency"),
                    conflict: t("conflict"),
                  }[d.reason] ?? d.reason,
                ),
                h("td", null, d.cost),
              ),
            ),
          ),
        ),
      ),
    shared &&
      h(
        "section",
        null,
        h("h5", null, t("shared")),
        (preview.trace.glossary || preview.trace.glossaryPolicy) &&
          h(
            "label",
            { className: "nk-check" },
            h("input", {
              type: "checkbox",
              checked: include,
              onChange: (e) =>
                share(e.target.checked ? { doc: valid, scope } : null),
            }),
            t("include"),
          ),
        h(
          "p",
          null,
          t("shareSummary")
            .replace("{count}", shared.excluded.instructions)
            .replace(
              "{terms}",
              include
                ? t("included")
                : t("excludedCount").replace(
                    "{count}",
                    shared.excluded.glossary,
                  ),
            ),
        ),
        h(
          "details",
          null,
          h("summary", null, t("shared") + " (JSON)"),
          h("textarea", {
            readOnly: true,
            rows: 8,
            style: { width: "100%" },
            value: JSON.stringify(shared.profile, null, 2),
          }),
        ),
      ),
  );
}

export function Scopes({ original, doc, change, valid, select, titles }) {
  const [header, context] = React.useState({});
  const heading = React.useRef(null);
  function onPreview(target) {
    context(target);
    heading.current.focus({ preventScroll: true });
    heading.current.scrollIntoView({ block: "start" });
  }
  return h(
    React.Fragment,
    null,
    h(ScopeEditor, { onPreview, valid, original, doc, change, select, titles }),
    h(TaskBindings, { doc, change, select }),
    h(ScopePreview, {
      header,
      context,
      heading,
      original,
      valid,
      select,
      doc,
      change,
    }),
  );
}
