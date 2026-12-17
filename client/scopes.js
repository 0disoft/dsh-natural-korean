import { previewContext } from "../dist/v1/execution.js";
import { Glossary } from "./glossary.js";
import { Instructions } from "./instructions.js";
import React from "react";
import { labels, pathKey } from "../dist/v1/schema.js";
import { meta, optional } from "../dist/rules/registry.js";
import { sharePreview } from "../dist/v1/engine.js";
const h = React.createElement;
const groups = {
  defaults: "기본 설정",
  projects: "프로젝트",
  sessions: "세션",
  profiles: "프로필",
};
const choices = (obj = {}) =>
  Object.fromEntries(Object.keys(obj).map((k) => [k, k]));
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
const section = (title, ...children) =>
  h(Collapsible, { key: title, title }, ...children);
export function Scopes({ doc, change, valid, select, titles }) {
  const [group, setGroup] = React.useState("projects"),
    [id, pick] = React.useState(""),
    [name, rename] = React.useState(""),
    [error, warn] = React.useState(""),
    [header, context] = React.useState({});
  const [parent, setParent] = React.useState({});
  const [consent, share] = React.useState(null);
  const [task, setTask] = React.useState("");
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
        throw Error("다른 이름을 입력하세요.");
      change({ [group]: { ...table, [key]: source } });
      pick(key);
      rename("");
      warn("");
    } catch (e) {
      warn(e.message);
    }
  };
  const uses = Array.isArray(layer?.use) ? layer.use : [];
  const instructions = defaults ? doc.instructions : layer?.instructions;
  const write = (items) =>
    (defaults ? change : update)({ instructions: items });
  const bind = (title, key, options) =>
    select(
      title,
      header[key] ?? "",
      { "": "선택 안 함", ...options },
      (value) => context({ ...header, [key]: value || undefined }),
    );
  const delegate =
    header.origin === "subagent" && valid?.children === "delegate";
  const scope = JSON.stringify([header, parent]);
  const include = consent?.doc === valid && consent?.scope === scope;
  let preview, shared, notice;
  try {
    if (valid) {
      const result = previewContext(
        valid,
        header,
        delegate && parent.id && parent.cwd ? parent : undefined,
      );
      preview = result.plan;
      notice = result.notice;
      shared = sharePreview(result.profile, include);
    }
  } catch (e) {
    notice = e.message;
  }
  return h(
    React.Fragment,
    null,
    section(
      "프로젝트·세션·프로필 편집",
      select("편집 범위", group, groups, (value) => {
        setGroup(value);
        pick("");
        rename("");
        warn("");
      }),
      !defaults &&
        h(
          React.Fragment,
          null,
          select(
            "편집 대상",
            id,
            { "": "선택하세요", ...choices(table) },
            pick,
          ),
          textField(
            group === "projects" ? "새 프로젝트 절대경로" : "새 이름",
            name,
            rename,
          ),
          btn("추가", () => create(), !name),
          layer && btn("복제", () => create(layer), !name),
          layer &&
            btn("초안에서 삭제", () => {
              change({ [group]: { ...table, [id]: undefined } });
              pick("");
            }),
          error && h("p", { role: "alert" }, error),
        ),
      layer &&
        h(
          React.Fragment,
          null,
          ["projects", "sessions"].includes(group) &&
            select(
              "상속 방식",
              layer.inheritance ?? "merge",
              { merge: "병합", replace: "상위 범위 대체" },
              (inheritance) => update({ inheritance }),
            ),
          ...Object.entries(labels).map(([key, options]) =>
            select(
              "범위 " + titles[key],
              layer[key] ?? "",
              { "": "상속", ...options },
              (v) => update({ [key]: v || undefined }),
            ),
          ),
          h("p", null, "프로필 적용 순서"),
          ...uses.map((item, i) =>
            h(
              "div",
              { key: i },
              String(item),
              btn("연결 해제", () =>
                update({ use: uses.filter((_, j) => i !== j) }),
              ),
            ),
          ),
          select(
            "프로필 연결",
            "",
            { "": "추가할 프로필", ...choices(doc.profiles) },
            (key) => {
              if (key && !uses.includes(key)) update({ use: [...uses, key] });
            },
          ),
          section(
            "범위별 규칙",
            ...optional.map((key) =>
              select(
                meta[key].label,
                layer.rules?.[key] ?? "inherit",
                {
                  inherit: "상속",
                  prefer: "선호",
                  require: "필수",
                  off: "끄기",
                },
                (state) => update({ rules: { ...layer.rules, [key]: state } }),
              ),
            ),
          ),
          section(
            "용어집",
            h(Glossary, {
              items: layer.glossary,
              write: (glossary) => update({ glossary }),
              select,
              btn,
              textField,
            }),
          ),
          h("p", null, defaults ? "전역 개인 지침" : "범위별 개인 지침"),
          h(Instructions, {
            items: instructions,
            write,
            select,
            btn,
            textField,
          }),
          !defaults && btn("상위 지침 상속", () => write(undefined)),
          !defaults && btn("상위 지침 비우기", () => write([])),
        ),
    ),
    section(
      "작업 프리셋 연결",
      textField("작업 이름", task, setTask),
      select(
        "연결할 프로필",
        "",
        { "": "프로필 선택", ...choices(doc.profiles) },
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
          btn("작업 연결 해제", () =>
            change({ tasks: { ...doc.tasks, [name]: undefined } }),
          ),
        ),
      ),
      h(
        "label",
        null,
        "위임 비용 한도 ",
        h("input", {
          type: "number",
          min: 1,
          max: 65536,
          value: doc.childBudget ?? "",
          onChange: (e) =>
            change({
              childBudget: e.target.value ? Number(e.target.value) : undefined,
            }),
        }),
      ),
    ),
    section(
      "적용 결과 미리보기",
      bind("확인할 프로젝트", "cwd", choices(valid?.projects)),
      textField("실제 작업 절대경로", header.cwd ?? "", (cwd) =>
        context({ ...header, cwd: cwd || undefined }),
      ),
      bind("확인할 세션", "id", choices(valid?.sessions)),
      bind("확인할 작업", "agentPreset", choices(valid?.tasks)),
      bind("에이전트 유형", "origin", { subagent: "하위 에이전트" }),
      delegate &&
        h(
          React.Fragment,
          null,
          h(
            "p",
            null,
            "입력한 최상위 부모 정보로 위임을 재현합니다. 실제 세션 기록은 읽지 않습니다.",
          ),
          textField("부모 세션 ID", parent.id ?? "", (id) =>
            setParent({ ...parent, id }),
          ),
          textField("부모 작업 절대경로", parent.cwd ?? "", (cwd) =>
            setParent({ ...parent, cwd }),
          ),
          select(
            "부모 작업",
            parent.agentPreset ?? "",
            { "": "선택 안 함", ...choices(valid.tasks) },
            (agentPreset) =>
              setParent({ ...parent, agentPreset: agentPreset || undefined }),
          ),
        ),
      notice && h("p", { role: "status" }, notice),
      shared &&
        section(
          "공유용 프로필",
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
              " 용어집 포함",
            ),
          h(
            "p",
            null,
            "경로, 세션 ID, 개인 지침 " +
              shared.excluded.instructions +
              "개 제외 · 용어집 " +
              (include ? "포함" : shared.excluded.glossary + "개 제외"),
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
          h(
            "pre",
            { style: { whiteSpace: "pre-wrap", overflowWrap: "anywhere" } },
            preview.text || "꺼짐",
          ),
          ...preview.decisions.map((d, i) =>
            h(
              "div",
              { key: i },
              (d.id === "glossary" ? "용어집" : (meta[d.id]?.label ?? d.id)) +
                " · " +
                ({
                  selected: "적용",
                  off: "해제",
                  budget: "예산 부족",
                  style: "문서 유형",
                  mode: "분량",
                  dependency: "선행 규칙",
                  conflict: "충돌",
                }[d.reason] ?? d.reason) +
                " · " +
                d.cost,
            ),
          ),
        ),
    ),
  );
}
