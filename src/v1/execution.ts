import { issue, failure, type Diagnostic } from "./diagnostics.js";
import { delegation } from "./delegate.js";
import { compilePlan } from "./planner.js";
import { resolveScope } from "./profile.js";
import { type ConfigV1, type Header } from "./schema.js";

type Parents = ReturnType<typeof delegation>;

// One resolution path for the running host, cached local plans and previews.
export function resolveExecution(
  doc: ConfigV1,
  h: Header,
  parents?: Parents,
  remember = false,
  compile = compilePlan,
) {
  const { profile: local, cleared } = resolveScope(doc, h);
  const delegate =
    parents && doc.children === "delegate" && local.enabled && !doc.reset;
  let { chosen, notice, diagnostics } = delegate
    ? parents.resolve(local, h, doc.childBudget, remember, cleared)
    : { chosen: local, notice: "", diagnostics: [] as Diagnostic[] };
  let plan = compile(chosen);
  if (chosen !== local && plan.errors.length) {
    notice =
      "위임 예산 또는 규칙 충돌로 현재 범위만 적용합니다. " +
      plan.errors.join(", ");
    diagnostics = [
      issue("parentFallback", ["parent"]),
      ...(plan.diagnostics ?? []),
    ];
    chosen = local;
    plan = compilePlan(local);
  }
  if (delegate && remember && !plan.errors.length) parents.remember(chosen, h);
  return {
    profile: chosen,
    plan,
    notice,
    ...(diagnostics.length ? { diagnostics } : {}),
  };
}

// Parent state belongs to this preview only. Never infer a live session by ID.
export function previewContext(doc: ConfigV1, h: Header = {}, parent?: Header) {
  if (doc.children !== "delegate" || h.origin !== "subagent")
    return resolveExecution(doc, h);
  const parents = delegation(1);
  if (parent) {
    if (
      !parent.id ||
      !parent.cwd ||
      parent.origin === "subagent" ||
      parent.parentSession
    )
      throw failure(
        "부모의 세션 ID와 절대경로를 입력하세요. 최상위 부모만 지원합니다.",
        issue("parentInvalid", ["parent"]),
      );
    resolveExecution(doc, parent, parents, true);
  }
  return resolveExecution(
    doc,
    { ...h, parentSession: h.parentSession ?? parent?.id },
    parents,
  );
}
