import { budgetRange } from "../dist/v1/budget.js";
import { diagnosticsOf } from "../dist/v1/diagnostics.js";
import { describe } from "./diagnostics.js";
import { useText, localized, optionLabels } from "./language.js";
import { previewContext } from "../dist/v1/execution.js";
import { Glossary } from "./glossary.js";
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
const choices = (obj) =>
  Object.fromEntries(Object.keys(obj ?? {}).map((k) => [k, k]));
const btn = (text, onClick, disabled = false) =>
  h(
    "button",
    { type: "button", onClick, disabled, style: { margin: 4, padding: 5 } },
    text,
  );
const textField = (name, value, set) =>
  h(
    "label",
    { style: { display: "block", marginBlock: 6 } },
    name,
    " ",
    h("input", { value, onChange: (e) => set(e.target.value) }),
  );
function Collapsible({ title, children }) {
  const [open, setOpen] = React.useState(false);
  return h(
    "details",
    {
      style: { marginBlock: 10 },
      onToggle: (e) => setOpen(e.currentTarget.open),
    },
    h("summary", null, title),
    open && children,
  );
}
const section = (title, ...children) => h(Collapsible, { title }, ...children);

function BudgetNotice({ result, original, header, parent }) {
  const t = useText();
  const { profile, plan } = result;
  let previous;
  try {
    if (original) previous = previewContext(original, header, parent).plan;
  } catch {
    // The saved configuration may no longer be valid for this context.
  }
  const { lost, omitted, additional, fullBudget } = budgetPreview(
    profile,
    plan,
    previous,
  );
  const usage = plan.glossaryUsage;
  return h(
    "div",
    { role: "status" },
    usage &&
      h(
        "p",
        null,
        t("termUsage")
          .replace("{included}", usage.included)
          .replace("{total}", usage.total)
          .replace("{omitted}", omitted),
      ),
    lost.length > 0 &&
      h(
        "p",
        null,
        t("lostRules").replace(
          "{rules}",
          lost.map((id) => localized(t, meta[id].label)).join(", "),
        ),
      ),
    additional > 0 &&
      h(
        "p",
        null,
        t("extraBudget").replace("{count}", additional),
        fullBudget > budgetRange.max && " " + t("overLimit"),
      ),
  );
}

function ScopeEditor({ valid, original, doc, change, select, titles }) {
  const t = useText(),
    groups = groupsFor(t);
  const [group, setGroup] = React.useState("projects"),
    [id, pick] = React.useState(""),
    [name, rename] = React.useState(""),
    [error, warn] = React.useState("");
  const table = doc[group] ?? {};
  const defaults = group === "defaults";
  const layer = defaults ? table : Object.hasOwn(table, id) ? table[id] : null;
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
    select(t("scope"), group, groups, (value) => {
      setGroup(value);
      pick("");
      rename("");
      warn("");
    }),
    !defaults &&
      h(
        React.Fragment,
        null,
        select(t("target"), id, { "": t("choose"), ...choices(table) }, pick),
        textField(
          group === "projects" ? t("newPath") : t("newName"),
          name,
          rename,
        ),
        btn(t("add"), () => create(), !name),
        layer && btn(t("clone"), () => create(layer), !name),
        layer &&
          btn(t("deleteDraft"), () => {
            change({ [group]: { ...table, [id]: undefined } });
            pick("");
          }),
        error && h("p", { role: "alert" }, describe(t, error)),
      ),
    layer &&
      h(
        React.Fragment,
        null,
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
        h("p", null, t("order")),
        ...uses.map((item, i) =>
          h(
            "div",
            { key: i },
            String(item),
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
            items: layer.glossary,
            policy: layer.glossaryPolicy,
            setPolicy: (glossaryPolicy) => update({ glossaryPolicy }),
            write: (glossary) => update({ glossary }),
            select,
            btn,
            textField,
          }),
          valid &&
            group !== "profiles" &&
            h(EditedBudget, { valid, original, group, id }),
        ),
        h(
          "p",
          null,
          defaults ? t("globalInstructions") : t("scopeInstructions"),
        ),
        h(Instructions, {
          items: instructions,
          write,
          select,
          btn,
          textField,
        }),
        !defaults && btn(t("inheritInstructions"), () => write(undefined)),
        !defaults && btn(t("clearInstructions"), () => write([])),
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
        { key: name },
        name + " → " + String(value),
        btn(t("unlinkTask"), () =>
          change({ tasks: { ...doc.tasks, [name]: undefined } }),
        ),
      ),
    ),
    h(
      "label",
      null,
      t("childBudget"),
      h("input", {
        type: "number",
        ...budgetRange,
        value: doc.childBudget ?? "",
        onChange: (e) =>
          change({
            childBudget: e.target.value ? Number(e.target.value) : undefined,
          }),
      }),
    ),
  );
}

function EditedBudget({ valid, original, group, id }) {
  const header =
    group === "projects" ? { cwd: id } : group === "sessions" ? { id } : {};
  return h(BudgetNotice, {
    result: previewContext(valid, header),
    original,
    header,
  });
}

function ScopePreview({ valid, original, select }) {
  const t = useText();
  const [header, context] = React.useState({});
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
  let preview, shared, notice, comparison;
  try {
    if (valid) {
      const result = previewContext(
        valid,
        header,
        delegate && parent.id && parent.cwd ? parent : undefined,
      );
      preview = result.plan;
      comparison = h(BudgetNotice, {
        result,
        original,
        header,
        parent: delegate && parent.id && parent.cwd ? parent : undefined,
      });
      notice = result.diagnostics;
      shared = sharePreview(result.profile, include);
    }
  } catch (e) {
    notice = diagnosticsOf(e);
  }
  return section(
    t("preview"),
    bind(t("previewProject"), "cwd", choices(valid?.projects)),
    textField(t("cwd"), header.cwd ?? "", (cwd) =>
      context({ ...header, cwd: cwd || undefined }),
    ),
    bind(t("previewSession"), "id", choices(valid?.sessions)),
    bind(t("previewTask"), "agentPreset", choices(valid?.tasks)),
    bind(t("agent"), "origin", { subagent: t("child") }),
    delegate &&
      h(
        React.Fragment,
        null,
        h("p", null, t("parentHelp")),
        textField(t("parentId"), parent.id ?? "", (id) =>
          setParent({ ...parent, id }),
        ),
        textField(t("parentPath"), parent.cwd ?? "", (cwd) =>
          setParent({ ...parent, cwd }),
        ),
        select(
          t("parentTask"),
          parent.agentPreset ?? "",
          { "": t("none"), ...choices(valid.tasks) },
          (agentPreset) =>
            setParent({ ...parent, agentPreset: agentPreset || undefined }),
        ),
      ),
    notice && h("p", { role: "status" }, describe(t, notice)),
    shared &&
      section(
        t("shared"),
        (shared.excluded.glossary > 0 || include) &&
          h(
            "label",
            null,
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
        h("textarea", {
          readOnly: true,
          rows: 8,
          style: { width: "100%" },
          value: JSON.stringify(shared.profile, null, 2),
        }),
      ),
    preview &&
      h(
        React.Fragment,
        null,
        h(
          "p",
          null,
          preview.used +
            " / " +
            preview.budget +
            " · " +
            preview.chain.join(" → "),
        ),
        comparison,
        h(
          "pre",
          { style: { whiteSpace: "pre-wrap", overflowWrap: "anywhere" } },
          preview.text || t("disabled"),
        ),
        ...preview.decisions.map((d, i) =>
          h(
            "div",
            { key: i },
            (d.id === "glossary"
              ? t("glossary")
              : meta[d.id]?.label
                ? localized(t, meta[d.id].label)
                : d.id) +
              " · " +
              ({
                selected: t("selected"),
                off: t("skipped"),
                budget: t("budget"),
                style: t("style"),
                mode: t("size"),
                dependency: t("dependency"),
                conflict: t("conflict"),
              }[d.reason] ?? d.reason) +
              " · " +
              d.cost,
          ),
        ),
      ),
  );
}

export function Scopes({ original, doc, change, valid, select, titles }) {
  return h(
    React.Fragment,
    null,
    h(ScopeEditor, { valid, original, doc, change, select, titles }),
    h(TaskBindings, { doc, change, select }),
    h(ScopePreview, { original, valid, select }),
  );
}
